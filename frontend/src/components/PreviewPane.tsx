import { useRef, useEffect } from "react";
import { useEditorStore } from "../store/editorStore";
import type { DetectedBlock } from "../types";

export function PreviewPane() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pageHtml = useEditorStore((s) => s.pageHtml);
  const blocks = useEditorStore((s) => s.blocks);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const hoveredBlockId = useEditorStore((s) => s.hoveredBlockId);
  const setSelectedBlock = useEditorStore((s) => s.setSelectedBlock);
  const setHoveredBlock = useEditorStore((s) => s.setHoveredBlock);

  // Load the page HTML into the iframe.
  // The HTML already has data-blocksmith-id and data-blocksmith-field-id
  // stamped by the backend, so no element discovery needed.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !pageHtml) return;

    iframe.srcdoc = pageHtml;

    const onLoad = () => {
      injectOverlayStyles(iframe);
      attachBlockListeners(iframe, blocks, setSelectedBlock, setHoveredBlock);
    };

    iframe.addEventListener("load", onLoad);
    return () => iframe.removeEventListener("load", onLoad);
  }, [pageHtml]);

  // Update highlights when selection/hover changes
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) return;
    updateHighlights(iframe, selectedBlockId, hoveredBlockId);
  }, [selectedBlockId, hoveredBlockId]);

  // Sync field edits and block order into the iframe DOM in real-time
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) return;
    applyFieldEdits(iframe, blocks);
    applyBlockOrder(iframe, blocks);
  }, [blocks]);

  return (
    <div className="flex-1 bg-gray-950 overflow-hidden flex flex-col">
      <div className="h-10 bg-gray-900/50 border-b border-gray-800 flex items-center px-4 shrink-0">
        <span className="text-xs text-gray-500">Live Preview</span>
        <div className="flex-1" />
        <span className="text-xs text-gray-600">
          Hover to highlight, click to select
        </span>
      </div>

      <div className="flex-1 overflow-hidden">
        <iframe
          ref={iframeRef}
          className="w-full h-full border-0"
          sandbox="allow-same-origin allow-scripts"
          title="Page Preview"
        />
      </div>
    </div>
  );
}

/** Apply field content changes directly to the pre-tagged DOM elements */
function applyFieldEdits(iframe: HTMLIFrameElement, blocks: DetectedBlock[]) {
  const doc = iframe.contentDocument;
  if (!doc) return;

  const allFields = flattenFields(blocks);

  for (const field of allFields) {
    const el = doc.querySelector(`[data-blocksmith-field-id="${field.id}"]`);
    if (!el) {
      // For a-text fields, find the parent link element by the reference id
      if (field.tagName === "a-text") {
        const linkEl = doc.querySelector(
          `[data-blocksmith-field-id="${field.selector}"]`
        );
        if (linkEl && linkEl.textContent !== field.content) {
          linkEl.textContent = field.content;
        }
      }
      continue;
    }

    if (field.type === "text") {
      if (el.textContent !== field.content) {
        el.textContent = field.content;
      }
    } else if (field.type === "image") {
      const img = el as HTMLImageElement;
      if (img.src !== field.content) {
        img.src = field.content;
      }
    } else if (field.type === "link") {
      const link = el as HTMLAnchorElement;
      if (link.href !== field.content) {
        link.href = field.content;
      }
    }
  }
}

/** Collect all editable fields from blocks and their children */
function flattenFields(blocks: DetectedBlock[]) {
  const fields: DetectedBlock["editableFields"] = [];
  for (const block of blocks) {
    fields.push(...block.editableFields);
    if (block.children.length > 0) {
      fields.push(...flattenFields(block.children));
    }
  }
  return fields;
}

/** Reorder DOM elements to match sidebar block order */
function applyBlockOrder(iframe: HTMLIFrameElement, blocks: DetectedBlock[]) {
  const doc = iframe.contentDocument;
  if (!doc) return;

  reorderLevel(doc, blocks);

  // Also reorder children within each block
  for (const block of blocks) {
    if (block.children.length >= 2) {
      reorderLevel(doc, block.children);
    }
  }
}

