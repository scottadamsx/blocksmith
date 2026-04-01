import type { FastifyInstance } from "fastify";
import { fetchPage } from "../services/fetcher.js";
import { parseAndResolveAssets } from "../services/parser.js";
import { detectBlocks } from "../services/blockDetector.js";
import type { FetchRequest, FetchResult } from "../types/index.js";

export async function fetchRoutes(app: FastifyInstance) {
  app.post<{ Body: FetchRequest }>(
    "/api/fetch",
    {
      schema: {
        body: {
          type: "object",
          required: ["url"],
          properties: {
            url: { type: "string" },
          },
        },
      },
    },
    async (request, reply) => {
      const { url } = request.body;

      // Validate URL
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          return reply
            .status(400)
            .send({ error: "URL must use http or https protocol" });
        }
      } catch {
        return reply.status(400).send({ error: "Invalid URL provided" });
      }

      try {
        request.log.info({ url }, "Fetching page");

        // Step 1: Fetch the fully rendered page via Playwright
        const fetched = await fetchPage(url);

        // Step 2: Parse and resolve all asset URLs
        const { $ } = parseAndResolveAssets(
          fetched.html,
          fetched.baseUrl
        );

        // Step 3: Detect content blocks via heuristic analysis
        // This stamps data-blocksmith-id and data-blocksmith-field-id
        // directly into the cheerio DOM
        const blocks = detectBlocks($);

        // Get HTML *after* stamping so it includes the data attributes
        const stampedHtml = $.html();

        request.log.info(
          { url, blockCount: blocks.length },
          "Page analyzed successfully"
        );

        const result: FetchResult = {
          url,
          html: stampedHtml,
          title: fetched.title,
          blocks,
          fetchedAt: new Date().toISOString(),
        };

        return reply.send(result);
      } catch (err) {
        request.log.error({ url, err }, "Failed to fetch page");
        return reply.status(500).send({
          error: "Failed to fetch and analyze the page",
          details: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }
  );

  // Health check
  app.get("/api/health", async () => {
    return { status: "ok", timestamp: new Date().toISOString() };
  });
}
