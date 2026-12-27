import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [
      react(),
      {
        name: "relay-api",
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (!req.url.startsWith("/api/")) return next();
            const { default: handler } = await import("./api/relay.js");
            await handler(req, res);
          });
        },
      },
    ],
    server: {
      fs: {
        deny: [
          ".env",
          ".env.*",
          "**/.private/**",
          "**/.git/**",
          "**/.vercel/**",
        ],
      },
    },
  };
});
