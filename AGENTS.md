# AGENTS.md

## Команды

Все инструменты и версии заданы в `mise.toml`. Перед работой: `mise install`.

| Команда | Что делает |
| --- | --- |
| `mise run install` | Устанавливает npm-зависимости (`npm ci`) и Chromium для Playwright |
| `mise run dev` | Поднимает API и Vite демонами mise |
| `mise daemons ls` / `logs <name>` / `stop` | Состояние, логи и остановка демонов |
| `mise run check` | Все проверки: линтер, артефакты контракта, типы, тесты, дымовой тест, E2E (без установки) |
| `mise run ci` | Устанавливает зависимости и запускает все проверки — как в CI |
| `mise run lint` | Biome: линт и форматирование без правок |
| `mise run format` | Biome: линт и форматирование с правками |
| `mise run typecheck` | `tsc --noEmit` |
| `mise run api` | TypeSpec: проверка контракта API |
| `mise run api:generate` | TypeSpec → OpenAPI → клиентский SDK одной командой |
| `mise run api:verify` | Перегенерировать артефакты контракта и упасть, если они расходятся с закоммиченными |
| `mise run test` | Vitest: API и клиент |
| `mise run test:client` | Только клиентские тесты (`tests/client`) |
| `mise run smoke` | Сборка, запуск сервера и сценарий записи: тип → слот → бронь → отмена, плюс `/health`, `/` и `/booking` |
| `mise run e2e` | Playwright: браузерный сценарий записи и конфликта против собранного сервера |
| `mise run e2e:install` | Поставить Chromium отдельно, с системными библиотеками (как в CI) |
| `mise run build` | Сборка клиента и сервера в `dist/` |
| `mise run hooks` | Устанавливает git-хуки hk |

Git-хуки: `pre-commit` запускает `npm run check` (то же, что
`mise run check`, вместе с браузерным E2E — Chromium ставит `mise run install`),
`commit-msg` проверяет Conventional Commits. Обойти при необходимости:
`HK_SKIP_STEPS=check git commit`.

## Устройство

Карта каталогов и технические решения — в README, разделы «Стек» и «Ключевые
технические решения». Здесь только то, чего в README нет:

- `mise.toml` — версии инструментов, переменные окружения, задачи и демоны.
- `hk.pkl` — git-хуки: `pre-commit` гоняет `npm run check`, `commit-msg`
  проверяет Conventional Commits.
- `opencode.json` — MCP-серверы проекта для OpenCode (`playwright`, `github`)
  и правило `external_directory`: файловым инструментам запрещено выходить за
  репозиторий, кроме `~/.agents/skills/*`. Секретов в файле нет: токен GitHub
  берётся из `GITHUB_TOKEN` через `{env:GITHUB_TOKEN}`. Токены в конфигурацию
  не коммитятся.
- `.github/workflows/opencode.yml` — агент в GitHub Actions: команды `/oc` и
  `/opencode` в issue/PR, установка закреплённого `@opencode/cli@2.5.1`,
  скиллы из `mattpocock/skills` в `~/.agents/skills` и проектные скиллы из
  `.agents/skills/`, лимит 3 попыток на PR по истории Actions. Подробности —
  в README, раздел «Агент в GitHub».
- `.github/workflows/opencode-review.yml` — независимое авторевью PR по
  критериям `REVIEW.md` с ограниченными правами и без изменения кода.
- `.github/pull_request_template.md` — шаблон PR с проверками, риском,
  способом отката и влиянием на данные.

## Браузерный E2E

`tests/e2e` — браузерный шов на Playwright с Chromium: сквозная запись гостя и
конфликт занятого слота. Тест поднимает собранный сервер
(`node dist/server/index.js`) на свободном порту с `DB_PATH=":memory:"` и
`reuseExistingServer: false`. По умолчанию порт выбирается случайно из
4000–4999, чтобы прогон не упирался в занятый порт; `E2E_PORT` переопределяет
выбор (`E2E_PORT=4500 mise run e2e`). Ответы API не подменяются: состояние для
конфликта готовится настоящим `POST /api/bookings`, а дни и слоты берутся из UI
и реального `GET /api/meeting-types/:id/slots` — тест не зависит от текущего
московского времени.

База у сервера временная и в памяти, но пустой она не остаётся: сервер при
старте засеивает демо-тип встречи в любую пустую базу, включая временную.
Поэтому тесты создают собственные типы и брони со случайными названиями и не
опираются на демо-данные и не трогают рабочую базу `data/calendar.db`. Нужен
свежий `dist/`: `mise run e2e` собирает его сам через `depends = ["build"]`.

