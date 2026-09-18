// src/components/EditorApp.tsx

import { DndContext, DragOverlay, closestCenter, PointerSensor, useSensor, useSensors, type DragStartEvent, type DragEndEvent} from '@dnd-kit/core';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useDesignStore } from '../../stores/useDesignStore';
import { useEditorStore } from '../../stores/useEditorStore';
import { useComponentsStore } from '../../stores/useComponentStore';
import { useLayersStore } from '../layers/layer-store';
import CanvasRenderer from '../canvas/canvasRendered';
import { LayersPanel } from '../layers/LayersPanel';
import { PropertiesPanel } from '../properties/PropertiesPanel';
import  AddElementPanel  from '../addElementPanel';
import HeaderBar  from '../HeaderBar';
import InlineTextEditor from '../inlineTextEditor';
import type { TNode } from '../../types';
import { findNodeById } from '../../lib/utils';
import { useCanvasTextEditorStore } from '../../stores/useCanvasTextEditor';

interface EditorAppProps {
  projectId: string;
}

export default function EditorApp({ projectId }: EditorAppProps) {
  const [loading, setLoading] = useState(true);
  const [activeDragNode, setActiveDragNode] = useState<TNode | null>(null);
  const [didInitPages, setDidInitPages] = useState(false);

  // Stores de Zustand - siguiendo el patrón de Ycode
  const layersStore = useLayersStore();
  const designStore = useDesignStore();
  const editorStore = useEditorStore();
  const componentsStore = useComponentsStore();
  const textEditorStore = useCanvasTextEditorStore();

  // Sensores para drag & drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Cargar datos del proyecto
  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(`/api/projects/${projectId}`);
        if (!response.ok) throw new Error('Failed to load project');
        
        const project = await response.json();
        
        if (project) {
          const incomingPages = project.pages || [];
          designStore.setPages(incomingPages);
          componentsStore.setComponents(project.components || []);
          
          layersStore.setProject({
            id: project.id,
            name: project.name,
            nodes: project.nodes || [],
            collectionId: project.collectionId || null,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt,
          });
          
          editorStore.setEditorState({
            projectId: project.id,
            activePage: project.activePage || null,
            viewport: 'desktop',
            zoom: 100,
            showGrid: true,
            showGuides: true,
          });
        }
      } catch (error) {
        console.error('Error loading project:', error);
        
        const bodyId = 'body-node';
        const sectionId = 'section-node';
        const textId = 'text-node';

        const defaultNodes: TNode[] = [
          {
            id: bodyId,
            type: 'container',
            name: 'Body',
            content: '',
            children: [
              {
                id: sectionId,
                type: 'container',
                name: 'Container',
                content: '',
                children: [
                  {
                    id: textId,
                    type: 'paragraph',
                    name: 'Text',
                    content: 'Text',
                    children: [],
                    parentId: sectionId,
                    depth: 2,
                    index: 0,
                    styles: {},
                    attributes: {},
                    isVisible: true,
                    isLocked: false,
                  }
                ],
                parentId: bodyId,
                depth: 1,
                index: 0,
                styles: {
                  width: '100px',
                  height: '100px',
                },
                attributes: {},
                isVisible: true,
                isLocked: false,
              }
            ],
            parentId: null,
            depth: 0,
            index: 0,
            styles: {},
            attributes: {},
            isVisible: true,
            isLocked: false,
          }
        ];

        layersStore.setProject({
          id: projectId,
          name: 'Untitled Document',
          nodes: defaultNodes,
          collectionId: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        // Crear una página por defecto y seleccionarla
        const defaultPage = {
          id: `page-${Date.now()}`,
          title: 'Page 1',
          slug: 'page-1',
          nodes: defaultNodes,
        };
        designStore.setPages([defaultPage]);
        designStore.setCurrentPageId(defaultPage.id);
        
        // Seleccionar Body por defecto para que coincida con el diseño
        layersStore.selectNode(bodyId);
      } finally {
        setLoading(false);
      }
    })();
  }, [projectId]);

  // Inicializar / seleccionar página actual (solo una vez después de cargar)
  useEffect(() => {
    if (loading) return;
    if (didInitPages) return;

    const pages = designStore.pages || [];
    if (pages.length === 0) {
      // Si no hay páginas pero sí hay nodos en layers, crear page única con esos nodos
      const fallbackPage = {
        id: `page-${Date.now()}`,
        title: 'Page 1',
        slug: 'page-1',
        nodes: layersStore.nodes,
      };
      designStore.setPages([fallbackPage]);
      designStore.setCurrentPageId(fallbackPage.id);
      setDidInitPages(true);
      return;
    }

    // Seleccionar la primera si no hay currentPageId
    if (!designStore.currentPageId) {
      designStore.setCurrentPageId(pages[0].id);
    }
    setDidInitPages(true);
  }, [loading, didInitPages, designStore.pages, designStore.currentPageId, layersStore.nodes]);

  const currentPageNodes: TNode[] = useMemo(() => {
    const pageId = designStore.currentPageId;
    const page = (designStore.pages || []).find((p: any) => p.id === pageId);
    return (page?.nodes || []) as TNode[];
  }, [designStore.pages, designStore.currentPageId]);

  // Cuando cambia la página seleccionada, reflejarla en el canvas/layers store
  useEffect(() => {
    if (loading) return;
    layersStore.setNodes(currentPageNodes);
  }, [loading, designStore.currentPageId]);

  // Persistir cualquier cambio del árbol actual hacia la página actual
  useEffect(() => {
    if (loading) return;
    if (!designStore.currentPageId) return;
    designStore.updateCurrentPageNodes(layersStore.nodes);
  }, [loading, designStore.currentPageId, layersStore.nodes]);

  // Auto-guardado
  useEffect(() => {
    if (loading) return;

    const saveInterval = setInterval(async () => {
      try {
        const currentProject = {
          id: layersStore.project?.id,
          nodes: layersStore.nodes,
          pages: designStore.pages,
          components: componentsStore.components,
          collectionId: layersStore.project?.collectionId,
        };

        await fetch(`/api/projects/${projectId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentProject),
        });
      } catch (error) {
        console.error('Error auto-saving project:', error);
      }
    }, 5000);

    return () => clearInterval(saveInterval);
  }, [projectId, loading, layersStore.nodes, designStore.pages, componentsStore.components]);

  // Guardar antes de cerrar
  useEffect(() => {
    const handleBeforeUnload = () => {
      const currentProject = {
        id: layersStore.project?.id,
        nodes: layersStore.nodes,
        pages: designStore.pages,
        components: componentsStore.components,
      };
      
      navigator.sendBeacon(
        `/api/projects/${projectId}`,
        JSON.stringify(currentProject)
      );
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [projectId, layersStore.nodes]);

  // Handlers de Drag & Drop
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const nodeId = active.id as string;
    const node = findNodeById(layersStore.nodes, nodeId);
    
    if (node) {
      setActiveDragNode(node);
      layersStore.setIsDragging(true);
    }
  }, [layersStore.nodes]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const fromIndex = layersStore.nodes.findIndex(n => n.id === active.id);
      const toIndex = layersStore.nodes.findIndex(n => n.id === over.id);
      
      if (fromIndex !== -1 && toIndex !== -1) {
        layersStore.moveNode(fromIndex, toIndex);
      }
    }
    
    setActiveDragNode(null);
    layersStore.setIsDragging(false);
  }, [layersStore.nodes]);

  const handleDragCancel = useCallback(() => {
    setActiveDragNode(null);
    layersStore.setIsDragging(false);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-[#2e2e4e] border-t-[#6c6cf0] rounded-full animate-spin" />
          <p className="text-sm text-[#8a8aaa]">Loading editor...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen ">
       <HeaderBar />
        
      <div className="flex flex-1 overflow-hidden">
        {/* Panel de Capas - Se comunica con el store (Izquierda) */}
        <LayersPanel />

        {/* Área central: Canvas con Drag & Drop */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="flex-1 relative overflow-auto bg-[#f3f4f6]">
            <CanvasRenderer
              nodes={layersStore.nodes}
              selectedNodeId={layersStore.selectedNodeId}
              onSelectNode={(nodeId) => layersStore.selectNode(nodeId)}
              isDragging={layersStore.isDragging}
            />
          </div>

          {/* Overlay del elemento arrastrado */}
          <DragOverlay>
            {activeDragNode ? (
              <div className="px-4 py-2 bg-blue-600 border border-blue-500 rounded-lg shadow-lg cursor-grabbing">
                <span className="text-sm font-medium text-white">
                  {activeDragNode.name}
                </span>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* 
          AddElementPanel (PropertiesPanel) - Se comunica directamente con el store (Derecha)
        */}
        <AddElementPanel />
      </div>

      {/* Editor de texto inline */}
     
      {textEditorStore.nodeId &&
        textEditorStore.targetRect && (
      <InlineTextEditor
        key={textEditorStore.nodeId}
        targetRect={textEditorStore.targetRect}
      />
)}

    </div>
  );
}