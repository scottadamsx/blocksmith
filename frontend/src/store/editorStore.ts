import { create } from "zustand";
import type { DetectedBlock, FetchResult, EditorStatus } from "../types";

interface EditorState {
  // Page state
  status: EditorStatus;
  url: string;
  pageHtml: string;
  pageTitle: string;
  blocks: DetectedBlock[];
  error: string | null;
  fetchedAt: string | null;

  // Editor state
  selectedBlockId: string | null;
  hoveredBlockId: string | null;

  // Actions
  setUrl: (url: string) => void;
  fetchSite: (url: string) => Promise<void>;
  setSelectedBlock: (id: string | null) => void;
  setHoveredBlock: (id: string | null) => void;
  updateField: (blockId: string, fieldId: string, content: string) => void;
  reorderBlocks: (fromIndex: number, toIndex: number) => void;
  reorderChildren: (
    parentId: string,
    fromIndex: number,
    toIndex: number
  ) => void;
  deleteBlock: (id: string) => void;
  duplicateBlock: (id: string) => void;
  reset: () => void;
}

const initialState = {
  status: "idle" as EditorStatus,
  url: "",
  pageHtml: "",
  pageTitle: "",
  blocks: [] as DetectedBlock[],
  error: null as string | null,
  fetchedAt: null as string | null,
  selectedBlockId: null as string | null,
  hoveredBlockId: null as string | null,
};

export const useEditorStore = create<EditorState>((set, get) => ({
  ...initialState,

  setUrl: (url) => set({ url }),

  fetchSite: async (url: string) => {
    set({ status: "fetching", error: null, url });

    try {
      const response = await fetch("/api/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        let message = `HTTP ${response.status}`;
        try {
          const err = await response.json();
          message = err.error || err.details || message;
        } catch {
          message = response.statusText || message;
        }
        throw new Error(message);
      }

      const data: FetchResult = await response.json();

      set({
        status: "ready",
        pageHtml: data.html,
        pageTitle: data.title,
        blocks: data.blocks,
        fetchedAt: data.fetchedAt,
        selectedBlockId: null,
        hoveredBlockId: null,
      });
    } catch (err) {
      set({
        status: "error",
        error: err instanceof Error ? err.message : "Failed to fetch site",
      });
    }
  },

  setSelectedBlock: (id) => set({ selectedBlockId: id }),
  setHoveredBlock: (id) => set({ hoveredBlockId: id }),

  updateField: (blockId, fieldId, content) => {
    set({ blocks: updateFieldInBlocks(get().blocks, blockId, fieldId, content) });
  },

  reorderBlocks: (fromIndex, toIndex) => {
    const blocks = [...get().blocks];
    const [moved] = blocks.splice(fromIndex, 1);
    blocks.splice(toIndex, 0, moved);
    blocks.forEach((b, i) => (b.order = i));
    set({ blocks });
  },

  reorderChildren: (parentId, fromIndex, toIndex) => {
    const blocks = get().blocks.map((block) => {
      if (block.id !== parentId) return block;
      const children = [...block.children];
      const [moved] = children.splice(fromIndex, 1);
      children.splice(toIndex, 0, moved);
      children.forEach((c, i) => (c.order = i));
      return { ...block, children };
    });
    set({ blocks });
  },

  deleteBlock: (id) => {
    // Delete from top-level or from within a parent's children
    const blocks = get().blocks
      .filter((b) => b.id !== id)
      .map((b) => ({
        ...b,
        children: b.children.filter((c) => c.id !== id),
      }));
    set({ blocks });
    if (get().selectedBlockId === id) {
      set({ selectedBlockId: null });
    }
  },

  duplicateBlock: (id) => {
    const blocks = [...get().blocks];

    // Check top level
    const topIdx = blocks.findIndex((b) => b.id === id);
    if (topIdx !== -1) {
      const clone = cloneBlock(blocks[topIdx]);
      blocks.splice(topIdx + 1, 0, clone);
      blocks.forEach((b, i) => (b.order = i));
      set({ blocks });
      return;
    }

    // Check inside children
    const updated = blocks.map((block) => {
      const childIdx = block.children.findIndex((c) => c.id === id);
      if (childIdx === -1) return block;
      const children = [...block.children];
      const clone = cloneBlock(children[childIdx]);
      children.splice(childIdx + 1, 0, clone);
      children.forEach((c, i) => (c.order = i));
      return { ...block, children };
    });
    set({ blocks: updated });
  },

  reset: () => set(initialState),
}));

/** Recursively update a field's content in the block tree */
function updateFieldInBlocks(
  blocks: DetectedBlock[],
  blockId: string,
  fieldId: string,
  content: string
): DetectedBlock[] {
  return blocks.map((block) => {
    if (block.id === blockId) {
      return {
        ...block,
        editableFields: block.editableFields.map((f) =>
          f.id === fieldId ? { ...f, content } : f
        ),
      };
    }
    if (block.children.length > 0) {
      return {
        ...block,
        children: updateFieldInBlocks(block.children, blockId, fieldId, content),
      };
    }
    return block;
  });
}

function cloneBlock(block: DetectedBlock): DetectedBlock {
  return {
    ...block,
    id: crypto.randomUUID().replace(/-/g, "").slice(0, 16),
    label: `${block.label} (copy)`,
    order: block.order + 1,
    children: block.children.map(cloneBlock),
    editableFields: block.editableFields.map((f) => ({
      ...f,
      id: crypto.randomUUID().replace(/-/g, "").slice(0, 16),
    })),
  };
}
