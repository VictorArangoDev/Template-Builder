import React, { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/utils'
import type { TNode } from '../../types'

import { useDragAndDrop } from '../../hooks/useDragAndDrop'
import { useLayersStore } from '../layers/layer-store'
import { useCanvasTextEditorStore } from '../../stores/useCanvasTextEditor'

interface CanvasNodeProps {
  node: TNode
  selectedNodeId: string | null
  onSelectNode: (nodeId: string | null) => void
}

export default function CanvasNode({
  node,
  selectedNodeId,
  onSelectNode,
}: CanvasNodeProps) {
  const isSelected = selectedNodeId === node.id;
  const updateNode = useLayersStore((state) => state.updateNode);
  const openEditor = useCanvasTextEditorStore(
    (state) => state.openEditor
  )
  const editingNodeId = useCanvasTextEditorStore(
    (state) => state.nodeId
  )
  const isEditingText = editingNodeId === node.id;

  const isBody = node.name.toLowerCase() === 'body';

  const nodeRef = useRef(node);
  useEffect(() => {
    nodeRef.current = node;
  }, [node]);

  const [isResizing, setIsResizing] = useState(false);
  const resizeStartRef = useRef({
    mouseX: 0,
    mouseY: 0,
    width: 0,
    height: 0,
    maxWidth: Infinity,
    maxHeight: Infinity,
  });

  // Configurar drag and drop
  const { isDragging, handlers, cursor, elementRef } = useDragAndDrop({
    nodeId: node.id,
    initialX: node.x || 0,
    initialY: node.y || 0,
    onDragEnd: (x, y) => {
      // Persistir posición final en el store que realmente renderiza el canvas
      updateNode(node.id, { x, y });
    },
    disabled: !isSelected || isBody || isResizing || isEditingText,
  });

  const handleResizeMouseDown = useCallback((e: React.MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();

  const el = elementRef.current as HTMLElement | null;
  if (!el) return;

  const rect = el.getBoundingClientRect();

  // El padre es el [data-canvas-bounds] más cercano por encima de este nodo
  const boundsEl = el.parentElement?.closest(
    '[data-canvas-bounds]'
  ) as HTMLElement | null;

  const maxWidth = boundsEl
    ? Math.max(0, boundsEl.clientWidth - (nodeRef.current.x || 0))
    : Infinity;
  const maxHeight = boundsEl
    ? Math.max(0, boundsEl.clientHeight - (nodeRef.current.y || 0))
    : Infinity;

  setIsResizing(true);
  resizeStartRef.current = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    width: rect.width,
    height: rect.height,
    maxWidth,
    maxHeight,
  };
}, [elementRef]);

const MIN_SIZE = 20;

const handleResizeMouseMove = useCallback((e: MouseEvent) => {
  if (!isResizing) return;
  const el = elementRef.current as HTMLElement | null;
  if (!el) return;

  const start = resizeStartRef.current;
  const dx = e.clientX - start.mouseX;
  const dy = e.clientY - start.mouseY;

  // Primero el mínimo, luego el máximo (el padre manda si es más pequeño que MIN_SIZE)
  const nextWidth = Math.min(start.maxWidth, Math.max(MIN_SIZE, Math.round(start.width + dx)));
  const nextHeight = Math.min(start.maxHeight, Math.max(MIN_SIZE, Math.round(start.height + dy)));

  el.style.width = `${nextWidth}px`;
  el.style.height = `${nextHeight}px`;
}, [isResizing, elementRef]);

  const clampChildrenToBounds = useCallback((containerEl: HTMLElement) => {
   (nodeRef.current.children || []).forEach((child) => {
  const childEl = containerEl.querySelector(
    `:scope > [data-node-id="${child.id}"]`
  ) as HTMLElement | null;

  const childWidth = childEl?.offsetWidth ?? 0;
  const childHeight = childEl?.offsetHeight ?? 0;

  const nextW = Math.min(childWidth, containerEl.clientWidth);
  const nextH = Math.min(childHeight, containerEl.clientHeight);
  const resized = nextW !== childWidth || nextH !== childHeight;

  const maxX = Math.max(0, containerEl.clientWidth - nextW);
  const maxY = Math.max(0, containerEl.clientHeight - nextH);
  const nextX = Math.min(Math.max(0, Math.round(child.x || 0)), maxX);
  const nextY = Math.min(Math.max(0, Math.round(child.y || 0)), maxY);

  if (resized || nextX !== (child.x || 0) || nextY !== (child.y || 0)) {
    updateNode(child.id, {
      x: nextX,
      y: nextY,
      ...(resized && {
        styles: {
          ...(child.styles || {}),
          ...(nextW !== childWidth && { width: `${nextW}px` }),
          ...(nextH !== childHeight && { height: `${nextH}px` }),
        },
      }),
    });
  }
});
  }, [updateNode]);

  const handleResizeMouseUp = useCallback(() => {
    if (!isResizing) return;

    const el = elementRef.current as HTMLElement | null;
    setIsResizing(false);
    if (!el) return;

    // Persistir en el árbol (styles), para que sobreviva a re-render/guardado
    const width = el.style.width || `${Math.round(el.getBoundingClientRect().width)}px`;
    const height = el.style.height || `${Math.round(el.getBoundingClientRect().height)}px`;

    updateNode(nodeRef.current.id, {
      styles: {
        ...(nodeRef.current.styles || {}),
        width,
        height,
      },
    });

    clampChildrenToBounds(el);
  }, [isResizing, elementRef, updateNode, clampChildrenToBounds]);

  useEffect(() => {
    if (!isResizing) return;

    window.addEventListener('mousemove', handleResizeMouseMove, { passive: true });
    window.addEventListener('mouseup', handleResizeMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleResizeMouseMove);
      window.removeEventListener('mouseup', handleResizeMouseUp);
    };
  }, [isResizing, handleResizeMouseMove, handleResizeMouseUp]);

  useEffect(() => {
    if (node.type !== 'container' || isBody) return;
    const el = elementRef.current as HTMLElement | null;
    if (!el) return;
    clampChildrenToBounds(el);
  }, [node.type, isBody, node.styles?.width, node.styles?.height, clampChildrenToBounds]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelectNode(node.id);
  };


  //Handle doubleClick

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();

      const element = elementRef.current as HTMLElement  | null;

      if(!element) return;

      const targetRect = element.getBoundingClientRect();

      openEditor(
        node.id,
        node.content || '',
        targetRect
      );
    },
    [node.id, node.content, elementRef, openEditor]
  );


  const getInlineStyles = () => {
    const inlineStyles: React.CSSProperties = {};
    if (!node.styles) return inlineStyles;

    Object.entries(node.styles).forEach(([key, val]) => {
      const camelKey = key.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
      (inlineStyles as any)[camelKey] = val;
    });

    return inlineStyles;
  };

  const getPositionStyles = (): React.CSSProperties => {
    const styles: React.CSSProperties = {
      position: isBody ? 'relative' : 'absolute',
      top: 0,
      left: 0,
      boxSizing: 'border-box',
      ...getInlineStyles(),
    };


    // Inicializar la transformación de coordenadas
    if (!isBody) {
      styles.transform = `translate(${node.x || 0}px, ${node.y || 0}px)`;
    }

    if (node.zIndex !== undefined) styles.zIndex = node.zIndex;
    
    if (isSelected && !isBody) {
      styles.cursor = cursor;
    }

    return styles;
  };

  const style = getPositionStyles();


  // 1. RENDER CONTAINER NODE
  if (node.type === 'container') {
    if (isBody) {
      return (
        <div
          data-node-id={node.id}
          data-canvas-bounds=""
          style={style}
          onClick={handleClick}
          className={cn(
            'relative transition-all duration-150 w-full min-h-full bg-white overflow-hidden',
            isSelected && 'outline-2 outline-blue-600 -outline-offset-2'
          )}
        >
          {node.children && node.children.length > 0 ? (
            node.children.map((child) => (
              <CanvasNode
                key={child.id}
                node={child}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
              />
            ))
          ) : (
            <div className="absolute text-center py-6 text-[11px] text-gray-400 font-semibold border border-dashed border-gray-200 bg-gray-50/50 rounded-sm">
              Empty {node.name}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        ref={elementRef as React.RefObject<HTMLDivElement>}
        data-node-id={node.id}
        style={style}
        onClick={handleClick}
        {...handlers}
        className={cn(
          'relative',
          'transition-shadow duration-150',
          'border border-dashed border-gray-200 rounded-md hover:border-blue-300',
          isSelected && 'outline-2 outline-blue-600 outline-offset-1',
          isDragging && 'opacity-80 shadow-lg scale-[1.01] cursor-grabbing compliance-layer'
        )}
      >
        {isSelected && (
          <div className="absolute -top-5 left-0 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs z-20 pointer-events-none select-none whitespace-nowrap">
            {node.name}
          </div>
        )}

        <div
          data-canvas-bounds=""
          className="absolute inset-0 overflow-hidden"
        >
          {node.children && node.children.length > 0 ? (
            node.children.map((child) => (
              <CanvasNode
                key={child.id}
                node={child}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
              />
            ))
          ) : (
            <div className="text-center py-6 text-[11px] text-gray-400 font-semibold border border-dashed border-gray-200 bg-gray-50/50 rounded-sm min-w-[100px]">
              Empty {node.name}
            </div>
          )}
        </div>

        {/* Resize handle (solo cuando está seleccionado) */}
        {isSelected && (
          <div
            onMouseDown={handleResizeMouseDown}
            className={cn(
              'absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-sm border border-blue-600 bg-white shadow-xs',
              'cursor-se-resize',
              isResizing && 'bg-blue-50'
            )}
            title="Resize"
          />
        )}
      </div>
    );
  }

  // 2. RENDER PARAGRAPH NODE
  if (node.type === 'paragraph') {
    return (
      <div 
        ref={elementRef as React.RefObject<HTMLDivElement>}
        data-node-id={node.id}
        style={style} 
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        {...handlers}
        className="relative group/text"
      >
        <p
          className={cn(
            'text-gray-700 text-sm leading-relaxed  hover:bg-blue-50/30 rounded transition-colors m-0',
            isSelected && 'outline-2 outline-blue-600 rounded-sm',
            isEditingText && 'opacity-0'
          )}
        >
          {node.content || 'Start typing text here...'}
        </p>
        {isSelected && (
          <div className="absolute -top-3.5 left-0 bg-blue-600 text-white text-[9px] font-bold px-1 py-0.2 rounded shadow-xs z-20 pointer-events-none select-none whitespace-nowrap">
            {node.name}
          </div>
        )}
      </div>
    );
  }

  // 3. RENDER HEADING NODE
  if (node.type === 'heading') {
    return (
      <div 
        ref={elementRef as React.RefObject<HTMLDivElement>}
        data-node-id={node.id}
        style={style} 
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
        {...handlers}
        className="relative group/text"
      >
        <h2
          className={cn(
            'text-gray-900 text-lg font-bold p-1 hover:bg-blue-50/30 rounded transition-colors m-0',
            isSelected && 'outline-2 outline-blue-600 rounded-sm',
            isDragging && 'opacity-80 shadow-lg cursor-grabbing',
            isEditingText && 'opacity-0'
          )}
        >
          {node.content || 'Heading'}
        </h2>
        {isSelected && (
          <div className="absolute -top-3.5 left-0 bg-blue-600 text-white text-[9px] font-bold px-1 py-0.2 rounded shadow-xs z-20 pointer-events-none select-none whitespace-nowrap">
            {node.name}
          </div>
        )}
      </div>
    );
  }

  // 4. RENDER IMAGE NODE
  if (node.type === 'image') {
    return (
      <div
        ref={elementRef as React.RefObject<HTMLDivElement>}
        data-node-id={node.id}
        style={style}
        onClick={handleClick}
        {...handlers}
        className={cn(
          'relative p-1 rounded hover:bg-blue-50/30 transition-all overflow-hidden',
          isSelected && 'outline-2 outline-blue-600 rounded-sm',
          isDragging && 'opacity-80 shadow-lg cursor-grabbing'
        )}
      >
        <img
          src={node.content || 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=800&auto=format&fit=crop&q=60'}
          alt={node.name}
          className="max-w-full h-auto rounded-md shadow-xs object-cover block"
          style={node.styles}
        />
        {isSelected && (
          <div className="absolute -top-2 left-2 bg-blue-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs z-20 pointer-events-none select-none whitespace-nowrap">
            {node.name}
          </div>
        )}
      </div>
    );
  }

  // 5. RENDER VARIABLE NODE
  if (node.type === 'variable') {
    return (
      <div 
        ref={elementRef as React.RefObject<HTMLDivElement>}
        data-node-id={node.id}
        style={style}
        onClick={handleClick}
        {...handlers}
        className="relative inline-block"
      >
        <span
          className={cn(
            'inline-block text-black text-xs font-mono',
            isSelected && 'outline-2 outline-blue-600',
            isDragging && 'opacity-80 shadow-lg cursor-grabbing'
          )}
        >
          {`{${node.content || node.name}}`}
        </span>
        {isSelected && (
          <div className="absolute -top-3.5 left-0 bg-blue-600 text-white text-[9px] font-bold px-1 py-0.2 rounded shadow-xs z-20 pointer-events-none select-none whitespace-nowrap">
            Variable
          </div>
        )}
      </div>
    );
  }

  // FALLBACK FOR OTHER NODES
  return (
    <div
      ref={elementRef as React.RefObject<HTMLDivElement>}
      data-node-id={node.id}
      onClick={handleClick}
      style={style}
      {...handlers}
      className={cn(
        'p-3 border border-gray-200 rounded text-xs font-semibold hover:border-blue-400',
        isSelected && 'border-blue-600 ring-2 ring-blue-100',
        isDragging && 'opacity-80 shadow-lg cursor-grabbing'
      )}
    >
      {node.name} ({node.type})
    </div>
  );
}