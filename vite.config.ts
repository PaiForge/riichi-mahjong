import { defineConfig } from "vite";
import { dts } from "rolldown-plugin-dts";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // 型エラーがあるときに型が any に落ちた .d.ts を配らないよう、ビルドを失敗させる
  plugins: [dts({ typecheck: true })],
  oxc: {
    // 生成した .d.ts を Vite に変換させない（型だけの export が消えてバンドルに失敗する）。
    // 既定の除外を置き換えるので、既定の .js も並べる
    exclude: [/\.js$/, /\.d\.[cm]?ts$/],
  },
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "RiichiMahjong",
      formats: ["es"],
      // 型定義の entryName は "index.d" で渡り、プラグインが拡張子を .ts に替える
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rolldownOptions: {
      // dependencies は利用側の node_modules から解決させる。同梱すると、型定義
      // （neverthrow から Result を import する）と実体のクラスが別物になる
      external: ["neverthrow"],
      output: {
        preserveModules: false,
        // TSDoc は型定義にだけ残す（実行コードに残すと index.js が約 1.7 倍になる）
        comments: { jsdoc: false },
      },
    },
    sourcemap: true,
    minify: false,
  },
});
