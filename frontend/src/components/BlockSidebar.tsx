import { useEditorStore } from "../store/editorStore";
import type { DetectedBlock, BlockType } from "../types";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";

export function BlockSidebar() {
  const blocks = useEditorStore((s) => s.blocks);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const hoveredBlockId = useEditorStore((s) => s.hoveredBlockId);
  const setSelectedBlock = useEditorStore((s) => s.setSelectedBlock);
  const setHoveredBlock = useEditorStore((s) => s.setHoveredBlock);
  const deleteBlock = useEditorStore((s) => s.deleteBlock);
  const duplicateBlock = useEditorStore((s) => s.duplicateBlock);
  const reorderBlocks = useEditorStore((s) => s.reorderBlocks);
  const reorderChildren = useEditorStore((s) => s.reorderChildren);

  const [activeId, setActiveId] = useState<string | null>(null);

  // Find the active block in top-level or children
  const allBlocks = blocks.flatMap((b) => [b, ...b.children]);
  const activeBlock = activeId ? allBlocks.find((b) => b.id === activeId) : null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeIdStr = String(active.id);
    const overIdStr = String(over.id);

    // Check if both are top-level blocks
    const activeTopIdx = blocks.findIndex((b) => b.id === activeIdStr);
    const overTopIdx = blocks.findIndex((b) => b.id === overIdStr);

    if (activeTopIdx !== -1 && overTopIdx !== -1) {
      reorderBlocks(activeTopIdx, overTopIdx);
      return;
    }

    // Check if both are children of the same parent
    for (const parent of blocks) {
      const activeChildIdx = parent.children.findIndex(
        (c) => c.id === activeIdStr
      );
      const overChildIdx = parent.children.findIndex(
        (c) => c.id === overIdStr
      );
      if (activeChildIdx !== -1 && overChildIdx !== -1) {
        reorderChildren(parent.id, activeChildIdx, overChildIdx);
        return;
      }
    }
  }

  return (
    <aside className="w-72 bg-gray-900 border-r border-gray-800 flex flex-col shrink-0">
      <div className="p-3 border-b border-gray-800">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          Blocks
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {blocks.length > 0 ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            {/* Top-level blocks */}
            <SortableContext
              items={blocks.map((b) => b.id)}
              strategy={verticalListSortingStrategy}
            >
              {blocks.map((block) => (
                <div key={block.id} className="mb-1">
                  <SortableBlockItem
                    block={block}
                    isSelected={selectedBlockId === block.id}
                    isHovered={hoveredBlockId === block.id}
                    onSelect={() =>
                      setSelectedBlock(
                        selectedBlockId === block.id ? null : block.id
                      )
                    }
                    onHover={(h) => setHoveredBlock(h ? block.id : null)}
                    onDelete={() => deleteBlock(block.id)}
                    onDuplicate={() => duplicateBlock(block.id)}
                  />

                  {/* Nested children (grid/card items) */}
                  {block.children.length > 0 && (
                    <div className="ml-5 mt-1 pl-2 border-l border-gray-800 space-y-1">
                      <SortableContext
                        items={block.children.map((c) => c.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        {block.children.map((child) => (
                          <SortableBlockItem
                            key={child.id}
                            block={child}
                            isSelected={selectedBlockId === child.id}
                            isHovered={hoveredBlockId === child.id}
                            onSelect={() =>
                              setSelectedBlock(
                                selectedBlockId === child.id
                                  ? null
                                  : child.id
                              )
                            }
                            onHover={(h) =>
                              setHoveredBlock(h ? child.id : null)
                            }
                            onDelete={() => deleteBlock(child.id)}
                            onDuplicate={() => duplicateBlock(child.id)}
                          />
                        ))}
                      </SortableContext>
                    </div>
                  )}
                </div>
              ))}
            </SortableContext>

            <DragOverlay dropAnimation={null}>
              {activeBlock ? (
                <BlockItemContent block={activeBlock} isDragOverlay />
              ) : null}
            </DragOverlay>
          </DndContext>
        ) : (
          <p className="text-sm text-gray-600 text-center py-8">
            No blocks detected
          </p>
        )}
      </div>
    </aside>
  );
}

interface SortableBlockItemProps {
  block: DetectedBlock;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (hovered: boolean) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function SortableBlockItem({
  block,
  isSelected,
  isHovered,
  onSelect,
  onHover,
  onDelete,
  onDuplicate,
}: SortableBlockItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onSelect}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer transition-colors ${
        isSelected
          ? "bg-brand-600/20 border border-brand-500/30 text-white"
          : isHovered
          ? "bg-gray-800 text-gray-200"
          : "text-gray-400 hover:bg-gray-800/50 hover:text-gray-300"
      }`}
    >
      <button
        {...attributes}
        {...listeners}
        className="p-0.5 text-gray-600 hover:text-gray-400 cursor-grab active:cursor-grabbing touch-none shrink-0"
        onClick={(e) => e.stopPropagation()}
        title="Drag to reorder"
      >
        <GripIcon />
      </button>

      <BlockIcon type={block.type} />

      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{block.label}</div>
        <div className="text-xs text-gray-600 truncate">
          {block.editableFields.length} field
          {block.editableFields.length !== 1 ? "s" : ""}
        </div>
      </div>

      <div className="hidden group-hover:flex items-center gap-0.5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          className="p-1 text-gray-500 hover:text-brand-400 transition-colors"
          title="Duplicate"
        >
          <CopyIcon />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="p-1 text-gray-500 hover:text-red-400 transition-colors"
          title="Delete"
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

function BlockItemContent({
  block,
  isDragOverlay,
}: {
  block: DetectedBlock;
  isDragOverlay?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg ${
        isDragOverlay
          ? "bg-gray-800 border border-brand-500/50 text-white shadow-lg shadow-black/30"
          : "text-gray-400"
      }`}
    >
      <GripIcon />
      <BlockIcon type={block.type} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{block.label}</div>
      </div>
    </div>
  );
}

function BlockIcon({ type }: { type: BlockType }) {
  const colorMap: Record<BlockType, string> = {
    navigation: "bg-blue-400",
    hero: "bg-purple-400",
    header: "bg-indigo-400",
    content: "bg-green-400",
    card: "bg-yellow-400",
    "card-group": "bg-yellow-500",
    testimonial: "bg-pink-400",
    pricing: "bg-emerald-400",
    faq: "bg-orange-400",
    gallery: "bg-cyan-400",
    form: "bg-rose-400",
    footer: "bg-gray-400",
    section: "bg-sky-400",
    generic: "bg-gray-500",
  };
  return (
    <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorMap[type]}`} />
  );
}

function GripIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
      <circle cx="5" cy="3" r="1.5" />
      <circle cx="11" cy="3" r="1.5" />
      <circle cx="5" cy="8" r="1.5" />
      <circle cx="11" cy="8" r="1.5" />
      <circle cx="5" cy="13" r="1.5" />
      <circle cx="11" cy="13" r="1.5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
    </svg>
  );
}
