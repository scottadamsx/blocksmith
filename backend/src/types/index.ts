export interface EditableField {
  id: string;
  type: "text" | "image" | "link";
  selector: string;
  content: string;
  tagName: string;
}

export interface DetectedBlock {
  id: string;
  type: BlockType;
  label: string;
  selector: string;
  html: string;
  children: DetectedBlock[];
  editableFields: EditableField[];
  order: number;
  duplicatable: boolean;
}

export type BlockType =
  | "navigation"
  | "hero"
  | "header"
  | "content"
  | "card"
  | "card-group"
  | "testimonial"
  | "pricing"
  | "faq"
  | "gallery"
  | "form"
  | "footer"
  | "section"
  | "generic";

export interface FetchResult {
  url: string;
  html: string;
  title: string;
  blocks: DetectedBlock[];
  fetchedAt: string;
}

export interface FetchRequest {
  url: string;
}

export interface ProxiedAsset {
  originalUrl: string;
  proxyPath: string;
  contentType: string;
}
