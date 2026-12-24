import { pack } from "@sushichan044/vite-config";
import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: [{ ...pack, entry: ["src/index.ts"] }],
});
