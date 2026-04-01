import { useEditorStore } from "../store/editorStore";
import type { EditableField } from "../types";

export function FieldEditor() {
  const blocks = useEditorStore((s) => s.blocks);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const updateField = useEditorStore((s) => s.updateField);

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId);

  if (!selectedBlock) {
    return (
      <aside className="w-72 bg-gray-900 border-l border-gray-800 flex items-center justify-center shrink-0">
        <p className="text-sm text-gray-600 text-center px-6">
          Select a block to view and edit its content
        </p>
      </aside>
    );
  }

  const textFields = selectedBlock.editableFields.filter(
    (f) => f.type === "text"
  );
  const imageFields = selectedBlock.editableFields.filter(
    (f) => f.type === "image"
  );
  const linkFields = selectedBlock.editableFields.filter(
    (f) => f.type === "link"
  );

  const onFieldChange = (fieldId: string, content: string) => {
    updateField(selectedBlock.id, fieldId, content);
  };

  return (
    <aside className="w-72 bg-gray-900 border-l border-gray-800 flex flex-col shrink-0">
      {/* Block info */}
      <div className="p-3 border-b border-gray-800">
        <h2 className="text-sm font-semibold text-white truncate">
          {selectedBlock.label}
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Type: {selectedBlock.type} &middot;{" "}
          {selectedBlock.editableFields.length} fields
        </p>
      </div>

      {/* Editable fields */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {/* Text fields */}
        {textFields.length > 0 && (
          <FieldGroup label="Text Content">
            {textFields.map((field) => (
              <TextField
                key={field.id}
                field={field}
                onChange={(val) => onFieldChange(field.id, val)}
              />
            ))}
          </FieldGroup>
        )}

        {/* Image fields */}
        {imageFields.length > 0 && (
          <FieldGroup label="Images">
            {imageFields.map((field) => (
              <ImageField
                key={field.id}
                field={field}
                onChange={(val) => onFieldChange(field.id, val)}
              />
            ))}
          </FieldGroup>
        )}

        {/* Link fields */}
        {linkFields.length > 0 && (
          <FieldGroup label="Links">
            {linkFields.map((field) => (
              <LinkField
                key={field.id}
                field={field}
                onChange={(val) => onFieldChange(field.id, val)}
              />
            ))}
          </FieldGroup>
        )}

        {selectedBlock.editableFields.length === 0 && (
          <p className="text-sm text-gray-600 text-center py-4">
            No editable fields detected in this block
          </p>
        )}
      </div>
    </aside>
  );
}

function FieldGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
        {label}
      </h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function TextField({
  field,
  onChange,
}: {
  field: EditableField;
  onChange: (value: string) => void;
}) {
  const tagLabel =
    field.tagName.startsWith("h") ? field.tagName.toUpperCase() : field.tagName;

  return (
    <div>
      <label className="text-xs text-gray-500 mb-1 flex items-center gap-1.5">
        <span className="bg-gray-800 px-1.5 py-0.5 rounded text-[10px] font-mono">
          {tagLabel}
        </span>
      </label>
      <textarea
        value={field.content}
        onChange={(e) => onChange(e.target.value)}
        rows={Math.min(Math.ceil(field.content.length / 40), 4)}
        className="w-full px-2.5 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-white resize-none focus:outline-none focus:border-brand-500 transition-colors"
      />
    </div>
  );
}

function ImageField({
  field,
  onChange,
}: {
  field: EditableField;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="text-xs text-gray-500 mb-1 block">Image</label>
      <div className="bg-gray-800 border border-gray-700 rounded overflow-hidden">
        <img
          src={field.content}
          alt=""
          className="w-full h-24 object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
        <div className="p-2">
          <input
            type="text"
            value={field.content}
            onChange={(e) => onChange(e.target.value)}
            className="w-full text-xs bg-transparent text-gray-400 focus:text-white focus:outline-none truncate"
          />
        </div>
      </div>
    </div>
  );
}

function LinkField({
  field,
  onChange,
}: {
  field: EditableField;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="text-xs text-gray-500 mb-1 block">Link URL</label>
      <input
        type="text"
        value={field.content}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-2.5 py-2 bg-gray-800 border border-gray-700 rounded text-sm text-blue-400 focus:outline-none focus:border-brand-500 transition-colors"
      />
    </div>
  );
}
