import Fastify from "fastify";
import cors from "@fastify/cors";
import { fetchRoutes } from "./routes/fetch.js";
import { closeBrowser } from "./services/fetcher.js";

const app = Fastify({
  logger: {
    transport: {
      target: "pino-pretty",
      options: { colorize: true },
    },
  },
});

// CORS for frontend dev server
await app.register(cors, {
  origin: ["http://localhost:5173", "http://localhost:3000"],
  methods: ["GET", "POST", "PUT", "DELETE"],
});

// Register routes
await app.register(fetchRoutes);

// Graceful shutdown
const shutdown = async () => {
  await closeBrowser();
  await app.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// Start server
const PORT = parseInt(process.env.PORT || "3001", 10);

try {
  await app.listen({ port: PORT, host: "0.0.0.0" });
  console.log(`\n🔨 Blocksmith API running at http://localhost:${PORT}\n`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
