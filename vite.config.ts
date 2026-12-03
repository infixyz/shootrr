import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: {
    rollupOptions: { input: ["index.html", "shootr.html", "racrr.html"] },
  },
});
