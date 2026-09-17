import { useState, useCallback, useRef, useEffect } from 'react';

interface UseDragAndDropProps {
  nodeId: string;
  initialX: number;
  initialY: number;
  onDragStart?: () => void;
  onDragEnd?: (x: number, y: number) => void;
  onDragMove?: (x: number, y: number) => void;
  disabled?: boolean;
}

function getElementScale(element: HTMLElement): number {
  const width = element.offsetWidth;
  if (!width) return 1;
  return element.getBoundingClientRect().width / width;
}

function clampToParentBounds(
  element: HTMLElement,
  x: number,
  y: number
): { x: number; y: number } {
  const parent = element.parentElement?.closest(
    '[data-canvas-bounds]'
  ) as HTMLElement | null;

  if (!parent) {
    return {
      x: Math.max(0, Math.round(x)),
      y: Math.max(0, Math.round(y)),
    };
  }

  const maxX = Math.max(0, parent.clientWidth - element.offsetWidth);
  const maxY = Math.max(0, parent.clientHeight - element.offsetHeight);

  return {
    x: Math.min(Math.max(0, Math.round(x)), maxX),
    y: Math.min(Math.max(0, Math.round(y)), maxY),
  };
}

export const useDragAndDrop = ({
  initialX,
  initialY,
  onDragStart,
  onDragEnd,
  onDragMove,
  disabled = false,
}: UseDragAndDropProps) => {
  const [isDragging, setIsDragging] = useState(false);
  
  // Guardamos las posiciones en refs para evitar re-renders en cada movimiento
  const dragStartPos = useRef({ x: 0, y: 0 });
  const elementStartPos = useRef({ x: initialX, y: initialY });
  const currentPos = useRef({ x: initialX, y: initialY });
  
  const elementRef = useRef<HTMLElement | null>(null);

  // Sincronizar coordenadas cuando cambian desde el Store externo (ej: panel de propiedades)
  useEffect(() => {
    if (!isDragging) {
      elementStartPos.current = { x: initialX, y: initialY };
      currentPos.current = { x: initialX, y: initialY };
      if (elementRef.current) {
        elementRef.current.style.transform = `translate(${initialX}px, ${initialY}px)`;
      }
    }
  }, [initialX, initialY, isDragging]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (disabled) return;
    if (e.detail > 1) return;

    e.preventDefault();
    e.stopPropagation();
    
    setIsDragging(true);
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    elementStartPos.current = { ...currentPos.current };
    
    onDragStart?.();
  }, [disabled, onDragStart]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;

    const el = elementRef.current;
    const scale = el ? getElementScale(el) : 1;
    const deltaX = (e.clientX - dragStartPos.current.x) / scale;
    const deltaY = (e.clientY - dragStartPos.current.y) / scale;

    let nextX = elementStartPos.current.x + deltaX;
    let nextY = elementStartPos.current.y + deltaY;

    if (el) {
      const clamped = clampToParentBounds(el, nextX, nextY);
      nextX = clamped.x;
      nextY = clamped.y;
    }

    currentPos.current = { x: nextX, y: nextY };

    if (el) {
      el.style.transform = `translate(${nextX}px, ${nextY}px)`;
    }

    onDragMove?.(nextX, nextY);
  }, [isDragging, onDragMove]);

  const handleMouseUp = useCallback(() => {
    if (!isDragging) return;

    setIsDragging(false);

    const el = elementRef.current;
    const nextPos = el
      ? clampToParentBounds(el, currentPos.current.x, currentPos.current.y)
      : currentPos.current;

    currentPos.current = nextPos;
    if (el) {
      el.style.transform = `translate(${nextPos.x}px, ${nextPos.y}px)`;
    }

    onDragEnd?.(nextPos.x, nextPos.y);
  }, [isDragging, onDragEnd]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      window.addEventListener('mouseup', handleMouseUp);
      
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  return {
    isDragging,
    elementRef,
    handlers: {
      onMouseDown: handleMouseDown,
    },
    cursor: isDragging ? 'grabbing' : 'grab',
  };
};