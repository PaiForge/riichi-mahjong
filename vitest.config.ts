import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // プロセスを使い回し、ファイルごとに vm のコンテキストを作り直す。既定の forks は
    // ファイルごとにプロセスを起動するので 2 倍ほど遅い。
    //
    // `process` はファイル間で共有される。`process.env` を書き換えるテストを足すときは、
    // ファイルの終わりに元へ戻すこと。
    pool: "vmForks",
  },
});
