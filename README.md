# Домашнее задание от 6Б СОШ №1

Сайт с домашкой для класса. Девиз: **не ГДЗ, а объяснение и ответ**. Список заданий со статусами **Готово / В работе / Задано**, поиск, фильтр по предметам, фото и файлы решений.

Чистая статика без сборки и зависимостей — работает на GitHub Pages, открывается даже офлайн.

## Что внутри

- `index.html`, `style.css`, `app.js` — сам сайт
- `data/homework.js` — список заданий
- `files/` — фото и файлы решений (по папке на задание)
- `tools/add_homework.py` — помощник: добавить / удалить задание, сменить статус
- `.nojekyll` — чтобы GitHub Pages не гонял сайт через Jekyll

## Как добавляется домашка

Проще всего — кинуть её в чат MargyCode: фото/файл + предмет и что за задание. Я добавлю запись на сайт и обновлю файлы.

Вручную из Alpine:

```sh
cd /storage/emulated/0/MargyCode/domashka-6b

python3 tools/add_homework.py add \
  --subject "Математика" \
  --title "№ 245–249, стр. 87" \
  --desc "Уравнения и задачи на проценты" \
  --status ready \
  --date 2026-12-23 \
  --solution "1) x = 5 ..." \
  --files ~/Download/photo1.jpg ~/Download/photo2.jpg
```

Статусы:

- `ready` — готово (решение есть)
- `progress` — в работе
- `assigned` — задано, решения ещё нет

Другие команды:

```sh
python3 tools/add_homework.py list
python3 tools/add_homework.py set-status --id ID --status ready
python3 tools/add_homework.py remove --id ID
```

Добавить задание без файлов, только с текстом решения:

```sh
python3 tools/add_homework.py add --subject "История" \
  --title "Параграф 12, вопросы 1–4" \
  --solution "1) ...\n2) ..." --status ready
```

Задание со списком ответов «слово — способ образования» (упр. 388):

```sh
python3 tools/add_homework.py add --subject "Русский язык" \
  --title "Упражнение 388" --status ready \
  --answer "Д_и_ван-кровать=сложение" \
  --answer "пластма_сс_а=сложение"
```

По умолчанию ответы показываются компактно, **через запятую** в строку: «слово — способ, слово — способ».
Если в задании сказано «в столбик», добавь `--layout column` (или `"layout": "column"` в `data/homework.js`).

Буква (или знак), обёрнутая в `_..._`, на сайте подчёркивается красным как орфограмма:
`Д_и_ван-кровать` → Д<u>и</u>ван-кровать.

Если у ответа есть поле `parts`, слово собирается из частей, а орфограмма подчёркивается внутри своей
морфемы. Типы частей: `root` (корень, дуга), `suffix` (суффикс, крыша), `prefix` (приставка, ¬),
`conn` (соединительная гласная, кружок), `ending` (окончание, рамка), `plain` (дефис и прочее, без значка).
По умолчанию (`--morphemes ortho`) школьный значок рисуется **только над той морфемой, в которой есть
орфограмма** — остальные части слова идут без разбора. Полный морфемный разбор включается флагом
`--morphemes full` (`"morphemes": "full"`), только если его просят в задании. Легенда показывает только
те значки, которые реально есть в ответе. Для большого списка удобнее `--answers-json answers.json`:

```json
[
  {
    "method": "сложение",
    "parts": [
      {"type": "root", "text": "Д_и_ван"},
      {"type": "plain", "text": "-"},
      {"type": "root", "text": "кровать"}
    ]
  },
  {
    "method": "сложение",
    "parts": [
      {"type": "root", "text": "пласт"},
      {"type": "root", "text": "ма_сс_"},
      {"type": "ending", "text": "а"}
    ]
  }
]
```

В `data/homework.js` это поля `answers`: `[{"word": "...", "method": "...", "parts": [...]}]`,
`layout`: `"inline"` (по умолчанию, через запятую) или `"column"` (в столбик), и
`morphemes`: `"ortho"` (по умолчанию, значок только над морфемой с орфограммой) или `"full"` (полный разбор).

Таблицы сравнения (например, характеристика рек) добавляются флагом `--tables-json`:

```sh
python3 tools/add_homework.py add --subject "География" \
  --title "Сравнительная характеристика рек" --status ready \
  --tables-json tables.json
```

Формат `tables.json` — список таблиц:

```json
[
  {
    "title": "Амазонка и Обь",
    "columns": ["Амазонка", "Обь"],
    "rows": [
      {"label": "Исток", "values": ["Река Апачета в Андах (Перу)", "Слияние рек Бия и Катунь на Алтае"]},
      {"label": "Устье", "values": ["Атлантический океан", "Карское море (Обская губа)"]}
    ]
  }
]
```

В `data/homework.js` это поле `tables`; в окне задания таблицы показываются с заголовками и адаптируются под экран телефона.

## Локальный предпросмотр

```sh
cd /storage/emulated/0/MargyCode/domashka-6b
python3 -m http.server 8000
```

и открыть `http://localhost:8000`. Либо просто открыть `index.html` в браузере. Важно: файлы должны лежать рядом — `data/homework.js`, `style.css`, `app.js`, `files/`.

## Как выложить на GitHub Pages (бесплатно)

Нужен аккаунт на github.com. Репозиторий — **Public**.

### Способ 1 — через браузер (удобно с телефона)

1. На github.com нажми **+ → New repository**.
2. Имя: `domashka-6b`. Visibility: **Public**. Нажми **Create repository**.
3. На странице пустого репозитория нажми ссылку **uploading an existing file**.
4. Перетащи туда всё содержимое папки `domashka-6b` (выдели всё внутри и перетащи: `index.html`, `style.css`, `app.js`, `data`, `files`, `tools`, `.nojekyll`). Нажми **Commit changes**.
5. Открой **Settings → Pages**.
   - **Source**: `Deploy from a branch`
   - **Branch**: `main`, папка `/ (root)`
   - **Save**
6. Через 1–2 минуты сайт откроется по адресу:

   `https://ТВОЙ_НИК.github.io/domashka-6b/`

### Способ 2 — через git (из Alpine)

Локальный репозиторий и первый коммит уже сделаны, ветка называется `main`.

```sh
cd /storage/emulated/0/MargyCode/domashka-6b
git remote add origin https://github.com/ТВОЙ_НИК/domashka-6b.git
git push -u origin main
```

GitHub попросит логин и пароль. Вместо пароля вставь **Personal Access Token**:
GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token. Дай доступ только к репозиторию `domashka-6b`, право **Contents: Read and write**.

Потом включи Pages так же, как в способе 1 (Settings → Pages → Deploy from a branch → main / root).

Обновления после этого:

```sh
git add -A && git commit -m "Добавил домашку" && git push
```

### Обновление через браузер

В репозитории: **Add file → Upload files** → перетащи изменившиеся файлы (`data/homework.js`, папку `files` целиком, если добавились фото) → **Commit changes**. Через минуту сайт обновится.

## Адрес сайта

Сайт использует только относительные ссылки, поэтому работает и в подпапке (`https://ник.github.io/domashka-6b/`), и на отдельном домене.
