import { execFileSync } from "node:child_process";

/**
 * Артефакты контракта лежат в репозитории. Проверка перегенерирует их
 * (`npm run api:generate`) и сравнивает с закоммиченными версиями: любая
 * ручная правка или устаревшая генерация должны ломать сборку.
 */
const paths = ["api/openapi", "client/src/api/generated"];

let failed = false;

try {
  execFileSync("git", ["diff", "--exit-code", "--", ...paths], {
    stdio: "inherit",
  });
} catch {
  console.error(
    "\nСгенерированные артефакты отличаются от зафиксированных в git. " +
      "Не редактируйте их вручную: измените api/main.tsp, выполните " +
      "`npm run api:generate` и добавьте изменения через `git add`.",
  );
  failed = true;
}

const untracked = execFileSync(
  "git",
  ["ls-files", "--others", "--exclude-standard", "--", ...paths],
  { encoding: "utf8" },
).trim();

if (untracked) {
  console.error(
    `\nСгенерированные артефакты не добавлены в git:\n${untracked}\n` +
      "Выполните `git add` после `npm run api:generate`.",
  );
  failed = true;
}

process.exit(failed ? 1 : 0);
