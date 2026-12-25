// 仕様リポジトリの指定版から適合性データを取り込む。実行方法は docs/extended-mpsz.md を参照。
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { format } from "prettier";

const [, , repo, revision] = process.argv;
if (!repo || !revision) {
  throw new Error(
    "使い方: node tools/import-mpsz.mjs <仕様リポジトリ> <コミット>",
  );
}
const git = (...args) =>
  execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" });
const commit = git(
  "rev-parse",
  "--verify",
  "--end-of-options",
  revision + "^{commit}",
).trim();
const cases = ["valid", "invalid", "canonical"].map((name) => {
  const data = JSON.parse(
    git("show", commit + ":conformance/" + name + ".json"),
  );
  if (!Array.isArray(data) || !data.length)
    throw new Error(name + " のテストデータがありません");
  return "export const " + name + " = " + JSON.stringify(data) + ";";
});
const header = `// tools/import-mpsz.mjs で生成。JSON から TypeScript への形式変換のみ。
// Extended MPSZ © 2026 PaiForge, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
// https://github.com/PaiForge/extended-mpsz/tree/${commit}/conformance
`;
writeFileSync(
  "tests/acceptance/mpsz-cases.generated.ts",
  await format(header + cases.join("\n"), { parser: "typescript" }),
);
