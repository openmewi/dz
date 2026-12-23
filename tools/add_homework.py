#!/usr/bin/env python3
"""Помощник для сайта «Домашнее задание от 6Б СОШ №1».

Примеры:
  python3 tools/add_homework.py add --subject "Математика" \
      --title "№ 245–249, стр. 87" --desc "Уравнения и задачи на проценты" \
      --status ready --date 2026-12-23 --solution "1) x = 5 ..." \
      --files ~/Download/photo1.jpg ~/Download/photo2.jpg
  python3 tools/add_homework.py list
  python3 tools/add_homework.py set-status --id ID --status ready
  python3 tools/add_homework.py remove --id ID
"""
import argparse
import json
import os
import re
import shutil
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "data" / "homework.js"
FILES_DIR = ROOT / "files"
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg"}
STATUSES = ("ready", "progress", "assigned")
MORPHEME_TYPES = {"prefix", "root", "suffix", "conn", "ending", "plain"}
LAYOUTS = ("inline", "column")
MORPHEME_MODES = ("ortho", "full")
HEADER = (
    "// Данные сайта «Домашнее задание от 6Б СОШ №1».\n"
    "// Обновляется через tools/add_homework.py или вручную.\n"
)
PREFIX = "window.HOMEWORK_DATA = "

TRANSLIT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "kh", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "shch",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
}


def load_data():
    if not DATA_FILE.is_file():
        sys.exit(f"Не найден файл данных: {DATA_FILE}")
    text = DATA_FILE.read_text(encoding="utf-8")
    start = text.index("{")
    end = text.rindex("}") + 1
    try:
        data = json.loads(text[start:end])
    except json.JSONDecodeError as exc:
        sys.exit(f"Ошибка в {DATA_FILE.name}: {exc}")
    data.setdefault("items", [])
    return data


def save_data(data):
    DATA_FILE.write_text(
        HEADER + PREFIX + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )


def translit(text):
    out = []
    for ch in str(text).lower():
        if ch in TRANSLIT:
            out.append(TRANSLIT[ch])
        elif ch.isascii() and ch.isalnum():
            out.append(ch)
        else:
            out.append("-")
    return re.sub(r"-+", "-", "".join(out)).strip("-")


def safe_filename(name):
    p = Path(name)
    stem = translit(p.stem)[:40] or "file"
    ext = re.sub(r"[^a-zA-Z0-9.]", "", p.suffix.lower())
    if ext and not ext.startswith("."):
        ext = "." + ext
    return stem + (ext or ".bin")


def make_id(data, subject, title, day):
    slug = translit(f"{subject}-{title}")[:36].strip("-")
    base = f"{day}-{slug}" if slug else f"{day}-hw"
    existing = {it.get("id") for it in data["items"]}
    cand = base
    n = 2
    while cand in existing:
        cand = f"{base}-{n}"
        n += 1
    return cand


def sort_items(data):
    # Сначала новые по дате; внутри одной даты порядок не меняем.
    data["items"].sort(key=lambda it: it.get("date") or "", reverse=True)


def find_item(data, item_id):
    for it in data["items"]:
        if it.get("id") == item_id:
            return it
    return None


def make_answer(word, method, parts, source):
    """Собирает один ответ; _буква_ в тексте станет подчёркнутой орфограммой.

    parts (необязательно) — список морфем: {"type": root|suffix|prefix|conn|ending|plain, "text": "..."}.
    Если parts заданы, слово собирается из них.
    """
    word, method = str(word).strip(), str(method).strip()
    clean_parts = []
    if parts is not None:
        if not isinstance(parts, list) or not parts:
            sys.exit(f"parts должен быть непустым списком: {source}")
        for p in parts:
            if not isinstance(p, dict):
                sys.exit(f"Каждая часть — объект {{type, text}}: {source}")
            ptype = str(p.get("type", "plain"))
            text = str(p.get("text", ""))
            if ptype not in MORPHEME_TYPES:
                sys.exit(f"Неизвестный тип морфемы {ptype!r} (можно: {', '.join(sorted(MORPHEME_TYPES))}): {source}")
            if not text:
                sys.exit(f"Пустой текст морфемы: {source}")
            clean_parts.append({"type": ptype, "text": text})
        if not word:
            word = "".join(p["text"] for p in clean_parts)
    if not word or not method:
        sys.exit(f"Пустое слово или способ образования: {source}")
    answer = {"word": word, "method": method}
    if clean_parts:
        answer["parts"] = clean_parts
    return answer


