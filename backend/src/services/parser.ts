import * as cheerio from "cheerio";

export interface ParsedDOM {
  $: cheerio.CheerioAPI;
  resolvedHtml: string;
}

/**
 * Parses HTML and rewrites asset URLs to be absolute,
 * so the page renders correctly inside the editor preview.
 */
export function parseAndResolveAssets(
  html: string,
  baseUrl: string
): ParsedDOM {
  const $ = cheerio.load(html);

  // Resolve relative URLs to absolute for images
  $("img").each((_, el) => {
    const src = $(el).attr("src");
    if (src) {
      $(el).attr("src", resolveUrl(src, baseUrl));
    }
    const srcset = $(el).attr("srcset");
    if (srcset) {
      $(el).attr("srcset", resolveSrcset(srcset, baseUrl));
    }
  });

  // Resolve stylesheets
  $('link[rel="stylesheet"]').each((_, el) => {
    const href = $(el).attr("href");
    if (href) {
      $(el).attr("href", resolveUrl(href, baseUrl));
    }
  });

  // Resolve script sources
  $("script[src]").each((_, el) => {
    const src = $(el).attr("src");
    if (src) {
      $(el).attr("src", resolveUrl(src, baseUrl));
    }
  });

  // Resolve link hrefs (favicon, etc.)
  $("link[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (href) {
      $(el).attr("href", resolveUrl(href, baseUrl));
    }
  });

  // Resolve background images in inline styles
  $("[style]").each((_, el) => {
    const style = $(el).attr("style");
    if (style && style.includes("url(")) {
      $(el).attr(
        "style",
        style.replace(/url\((['"]?)([^)'"]+)\1\)/g, (match, quote, url) => {
          return `url(${quote}${resolveUrl(url, baseUrl)}${quote})`;
        })
      );
    }
  });

  // Resolve source elements (picture, video, audio)
  $("source").each((_, el) => {
    const src = $(el).attr("src");
    if (src) {
      $(el).attr("src", resolveUrl(src, baseUrl));
    }
    const srcset = $(el).attr("srcset");
    if (srcset) {
      $(el).attr("srcset", resolveSrcset(srcset, baseUrl));
    }
  });

  // Resolve video/audio sources
  $("video[src], audio[src]").each((_, el) => {
    const src = $(el).attr("src");
    if (src) {
      $(el).attr("src", resolveUrl(src, baseUrl));
    }
  });

  // Add base tag if not present
  if ($("base").length === 0) {
    $("head").prepend(`<base href="${baseUrl}/">`);
  }

  return {
    $,
    resolvedHtml: $.html(),
  };
}

function resolveUrl(url: string, baseUrl: string): string {
  if (!url) return url;
  // Already absolute
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  // Protocol-relative
  if (url.startsWith("//")) return `https:${url}`;
  // Data URLs and blob URLs
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  // Absolute path
  if (url.startsWith("/")) return `${baseUrl}${url}`;
  // Relative path
  return `${baseUrl}/${url}`;
}

function resolveSrcset(srcset: string, baseUrl: string): string {
  return srcset
    .split(",")
    .map((entry) => {
      const parts = entry.trim().split(/\s+/);
      if (parts.length >= 1) {
        parts[0] = resolveUrl(parts[0], baseUrl);
      }
      return parts.join(" ");
    })
    .join(", ");
}
