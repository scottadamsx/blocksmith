import type { CheerioAPI, Cheerio } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type { DetectedBlock, BlockType, EditableField } from "../types/index.js";
import { v4Hex } from "../utils/id.js";

// Tags that are never blocks
const SKIP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "meta",
  "link",
  "br",
  "hr",
  "iframe",
  "svg",
  "path",
  "head",
  "html",
]);

// Semantic landmark tags that are strong block signal
const LANDMARK_TAGS = new Set([
  "header",
  "nav",
  "main",
  "section",
  "article",
  "aside",
  "footer",
]);

// Container tags that may be blocks
const CONTAINER_TAGS = new Set(["div", "form", "ul", "ol", "figure", "table"]);

/**
 * Heuristic block detection engine (Phase 1 — structural pass).
 *
 * Walks the DOM tree and identifies meaningful content blocks.
 * Stamps data-blocksmith-id and data-blocksmith-field-id directly
 * into the cheerio DOM so the frontend can find them without CSS selectors.
 */
export function detectBlocks($: CheerioAPI): DetectedBlock[] {
  const blocks: DetectedBlock[] = [];
  let order = 0;

  const body = $("body");
  if (body.length === 0) return blocks;

  // First pass: find top-level block candidates
  const candidates = findBlockCandidates($, body, 0);

  for (const candidate of candidates) {
    const block = buildBlock($, candidate.el, candidate.depth, order++);
    if (block) {
      blocks.push(block);
    }
  }

  // If no blocks found, treat body's direct children as blocks
  if (blocks.length === 0) {
    body.children().each((_, child) => {
      if (isElement($, child) && !SKIP_TAGS.has(getTagName($, child))) {
        const block = buildBlock($, $(child), 0, order++);
        if (block) {
          blocks.push(block);
        }
      }
    });
  }

  return blocks;
}

interface BlockCandidate {
  el: Cheerio<AnyNode>;
  depth: number;
}

function findBlockCandidates(
  $: CheerioAPI,
  root: Cheerio<AnyNode>,
  depth: number,
  maxDepth: number = 4
): BlockCandidate[] {
  const candidates: BlockCandidate[] = [];

  root.children().each((_, child) => {
    if (!isElement($, child)) return;

    const el = $(child);
    const tag = getTagName($, child);

    if (SKIP_TAGS.has(tag)) return;

    // Semantic landmarks are always blocks
    if (LANDMARK_TAGS.has(tag)) {
      candidates.push({ el, depth });
      return;
    }

    // Check if this container looks like a block
    if (CONTAINER_TAGS.has(tag) || tag === "div") {
      const hasSubstantialContent = hasContent($, el);
      const hasMultipleChildren = el.children().length > 0;

      if (hasSubstantialContent) {
        // Check if children are repeated patterns (card grid)
        const repeatedPattern = detectRepeatedPattern($, el);
        if (repeatedPattern) {
          candidates.push({ el, depth });
          return;
        }

        // If this div has meaningful content, treat as block
        if (hasMultipleChildren || getTextLength($, el) > 50) {
          candidates.push({ el, depth });
          return;
        }
      }

      // Recurse into wrapper divs that are just structural
      if (depth < maxDepth) {
        const nested = findBlockCandidates($, el, depth + 1, maxDepth);
        if (nested.length > 0) {
          candidates.push(...nested);
        } else if (hasSubstantialContent) {
          candidates.push({ el, depth });
        }
      }
    }
  });

  return candidates;
}

