import { useEditorStore } from "./store/editorStore";
import { UrlInput } from "./components/UrlInput";
import { BlockSidebar } from "./components/BlockSidebar";
import { PreviewPane } from "./components/PreviewPane";
import { FieldEditor } from "./components/FieldEditor";
import { Header } from "./components/Header";

export function App() {
  const status = useEditorStore((s) => s.status);

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <Header />

      {status === "idle" || status === "fetching" || status === "error" ? (
        <div className="flex-1 flex items-center justify-center">
          <UrlInput />
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">
          {/* Left sidebar — block hierarchy */}
          <BlockSidebar />

          {/* Center — live preview */}
          <PreviewPane />

          {/* Right sidebar — field editor */}
          <FieldEditor />
        </div>
      )}
    </div>
  );
}
