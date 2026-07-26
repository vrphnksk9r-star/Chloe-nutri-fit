import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  // Relative paths so it works whether it's served from a domain root
  // (Vercel/Netlify) or a subpath like username.github.io/repo-name/
  // (GitHub Pages).
  base: "./",
  build: {
    // Inlines all JS/CSS into a single index.html — no separate asset
    // files, no folder structure to preserve when uploading from iPhone.
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
  },
});
