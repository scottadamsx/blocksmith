import { useState } from "react";
import { useEditorStore } from "../store/editorStore";

export function UrlInput() {
  const [inputUrl, setInputUrl] = useState("");
  const status = useEditorStore((s) => s.status);
  const error = useEditorStore((s) => s.error);
  const fetchSite = useEditorStore((s) => s.fetchSite);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let url = inputUrl.trim();
    if (!url) return;

    // Auto-prepend https if no protocol
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }

    fetchSite(url);
  };

  const isFetching = status === "fetching";

  return (
    <div className="w-full max-w-xl px-6">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold mb-3 tracking-tight">
          Turn any website into
          <br />
          <span className="text-brand-400">editable blocks</span>
        </h1>
        <p className="text-gray-400 text-lg">
          Paste a URL to decompose it into visual puzzle pieces you can edit.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          placeholder="https://example.com"
          disabled={isFetching}
          className="flex-1 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 transition-colors disabled:opacity-50"
          autoFocus
        />
        <button
          type="submit"
          disabled={isFetching || !inputUrl.trim()}
          className="px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isFetching ? (
            <>
              <LoadingSpinner />
              Analyzing...
            </>
          ) : (
            "Analyze"
          )}
        </button>
      </form>

      {error && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
          {error}
        </div>
      )}

      {isFetching && (
        <div className="mt-6 text-center text-gray-500 text-sm">
          Fetching page and detecting content blocks...
        </div>
      )}
    </div>
  );
}

function LoadingSpinner() {
  return (
    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}