Браузер не скачивается при `npm ci` (`ignore-scripts=true`), поэтому Chromium
ставит сама установка зависимостей: `mise run install` = `npm ci` +
`npx playwright install chromium`. На свежем клоне этого достаточно, чтобы
`pre-commit` (а он гоняет `npm run check` с E2E) не падал. Отдельная задача
`mise run e2e:install` ставит браузер с системными библиотеками — так делает CI
(`npx playwright install --with-deps chromium`) до `mise run ci`. E2E входит
в `npm run check` и `mise run check` после `build` и `smoke`. Артефакты прогона
(`test-results/`, `playwright-report/`, `blob-report/`) перечислены в
`.gitignore`.

## Контракт API и сгенерированный SDK

Единственный источник контракта — `api/main.tsp`. Из него одной командой
собираются OpenAPI и типизированный клиентский SDK:

```bash
mise run api:generate   # tsp compile api && openapi-ts
```

Генерируемые пути (коммитятся в репозиторий):

| Путь | Что это |
| --- | --- |
| `api/openapi/openapi.yaml` | OpenAPI 3.0, собранный TypeSpec |
| `client/src/api/generated/` | Клиентский SDK и типы: `sdk.gen.ts`, `types.gen.ts`, `client.gen.ts`, `core/` |

Правила:

- **Сгенерированные файлы не редактируются вручную.** Меняется
  `api/main.tsp`, затем запускается `mise run api:generate`, и артефакты
  коммитятся вместе с изменением контракта.
- `mise run check` (и `mise run ci` в GitHub Actions) вызывает
  `npm run api:verify`: он перегенерирует артефакты и падает при расхождении
  с закоммиченными (`git diff --exit-code` по генерируемым путям) или если
  они не добавлены в git. Ручная правка SDK или OpenAPI ломает сборку.
- Прикладной код клиента обращается к API только через SDK. Тонкий адаптер
  `client/src/lib/api.ts` сохраняет модель ошибок приложения (`ApiError`:
  статус, код, поля, сообщение) и текущие функции страниц; сырых `fetch` в
  прикладном коде нет.
- Генератор `@hey-api/openapi-ts` и `typescript` зафиксированы точными
  версиями в `package.json`. TypeScript здесь 6.0.3, а не 7.x: генератор
  использует JavaScript API компилятора, которого в нативном TypeScript 7 нет,
  поэтому откат TypeScript — осознанная цена генератора SDK.
- **Advisories генератора приняты как риск dev-цепочки.** `npm audit` находит
  уязвимости только в зависимостях `@hey-api/openapi-ts` (сейчас —
  `@hey-api/json-schema-ref-parser`, `@hey-api/shared`, `js-yaml`,
  `cross-spawn`). Все они установлены как `dev` и участвуют лишь в генерации
  артефактов на машине разработчика и в CI; в прод-сборку и Docker-образ они не
  попадают — в runtime-стадию копируется `node_modules` после
  `npm prune --omit=dev`. `npm audit` не входит в `mise run check`,
  и `npm audit fix --force` не применяется: он откатил бы генератор на другую
  версию. Правильное лечение — обновление `@hey-api/openapi-ts`, когда выйдет
  версия без advisories; версия меняется только через `package.json` и
  `package-lock.json`.
- **Серверные артефакты осознанно не генерируются.** Подходящего генератора
  под Express нет: TypeSpec-генератор сервера даёт другую модель и потребовал
  бы переписать сервер. Сервер (`server/`) пишется руками и проверяется
  API-тестами на supertest; это исключение разрешено требованием.

## Agent skills

### Issue tracker

Задачи живут в GitHub Issues этого репозитория, работаем через `gh`.
См. `docs/agents/issue-tracker.md`.

### Triage labels

Дефолтные пять ролей: `needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`. См. `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` и `docs/adr/` в корне.
См. `docs/agents/domain.md`.

### Testing

Клиентские тесты — `tests/client` (Testing Library + jsdom), API —
`tests/server` (supertest). Швы, подмена `fetch` и цикл red-green описаны в
`docs/agents/testing.md`.

## Правила

- Коммиты — Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`,
  `refactor:`. Заголовок в императиве, до 72 символов.
- Коммит ссылается на тикет: номер GitHub Issue в теле коммита —
  `Refs: #<n>` (или `Closes: #<n>`, если коммит закрывает задачу). Без тикета
  коммит не делается: сначала заводится Issue.
- Версии инструментов меняются только через `mise.toml`, зависимости — через
  `package-lock.json`. Не запускайте `npm install <pkg>` без фиксации версии.
- Не редактируйте `.github/workflows/hexlet-check.yml`.
