// Перевірка синтаксису всіх JS-файлів сайту (запускається локально і в GitHub Actions).
// package.json має "type": "module", тому `node --check` розбирає файли як ES-модулі
// (з import/export) і не виконує їх — лише шукає синтаксичні помилки.
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function listJs(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listJs(path);
    return path.endsWith(".js") ? [path] : [];
  });
}

let failed = 0;
for (const file of listJs("assets/js")) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status === 0) {
    console.log(`OK   ${file}`);
  } else {
    failed++;
    console.error(`FAIL ${file}\n${result.stderr}`);
  }
}
process.exit(failed ? 1 : 0);
