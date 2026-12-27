import { serve } from "@hono/node-server";
import { createServer } from "vite";
import { demo, config } from "./demo";
const { api } = await demo(".local");
serve({
  hostname: "127.0.0.1",
  port: 8788,
  fetch: (r) => api.fetch(r, config),
});
const vite = await createServer({
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    fs: { deny: [".local/**", "**/.env*", "**/.dev.vars*", "**/.git/**"] },
    proxy: { "/api": "http://127.0.0.1:8788" },
  },
});
await vite.listen();
vite.printUrls();
