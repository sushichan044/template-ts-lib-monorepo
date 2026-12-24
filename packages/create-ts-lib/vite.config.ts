import { defineConfig } from "vite-plus";

import { pack } from "../vite-config/src/index.ts";

export default defineConfig({
  pack: [{ ...pack, dts: false, entry: { index: "bin/index.ts" } }],
});