function buildBlock(
  $: CheerioAPI,
  el: Cheerio<AnyNode>,
  depth: number,
  order: number
): DetectedBlock | null {
  const outerHtml = $.html(el);
  if (!outerHtml || outerHtml.trim().length < 10) return null;

  const blockId = v4Hex();
  const tag = el.prop("tagName")?.toLowerCase() || "div";
  const blockType = classifyBlock($, el, tag);
  const selector = buildSelector($, el);
  const duplicatable = detectRepeatedPattern($, el) !== null;

  // Stamp the block element in the DOM
  el.attr("data-blocksmith-id", blockId);

  // Find and stamp editable fields directly in the DOM
  const editableFields = findAndStampFields($, el);

  // Detect child blocks for card groups / repeated patterns
  const children: DetectedBlock[] = [];
  if (duplicatable) {
    let childOrder = 0;
    el.children().each((_, child) => {
      if (isElement($, child)) {
        const childBlock = buildBlock($, $(child), depth + 1, childOrder++);
        if (childBlock) {
          childBlock.duplicatable = true;
          children.push(childBlock);
        }
      }
    });
  }

  return {
    id: blockId,
    type: blockType,
    label: generateLabel(blockType, $, el, order),
    selector,
    html: $.html(el),
    children,
    editableFields,
    order,
    duplicatable,
  };
}

/**
 * Find editable elements within a block and stamp them with
 * data-blocksmith-field-id directly in the cheerio DOM.
 * Returns the field metadata array.
 */
function findAndStampFields(
  $: CheerioAPI,
  el: Cheerio<AnyNode>
): EditableField[] {
  const fields: EditableField[] = [];

  // Text elements — find leaf text nodes (elements that don't contain other text elements)
  const textTags = "h1, h2, h3, h4, h5, h6, p, span, a, li, td, th, label, blockquote, button";
  el.find(textTags).each((_, child) => {
    const textEl = $(child);
    // Skip if already stamped (nested match)
    if (textEl.attr("data-blocksmith-field-id")) return;
    // Skip if a parent within this block is already stamped
    if (textEl.parents("[data-blocksmith-field-id]").length > 0) return;

    const text = textEl.text().trim();
    if (text.length > 0 && text.length < 5000) {
      const fieldId = v4Hex();
      textEl.attr("data-blocksmith-field-id", fieldId);

      const tagName = (child as Element).tagName?.toLowerCase() || "span";
      fields.push({
        id: fieldId,
        type: tagName === "a" ? "link" : "text",
        selector: "", // Not used — we use data attributes now
        content: tagName === "a" ? (textEl.attr("href") || text) : text,
        tagName,
      });

      // For links, also add a text field for the link text
      if (tagName === "a" && textEl.attr("href")) {
        const textFieldId = v4Hex();
        // We can't double-stamp the same element, so store link text
        // as a separate field referencing the same element
        fields.push({
          id: textFieldId,
          type: "text",
          selector: fieldId, // Reference the parent field's element
          content: text,
          tagName: "a-text",
        });
      }
    }
  });

  // Images
  el.find("img").each((_, child) => {
    const imgEl = $(child);
    if (imgEl.attr("data-blocksmith-field-id")) return;

    const src = imgEl.attr("src") || "";
    if (src) {
      const fieldId = v4Hex();
      imgEl.attr("data-blocksmith-field-id", fieldId);
      fields.push({
        id: fieldId,
        type: "image",
        selector: "",
        content: src,
        tagName: "img",
      });
    }
  });

  return fields;
}

/**
 * Classify a block's semantic type based on tag, classes, content, and structure.
 */
function classifyBlock(
  $: CheerioAPI,
  el: Cheerio<AnyNode>,
  tag: string
): BlockType {
  const className = (el.attr("class") || "").toLowerCase();
  const id = (el.attr("id") || "").toLowerCase();
  const role = (el.attr("role") || "").toLowerCase();

  // Tag-based classification
  if (tag === "nav" || role === "navigation") return "navigation";
  if (tag === "header" || role === "banner") return "header";
  if (tag === "footer" || role === "contentinfo") return "footer";
  if (tag === "form") return "form";
  if (tag === "article") return "content";

  // Class/ID-based classification
  const combined = `${className} ${id}`;

  if (/nav|menu|navbar|navigation/.test(combined)) return "navigation";
  if (/hero|banner|jumbotron|splash/.test(combined)) return "hero";
  if (/header|masthead/.test(combined)) return "header";
  if (/footer|site-footer|colophon/.test(combined)) return "footer";
  if (/card|tile|feature/.test(combined)) return "card";
  if (/cards|grid|card-group|features/.test(combined)) return "card-group";
  if (/testimonial|review|quote/.test(combined)) return "testimonial";
  if (/pricing|plan|tier/.test(combined)) return "pricing";
  if (/faq|accordion|question/.test(combined)) return "faq";
  if (/gallery|portfolio|showcase/.test(combined)) return "gallery";
  if (/form|contact|signup|subscribe/.test(combined)) return "form";

  // Content-based classification
  if (el.find("h1").length > 0 && el.find("p").length > 0) {
    const hasButton = el.find("a, button").length > 0;
    if (hasButton && el.find("h1").length > 0) return "hero";
    return "content";
  }

  // Repeated children pattern — card group
  if (detectRepeatedPattern($, el)) return "card-group";

  if (tag === "section") return "section";

  return "generic";
}