def collect_answers(args):
    """Собирает ответы из --answer (слово=способ) и --answers-json."""
    answers = []

    for raw in (args.answer or []):
        if "=" not in raw:
            sys.exit('Формат --answer: "слово=способ", например "Д_и_ван-кровать=сложение"')
        word, method = raw.split("=", 1)
        answers.append(make_answer(word, method, None, raw))

    if args.answers_json:
        path = Path(args.answers_json).expanduser()
        if not path.is_file():
            sys.exit(f"Файл не найден: {path}")
        try:
            loaded = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            sys.exit(f"Ошибка JSON в {path.name}: {exc}")
        if not isinstance(loaded, list):
            sys.exit('В JSON должен быть список: [{"word": "...", "method": "..."}]')
        for entry in loaded:
            if isinstance(entry, str) and "=" in entry:
                word, method = entry.split("=", 1)
                answers.append(make_answer(word, method, None, entry))
            elif isinstance(entry, dict):
                answers.append(make_answer(
                    entry.get("word", ""), entry.get("method", ""), entry.get("parts"), entry
                ))
            else:
                sys.exit('Каждый элемент JSON — объект {"word", "method"} или строка "слово=способ": ' + str(entry))
    return answers


def collect_tables(args):
    """Собирает таблицы сравнения из --tables-json."""
    if not args.tables_json:
        return []
    path = Path(args.tables_json).expanduser()
    if not path.is_file():
        sys.exit(f"Файл не найден: {path}")
    try:
        loaded = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        sys.exit(f"Ошибка JSON в {path.name}: {exc}")
    if not isinstance(loaded, list):
        sys.exit("В JSON должен быть список таблиц: "
                 '[{"title": "...", "columns": ["...", "..."], '
                 '"rows": [{"label": "...", "values": ["...", "..."]}]}]')
    tables = []
    for t in loaded:
        if not isinstance(t, dict):
            sys.exit("Каждая таблица — объект {title, columns, rows}: " + str(t))
        columns = [str(c).strip() for c in (t.get("columns") or []) if str(c).strip()]
        rows = []
        for r in (t.get("rows") or []):
            if not isinstance(r, dict):
                sys.exit("Строка таблицы — объект {label, values}: " + str(r))
            label = str(r.get("label", "")).strip()
            values = [str(v).strip() for v in (r.get("values") or [])]
            if not label or not values:
                sys.exit("У строки таблицы нужны label и values")
            if len(values) != len(columns):
                sys.exit(f"В строке «{label}» {len(values)} значений, а столбцов {len(columns)}")
            rows.append({"label": label, "values": values})
        if not columns or not rows:
            sys.exit("В таблице нужны columns и rows")
        tables.append({"title": str(t.get("title", "")).strip(), "columns": columns, "rows": rows})
    return tables


def cmd_add(args):
    data = load_data()
    day = args.date or date.today().isoformat()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", day):
        sys.exit("Дата должна быть в формате ГГГГ-ММ-ДД, например 2026-12-23")
    if args.status not in STATUSES:
        sys.exit("Статус должен быть один из: " + ", ".join(STATUSES))
    if args.link and not re.match(r"^https?://", args.link.strip()):
        sys.exit("Ссылка должна начинаться с http:// или https://")
    if not args.subject.strip() or not args.title.strip():
        sys.exit("Нужны --subject и --title")

    hid = args.id or make_id(data, args.subject, args.title, day)
    if find_item(data, hid):
        sys.exit(f"Задание с id={hid} уже есть")

    files = []
    if args.files:
        dest_dir = FILES_DIR / hid
        dest_dir.mkdir(parents=True, exist_ok=True)
        used = set()
        for src_str in args.files:
            src = Path(src_str).expanduser()
            if not src.is_file():
                sys.exit(f"Файл не найден: {src}")
            fname = safe_filename(src.name)
            stem, ext = os.path.splitext(fname)
            n = 2
            while fname in used:
                fname = f"{stem}-{n}{ext}"
                n += 1
            used.add(fname)
            shutil.copy2(src, dest_dir / fname)
            ftype = "image" if ext.lower() in IMAGE_EXTS else "file"
            files.append({
                "name": src.name,
                "url": f"files/{hid}/{fname}",
                "type": ftype,
            })

    answers = collect_answers(args)
    tables = collect_tables(args)

    item = {
        "id": hid,
        "subject": args.subject.strip(),
        "title": args.title.strip(),
        "description": (args.desc or "").strip(),
        "status": args.status,
        "date": day,
        "files": files,
    }
    if args.solution and args.solution.strip():
        item["solution"] = args.solution.strip()
    if args.link and args.link.strip():
        item["link"] = args.link.strip()
    if answers:
        item["answers"] = answers
        item["layout"] = args.layout
        item["morphemes"] = args.morphemes
    if tables:
        item["tables"] = tables

    data["items"].append(item)
    sort_items(data)
    data["updated"] = date.today().isoformat()
    save_data(data)

    print(f"Добавлено: {hid}")
    print(f"  {args.subject}: {args.title} [{args.status}]")
    if files:
        print(f"  Файлов: {len(files)} -> files/{hid}/")
    if answers:
        print(f"  Ответов в списке: {len(answers)}")
    print("Не забудь закоммитить и запушить изменения (git add -A && git commit && git push).")