function reorderLevel(doc: Document, blocks: DetectedBlock[]) {
  if (blocks.length < 2) return;

  const els = blocks
    .map((b) => doc.querySelector(`[data-blocksmith-id="${b.id}"]`))
    .filter((el): el is HTMLElement => el !== null);

  if (els.length < 2) return;

  // Group by parent
  const parentGroups = new Map<HTMLElement, HTMLElement[]>();
  for (const el of els) {
    const parent = el.parentElement;
    if (!parent) continue;
    if (!parentGroups.has(parent)) parentGroups.set(parent, []);
    parentGroups.get(parent)!.push(el);
  }

  for (const [parent, elements] of parentGroups) {
    if (elements.length < 2) continue;
    for (let i = 1; i < elements.length; i++) {
      const prev = elements[i - 1];
      const curr = elements[i];
      if (prev.nextElementSibling !== curr) {
        parent.insertBefore(curr, prev.nextElementSibling);
      }
    }
  }
}

/** Inject highlight/overlay CSS into the iframe */
function injectOverlayStyles(iframe: HTMLIFrameElement) {
  const doc = iframe.contentDocument;
  if (!doc || doc.getElementById("blocksmith-styles")) return;

  const style = doc.createElement("style");
  style.id = "blocksmith-styles";
  style.textContent = `
    [data-blocksmith-id] {
      outline: 2px dashed transparent !important;
      outline-offset: 2px !important;
      transition: outline-color 0.15s ease, background-color 0.15s ease !important;
      cursor: pointer !important;
      position: relative !important;
    }
    [data-blocksmith-id]:hover {
      outline-color: rgba(76, 110, 245, 0.5) !important;
    }
    [data-blocksmith-id].bs-selected {
      outline: 2px solid rgba(76, 110, 245, 0.9) !important;
      outline-offset: 2px !important;
      box-shadow: 0 0 0 4px rgba(76, 110, 245, 0.15) !important;
    }
    [data-blocksmith-id].bs-hovered {
      outline-color: rgba(76, 110, 245, 0.6) !important;
      background-color: rgba(76, 110, 245, 0.03) !important;
    }
    .bs-label {
      position: absolute !important;
      top: -22px !important;
      left: 0 !important;
      background: #4c6ef5 !important;
      color: white !important;
      font-size: 10px !important;
      font-family: system-ui, sans-serif !important;
      padding: 2px 6px !important;
      border-radius: 3px 3px 0 0 !important;
      white-space: nowrap !important;
      z-index: 99999 !important;
      pointer-events: none !important;
      opacity: 0 !important;
      transition: opacity 0.15s ease !important;
    }
    [data-blocksmith-id]:hover > .bs-label,
    [data-blocksmith-id].bs-selected > .bs-label,
    [data-blocksmith-id].bs-hovered > .bs-label {
      opacity: 1 !important;
    }
  `;
  doc.head.appendChild(style);
}

/** Attach click/hover listeners to pre-tagged block elements */
function attachBlockListeners(
  iframe: HTMLIFrameElement,
  blocks: DetectedBlock[],
  onSelect: (id: string | null) => void,
  onHover: (id: string | null) => void
) {
  const doc = iframe.contentDocument;
  if (!doc) return;

  const allBlocks = flattenBlocks(blocks);

  for (const block of allBlocks) {
    const el = doc.querySelector(`[data-blocksmith-id="${block.id}"]`);
    if (!el) continue;

    // Add label
    const label = doc.createElement("span");
    label.className = "bs-label";
    label.textContent = block.label;
    el.appendChild(label);

    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onSelect(block.id);
    });
    el.addEventListener("mouseenter", () => onHover(block.id));
    el.addEventListener("mouseleave", () => onHover(null));
  }
}

function flattenBlocks(blocks: DetectedBlock[]): DetectedBlock[] {
  const result: DetectedBlock[] = [];
  for (const block of blocks) {
    result.push(block);
    if (block.children.length > 0) {
      result.push(...flattenBlocks(block.children));
    }
  }
  return result;
}

function updateHighlights(
  iframe: HTMLIFrameElement,
  selectedId: string | null,
  hoveredId: string | null
) {
  const doc = iframe.contentDocument;
  if (!doc) return;

  doc.querySelectorAll(".bs-selected").forEach((el) =>
    el.classList.remove("bs-selected")
  );
  doc.querySelectorAll(".bs-hovered").forEach((el) =>
    el.classList.remove("bs-hovered")
  );

  if (selectedId) {
    const el = doc.querySelector(`[data-blocksmith-id="${selectedId}"]`);
    if (el) el.classList.add("bs-selected");
  }
  if (hoveredId && hoveredId !== selectedId) {
    const el = doc.querySelector(`[data-blocksmith-id="${hoveredId}"]`);
    if (el) el.classList.add("bs-hovered");
  }
}
