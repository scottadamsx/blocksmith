import { useEditorStore } from "../store/editorStore";

export function Header() {
  const status = useEditorStore((s) => s.status);
  const pageTitle = useEditorStore((s) => s.pageTitle);
  const url = useEditorStore((s) => s.url);
  const reset = useEditorStore((s) => s.reset);
  const blockCount = useEditorStore((s) => s.blocks.length);

  return (
    <header className="h-14 bg-gray-900 border-b border-gray-800 flex items-center px-4 shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-2.5 mr-6">
        <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <rect x="1" y="1" width="6" height="6" rx="1" fill="white" />
            <rect x="11" y="1" width="6" height="6" rx="1" fill="white" opacity="0.7" />
            <rect x="1" y="11" width="6" height="6" rx="1" fill="white" opacity="0.7" />
            <rect x="11" y="11" width="6" height="6" rx="1" fill="white" opacity="0.5" />
          </svg>
        </div>
        <span className="text-lg font-semibold tracking-tight">Blocksmith</span>
      </div>

      {/* Page info when editing */}
      {status === "ready" && (
        <>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="text-sm text-gray-400 truncate max-w-md">
              {pageTitle || url}
            </span>
            <span className="text-xs bg-brand-600/20 text-brand-300 px-2 py-0.5 rounded-full">
              {blockCount} blocks
            </span>
          </div>

          <button
            onClick={reset}
            className="text-sm text-gray-400 hover:text-white transition-colors px-3 py-1.5 rounded hover:bg-gray-800"
          >
            New Page
          </button>
        </>
      )}
    </header>
  );
}
