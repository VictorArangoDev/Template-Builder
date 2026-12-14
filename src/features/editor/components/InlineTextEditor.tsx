import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useLayersStore } from '../store/useLayersStore';
import { useCanvasTextEditorStore } from '../store/useCanvasTextEditor';

interface InlineTextEditorProps {
  targetRect: DOMRect;
}

function persistEditorContent(text: string) {
  const { nodeId, closeEditor } = useCanvasTextEditorStore.getState();
  if (!nodeId) {
    closeEditor();
    return;
  }

  useLayersStore.getState().updateNode(nodeId, {
    content: text,
  });

  closeEditor();
}

export default function InlineTextEditor({
  targetRect,
}: InlineTextEditorProps) {
  const nodeId = useCanvasTextEditorStore((state) => state.nodeId);
  const content = useCanvasTextEditorStore((state) => state.content);

  const editor = useEditor({
    extensions: [StarterKit],
    content,
    autofocus: true,
    immediatelyRender: false,
    onBlur: ({ editor }) => {
      persistEditorContent(editor.getText());
    },
  });

  if (!nodeId || !targetRect) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: targetRect.top,
        left: targetRect.left,
        zIndex: 50,
        minWidth: 200,
      }}
      className="bg-white border shadow-lg p-2 rounded"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <EditorContent editor={editor} />
    </div>
  );
}