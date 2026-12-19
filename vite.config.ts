import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // Las rutas `/api/*` las sirve el Worker (`pnpm wrangler dev`); ver el README.
    proxy: { "/api": "http://localhost:8787" },
    forwardConsole: {
      unhandledErrors: true,
      logLevels: ["debug", "log", "info", "warn", "error"],
    },
  },
  plugins: [
    tailwindcss(),
    sveltekit({
      adapter: adapter(),
      paths: { origin: "https://odonto-plan.carlosecp.com" },
    }),
  ],
});
