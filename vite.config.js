import { defineConfig } from "vite";

// GitHub Pages serves the tool at pixie-paw.github.io/noc-experiment-tool/,
// so every path in the build has to start with that folder name.
export default defineConfig({
  base: "/noc-experiment-tool/",
  server: { open: true }
});
