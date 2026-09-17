import { create } from 'zustand';

interface CanvasTextEditorState {
  isOpen: boolean;
  nodeId: string | null;
  content: string;
  targetRect: DOMRect | null;

  openEditor: (
    nodeId: string,
    initialContent: string,
    targetRect: DOMRect
  ) => void;

  closeEditor: () => void;
}

export const useCanvasTextEditorStore =
  create<CanvasTextEditorState>((set) => ({
    isOpen: false,
    nodeId: null,
    content: '',
    targetRect: null,

    openEditor: (nodeId, content, targetRect) =>
      set({
        isOpen: true,
        nodeId,
        content,
        targetRect,
      }),

    closeEditor: () =>
      set({
        isOpen: false,
        nodeId: null,
        content: '',
        targetRect: null,
      }),
  }));