/**
 * Detect repeated sibling patterns (e.g., 3 divs with same structure = card grid).
 */
function detectRepeatedPattern(
  $: CheerioAPI,
  el: Cheerio<AnyNode>
): string | null {
  const children = el.children().toArray().filter((c) => isElement($, c));
  if (children.length < 2) return null;

  const signatures = children.map((child) => getStructureSignature($, $(child)));

  const signatureCounts = new Map<string, number>();
  for (const sig of signatures) {
    signatureCounts.set(sig, (signatureCounts.get(sig) || 0) + 1);
  }

  for (const [sig, count] of signatureCounts) {
    if (count >= 2 && count >= children.length * 0.5) {
      return sig;
    }
  }

  return null;
}

function getStructureSignature(
  $: CheerioAPI,
  el: Cheerio<AnyNode>
): string {
  const tag = el.prop("tagName")?.toLowerCase() || "?";
  const childTags = el
    .children()
    .toArray()
    .filter((c) => isElement($, c))
    .map((c) => {
      const t = (c as Element).tagName?.toLowerCase();
      return SKIP_TAGS.has(t) ? null : t;
    })
    .filter(Boolean);
  return `${tag}>${childTags.join("+")}`;
}

function buildSelector($: CheerioAPI, el: Cheerio<AnyNode>): string {
  const tag = el.prop("tagName")?.toLowerCase() || "div";
  const id = el.attr("id");
  if (id) return `#${id}`;

  const className = el.attr("class");
  if (className) {
    const classes = className
      .trim()
      .split(/\s+/)
      .filter((c) => !c.startsWith("blocksmith"))
      .slice(0, 3)
      .map((c) => `.${c}`)
      .join("");
    if (classes) return `${tag}${classes}`;
  }

  const parent = el.parent();
  if (parent.length > 0) {
    const siblings = parent.children(tag);
    const index = siblings.index(el);
    if (index >= 0) {
      return `${tag}:nth-of-type(${index + 1})`;
    }
  }

  return tag;
}

function generateLabel(
  type: BlockType,
  $: CheerioAPI,
  el: Cheerio<AnyNode>,
  order: number
): string {
  const typeLabels: Record<BlockType, string> = {
    navigation: "Navigation",
    hero: "Hero Section",
    header: "Header",
    content: "Content",
    card: "Card",
    "card-group": "Card Group",
    testimonial: "Testimonials",
    pricing: "Pricing",
    faq: "FAQ",
    gallery: "Gallery",
    form: "Form",
    footer: "Footer",
    section: "Section",
    generic: "Block",
  };

  const baseLabel = typeLabels[type];
  const heading = el.find("h1, h2, h3").first().text().trim();
  if (heading && heading.length < 60) {
    return `${baseLabel}: ${heading}`;
  }

  return `${baseLabel} ${order + 1}`;
}

// Helpers
function isElement($: CheerioAPI, node: AnyNode): boolean {
  return node.type === "tag";
}

function getTagName($: CheerioAPI, node: AnyNode): string {
  return (node as Element).tagName?.toLowerCase() || "";
}

function hasContent($: CheerioAPI, el: Cheerio<AnyNode>): boolean {
  const text = el.text().trim();
  const images = el.find("img").length;
  return text.length > 10 || images > 0;
}

function getTextLength($: CheerioAPI, el: Cheerio<AnyNode>): number {
  return el.text().trim().length;
}