def cmd_list(args):
    data = load_data()
    if not data["items"]:
        print("Заданий пока нет.")
        return
    for it in data["items"]:
        n = len(it.get("files") or [])
        print(f"{it.get('id', '?'):45}  {it.get('status', '?'):8}  "
              f"{it.get('date', '')}  {it.get('subject', '')}: {it.get('title', '')}  "
              f"[файлов: {n}]")


def cmd_set_status(args):
    if args.status not in STATUSES:
        sys.exit("Статус должен быть один из: " + ", ".join(STATUSES))
    data = load_data()
    item = find_item(data, args.id)
    if not item:
        sys.exit(f"Нет задания с id={args.id}")
    item["status"] = args.status
    data["updated"] = date.today().isoformat()
    save_data(data)
    print(f"Статус {args.id} -> {args.status}")


def cmd_remove(args):
    data = load_data()
    item = find_item(data, args.id)
    if not item:
        sys.exit(f"Нет задания с id={args.id}")
    data["items"].remove(item)
    folder = FILES_DIR / args.id
    if folder.is_dir():
        shutil.rmtree(folder)
    data["updated"] = date.today().isoformat()
    save_data(data)
    print(f"Удалено: {args.id}")


def build_parser():
    parser = argparse.ArgumentParser(description="Домашка 6Б — управление заданиями на сайте")
    sub = parser.add_subparsers(dest="command")

    p_add = sub.add_parser("add", help="добавить задание")
    p_add.add_argument("--subject", required=True, help="предмет, например «Математика»")
    p_add.add_argument("--title", required=True, help="кратко, что задано")
    p_add.add_argument("--desc", default="", help="описание задания")
    p_add.add_argument("--status", default="ready", choices=STATUSES, help="статус (по умолчанию ready)")
    p_add.add_argument("--date", default="", help="дата в формате ГГГГ-ММ-ДД (по умолчанию сегодня)")
    p_add.add_argument("--solution", default="", help="текст решения")
    p_add.add_argument("--link", default="", help="ссылка на решение во внешнем месте")
    p_add.add_argument("--files", nargs="*", default=[], help="фото/файлы решения")
    p_add.add_argument("--answer", action="append", default=[],
                       help='ответ "слово=способ" (можно повторять); орфограмму выделяй подчёркиваниями: Д_и_ван-кровать=сложение')
    p_add.add_argument("--answers-json", default="",
                       help='JSON-файл со списком ответов: [{"word": "...", "method": "...", "parts": [{"type": "root", "text": "..."}]}]')
    p_add.add_argument("--tables-json", default="",
                       help='JSON-файл с таблицами сравнения: [{"title": "...", "columns": ["...", "..."], '
                            '"rows": [{"label": "...", "values": ["...", "..."]}]}]')
    p_add.add_argument("--layout", default="inline", choices=LAYOUTS,
                       help="как показывать ответы: inline — через запятую (по умолчанию), column — в столбик")
    p_add.add_argument("--morphemes", default="ortho", choices=MORPHEME_MODES,
                       help="ortho — значок только над морфемой с орфограммой (по умолчанию), full — полный морфемный разбор")
    p_add.add_argument("--id", default="", help="свой id задания (необязательно)")
    p_add.set_defaults(func=cmd_add)

    p_list = sub.add_parser("list", help="показать все задания")
    p_list.set_defaults(func=cmd_list)

    p_st = sub.add_parser("set-status", help="сменить статус задания")
    p_st.add_argument("--id", required=True)
    p_st.add_argument("--status", required=True, choices=STATUSES)
    p_st.set_defaults(func=cmd_set_status)

    p_rm = sub.add_parser("remove", help="удалить задание вместе с файлами")
    p_rm.add_argument("--id", required=True)
    p_rm.set_defaults(func=cmd_remove)

    return parser


def main():
    parser = build_parser()
    args = parser.parse_args()
    if not getattr(args, "command", None):
        parser.print_help()
        return
    args.func(args)


if __name__ == "__main__":
    main()
