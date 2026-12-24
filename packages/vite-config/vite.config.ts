import { defineConfig } from "vite-plus";

import { pack } from "./src/index.ts";

export default defineConfig({
  pack: [{ ...pack, entry: ["src/index.ts"] }],
});
