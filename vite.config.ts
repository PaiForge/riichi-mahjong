import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    dts({
      include: ["src/**/*"],
      rollupTypes: true,
    }),
  ],
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "RiichiMahjong",
      formats: ["es"],
      fileName: "index",
    },
    rollupOptions: {
      // dependencies は利用側の node_modules から解決させる。同梱すると、型定義
      // （neverthrow から Result を import する）と実体のクラスが別物になる
      external: ["neverthrow"],
      output: {
        preserveModules: false,
      },
    },
    sourcemap: true,
    minify: false,
  },
});
