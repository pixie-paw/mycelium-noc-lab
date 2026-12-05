import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

// GitHub Pages serves the tool at pixie-paw.github.io/noc-experiment-tool/,
// so every path in the build has to start with that folder name.
export default defineConfig({
  base: "/noc-experiment-tool/",
  plugins: [solid()],   // turns the JSX in src/ui/ into Solid code
  server: { open: true }
});
