/* Домашнее задание от 6Б СОШ №1 — логика сайта */
(function () {
  'use strict';

  // ---------- Константы ----------

  var DATA = window.HOMEWORK_DATA || {};
  var STATUS = {
    ready: { label: 'Готово', icon: '✅' },
    progress: { label: 'В работе', icon: '⏳' },
    assigned: { label: 'Задано', icon: '📌' }
  };
  var STATUS_ORDER = { ready: 0, progress: 1, assigned: 2 };

  var SUBJECT_EMOJI = {
    'математика': '📐',
    'алгебра': '📐',
    'геометрия': '📐',
    'вероятность и статистика': '🎲',
    'русский язык': '✍️',
    'родной язык': '📜',
    'литература': '📖',
    'родная литература': '📚',
    'чтение': '📖',
    'история': '🏛️',
    'обществознание': '⚖️',
    'география': '🌍',
    'биология': '🌱',
    'окружающий мир': '🌿',
    'английский язык': '🇬🇧',
    'английский': '🇬🇧',
    'немецкий язык': '🇩🇪',
    'французский язык': '🇫🇷',
    'физика': '⚡',
    'химия': '🧪',
    'информатика': '💻',
    'технология': '🛠️',
    'труд': '🛠️',
    'музыка': '🎵',
    'изо': '🎨',
    'изобразительное искусство': '🎨',
    'физкультура': '🏃',
    'обж': '🚦'
  };

  var SUBJECT_COLORS = [
    ['#e0e7ff', '#4338ca'],
    ['#dcfce7', '#15803d'],
    ['#fef3c7', '#b45309'],
    ['#ffe4e6', '#be123c'],
    ['#cffafe', '#0e7490'],
    ['#f3e8ff', '#7e22ce'],
    ['#ffedd5', '#c2410c'],
    ['#dbeafe', '#1d4ed8'],
    ['#fce7f3', '#be185d'],
    ['#ccfbf1', '#0f766e']
  ];

  var MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var MONTHS_FULL = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  // Анонимный счётчик просмотров (Abacus — бесплатный API без регистрации).
  var VIEWS_API = 'https://abacus.jasoncameron.dev';
  var VIEWS_NS = 'openmewi-dz-domashka-6b';
  var VIEWS_CACHE_KEY = 'dz6b-views-v1';

  // ---------- Состояние ----------

  var items = [];
  var state = { status: 'all', subject: 'all', query: '' };
  var els = {};
  var currentItem = null;
  var lastFocus = null;
  var lbImages = [];
  var lbIndex = 0;
  var lbOpener = null;

  // ---------- Вспомогательные функции ----------

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function parseDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function formatShort(iso) {
    var d = parseDate(iso);
    if (!d) return '';
    return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()];
  }

  function formatFull(iso) {
    var d = parseDate(iso);
    if (!d) return '';
    return d.getDate() + ' ' + MONTHS_FULL[d.getMonth()] + ' ' + d.getFullYear() + ' г.';
  }

  function plural(n, one, few, many) {
    var n10 = n % 10;
    var n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }

  function formatViewsShort(n) {
    return typeof n === 'number' ? '👁 ' + n : '👁 —';
  }

  function formatViewsFull(n) {
    if (typeof n !== 'number') return '👁 —';
    return '👁 ' + n + ' ' + plural(n, 'просмотр', 'просмотра', 'просмотров');
  }

  function subjectEmoji(subject) {
    var key = String(subject || '').trim().toLowerCase();
    if (SUBJECT_EMOJI[key]) return SUBJECT_EMOJI[key];
    var keys = Object.keys(SUBJECT_EMOJI);
    for (var i = 0; i < keys.length; i++) {
      if (key.indexOf(keys[i]) !== -1) return SUBJECT_EMOJI[keys[i]];
    }
    return '📚';
  }

  function subjectColors(subject) {
    var s = String(subject || '').toLowerCase();
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    var pair = SUBJECT_COLORS[h % SUBJECT_COLORS.length];
    return { bg: pair[0], fg: pair[1] };
  }

  function safeUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.\-]*:/i.test(u)) return '';
    if (u.indexOf('//') === 0) return '';
    return u;
  }

  function fileExt(name) {
    var m = /\.([a-z0-9]+)(?:\?.*)?$/i.exec(String(name || ''));
    return m ? m[1].toUpperCase() : '';
  }

  function fileIcon(name) {
    var ext = fileExt(name);
    if (ext === 'PDF') return '📄';
    if (ext === 'DOC' || ext === 'DOCX' || ext === 'RTF' || ext === 'ODT') return '📝';
    if (ext === 'XLS' || ext === 'XLSX' || ext === 'CSV' || ext === 'ODS') return '📊';
    if (ext === 'PPT' || ext === 'PPTX' || ext === 'ODP') return '📽️';
    if (ext === 'ZIP' || ext === 'RAR' || ext === '7Z') return '🗜️';
    if (ext === 'MP3' || ext === 'WAV' || ext === 'OGG' || ext === 'M4A') return '🎧';
    if (ext === 'MP4' || ext === 'WEBM' || ext === 'MOV') return '🎬';
    if (ext === 'TXT') return '📃';
    return '📎';
  }

  function normalizeTables(raw) {
    var tables = Array.isArray(raw) ? raw : [];
    return tables.filter(Boolean).map(function (t) {
      var columns = Array.isArray(t.columns)
        ? t.columns.map(function (c) { return String(c || ''); }).filter(Boolean)
        : [];
      var rows = Array.isArray(t.rows) ? t.rows.filter(Boolean).map(function (r) {
        var values = Array.isArray(r.values) ? r.values.map(function (v) { return String(v || ''); }) : [];
        return { label: String(r.label || ''), values: values };
      }).filter(function (r) { return r.label && r.values.length; }) : [];
      return { title: String(t.title || ''), columns: columns, rows: rows };
    }).filter(function (t) { return t.columns.length > 0 && t.rows.length > 0; });
  }

  function normalizeItem(raw) {
    var files = Array.isArray(raw.files) ? raw.files : [];
    var answers = Array.isArray(raw.answers) ? raw.answers : [];
    return {
      id: String(raw.id || ''),
      subject: String(raw.subject || 'Без предмета'),
      title: String(raw.title || 'Домашнее задание'),
      description: String(raw.description || ''),
      status: STATUS[raw.status] ? raw.status : 'assigned',
      date: String(raw.date || ''),
      layout: raw.layout === 'column' ? 'column' : 'inline',
      morphemes: raw.morphemes === 'full' ? 'full' : 'ortho',
      solution: String(raw.solution || ''),
      link: String(raw.link || ''),
      views: null,
      tables: normalizeTables(raw.tables),
      answers: answers.filter(Boolean).map(function (a) {
        var parts = Array.isArray(a.parts) ? a.parts.filter(Boolean).map(function (p) {
          return { type: String(p.type || 'plain'), text: String(p.text || '') };
        }).filter(function (p) { return p.text; }) : [];
        var word = String(a.word || parts.map(function (p) { return p.text; }).join(''));
        return {
          word: word,
          method: String(a.method || ''),
          parts: parts
        };
      }).filter(function (a) { return a.word || a.method; }),
      files: files.filter(Boolean).map(function (f) {
        var url = String(f.url || '');
        var isImage = f.type === 'image' || /\.(jpe?g|png|webp|gif|avif|svg)(\?.*)?$/i.test(url);
        return {
          name: String(f.name || 'Файл'),
          url: url,
          type: isImage ? 'image' : 'file'
        };
      })
    };
  }

  function findItem(id) {
    for (var i = 0; i < items.length; i++) {
      if (items[i].id === id) return items[i];
    }
    return null;
  }

  // ---------- Счётчик просмотров ----------

  function viewKey(item) {
    return 'item-' + item.id;
  }

  function loadViewsCache() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(VIEWS_CACHE_KEY) : null;
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveViewsCache(map) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(VIEWS_CACHE_KEY, JSON.stringify(map));
      }
    } catch (e) {
      // Приватный режим или переполненное хранилище — просто не кэшируем.
    }
  }

  // action: 'get' (прочитать) или 'hit' (увеличить на 1 и вернуть новое значение).
  function fetchCount(action, key) {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    var url = VIEWS_API + '/' + action + '/' +
      encodeURIComponent(VIEWS_NS) + '/' + encodeURIComponent(key);
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 8000) : null;
    var opts = { cache: 'no-store', method: 'GET' };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        return { ok: r.ok, status: r.status, json: j };
      });
    }).then(function (res) {
      if (res && res.json && typeof res.json.value === 'number') return res.json.value;
      // Новый счётчик ещё не создан — считаем, что просмотров 0.
      if (action === 'get' && res && res.status === 404) return 0;
      return null;
    }).catch(function () {
      return null;
    }).then(function (value) {
      if (timer) clearTimeout(timer);
      return value;
    });
  }

  function applyViews(item, n) {
    if (typeof n !== 'number' || !isFinite(n) || n < 0) return;
    n = Math.floor(n);
    // Не уменьшаем уже показанное число (защита от гонки запросов).
    if (typeof item.views === 'number' && n < item.views) n = item.views;
    item.views = n;
    var cache = loadViewsCache();
    cache[viewKey(item)] = n;
    saveViewsCache(cache);
    updateItemViews(item);
  }

  function refreshViews() {
    items.forEach(function (item) {
      fetchCount('get', viewKey(item)).then(function (n) {
        if (typeof n === 'number') applyViews(item, n);
      });
    });
  }

  function registerView(item) {
    fetchCount('hit', viewKey(item)).then(function (n) {
      if (typeof n === 'number') applyViews(item, n);
    });
  }

  function findCardById(id) {
    for (var i = 0; i < els.grid.children.length; i++) {
      if (els.grid.children[i].dataset.id === id) return els.grid.children[i];
    }
    return null;
  }

  function updateItemViews(item) {
    var card = findCardById(item.id);
    if (card) {
      var badge = card.querySelector('.card__views');
      if (badge) {
        badge.textContent = formatViewsShort(item.views);
        badge.hidden = typeof item.views !== 'number';
      }
    }
    if (currentItem === item && !els.modal.hidden) {
      var modalViews = els.modalContent.querySelector('.modal__views');
      if (modalViews) {
        modalViews.textContent = formatViewsFull(item.views);
        modalViews.hidden = typeof item.views !== 'number';
      }
    }
    renderStats();
  }

  // ---------- Отрисовка ----------

  function subjectPill(subject) {
    var c = subjectColors(subject);
    var pill = el('span', 'subject-pill', subjectEmoji(subject) + ' ' + subject);
    pill.style.setProperty('--pill-bg', c.bg);
    pill.style.setProperty('--pill-fg', c.fg);
    return pill;
  }

  function statusBadge(status) {
    var info = STATUS[status] || STATUS.assigned;
    return el('span', 'badge badge--' + status, info.icon + ' ' + info.label);
  }

  function hasOrthoMark(text) {
    return /_([^_]+)_/.test(String(text || ''));
  }

  // Текст с разметкой _буква_: отмеченная часть подчёркивается как орфограмма.
  function appendMarkedText(parent, text) {
    var parts = String(text || '').split(/_([^_]+)_/g);
    parts.forEach(function (part, index) {
      if (!part) return;
      if (index % 2 === 1) {
        parent.appendChild(el('u', 'ortho', part));
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }

  var MORPHEME_TYPES = { prefix: true, root: true, suffix: true, conn: true, ending: true, plain: true };
  var MORPHEME_LEGEND = [
    ['root', 'корень'],
    ['suffix', 'суффикс'],
    ['prefix', 'приставка'],
    ['ending', 'окончание'],
    ['conn', 'соединительная гласная']
  ];

  // Слово с разметкой морфем: parts = [{type, text}], type — root / suffix / prefix / conn / ending / plain.
  // По умолчанию (morphemes: "ortho") значок рисуется только над морфемой с орфограммой;
  // полный разбор (все значки) — только если у задания morphemes: "full".
  function buildMorphemeWord(answer, fullMorphemes) {
    var wrap = el('span', 'mword answer-word');
    if (answer.parts && answer.parts.length) {
      answer.parts.forEach(function (part) {
        var rawType = MORPHEME_TYPES[part.type] ? part.type : 'plain';
        var withMark = fullMorphemes || (rawType !== 'plain' && hasOrthoMark(part.text));
        var type = withMark ? rawType : 'plain';
        var span = el('span', 'm m--' + type);
        var mark = el('span', 'm__mark');
        mark.setAttribute('aria-hidden', 'true');
        span.appendChild(mark);
        var text = el('span', 'm__text');
        appendMarkedText(text, part.text);
        span.appendChild(text);
        wrap.appendChild(span);
      });
    } else {
      var plain = el('span', 'm m--plain');
      var emptyMark = el('span', 'm__mark');
      emptyMark.setAttribute('aria-hidden', 'true');
      plain.appendChild(emptyMark);
      var plainText = el('span', 'm__text');
      appendMarkedText(plainText, answer.word);
      plain.appendChild(plainText);
      wrap.appendChild(plain);
    }
    return wrap;
  }

  function collectMorphemeTypes(answers, fullMorphemes) {
    var used = [];
    answers.forEach(function (a) {
      (a.parts || []).forEach(function (p) {
        var type = MORPHEME_TYPES[p.type] ? p.type : 'plain';
        if (type === 'plain') return;
        if (fullMorphemes || hasOrthoMark(p.text)) {
          if (used.indexOf(type) === -1) used.push(type);
        }
      });
    });
    return used;
  }

  function answerHasOrtho(answer) {
    if (hasOrthoMark(answer.word)) return true;
    return (answer.parts || []).some(function (p) { return hasOrthoMark(p.text); });
  }

  function buildMorphemeLegend(usedTypes, hasOrtho) {
    var legend = el('div', 'mlegend');
    legend.setAttribute('aria-label', 'Обозначения');
    MORPHEME_LEGEND.forEach(function (pair) {
      if (usedTypes.indexOf(pair[0]) === -1) return;
      var legendItem = el('span', 'mlegend__item');
      legendItem.appendChild(el('i', 'msym msym--' + pair[0]));
      legendItem.appendChild(document.createTextNode(pair[1]));
      legend.appendChild(legendItem);
    });
    if (hasOrtho) {
      var orthoItem = el('span', 'mlegend__item');
      orthoItem.appendChild(el('u', 'ortho', 'а'));
      orthoItem.appendChild(document.createTextNode('орфограмма'));
      legend.appendChild(orthoItem);
    }
    return legend;
  }

  function renderStats() {
    var ready = 0;
    var views = 0;
    var viewsKnown = false;
    items.forEach(function (it) {
      if (it.status === 'ready') ready++;
      if (typeof it.views === 'number') {
        views += it.views;
        viewsKnown = true;
      }
    });
    els.statReady.textContent = String(ready);
    els.statTotal.textContent = String(items.length);
    if (els.statViews) els.statViews.textContent = viewsKnown ? String(views) : '—';
    els.statUpdated.textContent = formatShort(DATA.updated) || '—';
  }

  function renderSubjects() {
    els.subjects.innerHTML = '';
    var seen = {};
    var list = [];
    items.forEach(function (it) {
      if (!seen[it.subject]) {
        seen[it.subject] = true;
        list.push(it.subject);
      }
    });

    function addChip(value, label) {
      var btn = el('button', 'chip', label);
      btn.type = 'button';
      btn.dataset.subject = value;
      var active = state.subject === value;
      if (active) btn.classList.add('is-active');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      els.subjects.appendChild(btn);
    }

    addChip('all', 'Все предметы');
    list.forEach(function (subject) {
      addChip(subject, subjectEmoji(subject) + ' ' + subject);
    });
  }

  function getFiltered() {
    var q = state.query.trim().toLowerCase();
    if (q) q = q.replace(/ё/g, 'е');
    return items.filter(function (it) {
      if (state.status !== 'all' && it.status !== state.status) return false;
      if (state.subject !== 'all' && it.subject !== state.subject) return false;
      if (q) {
        var answersText = it.answers.map(function (a) {
          return a.word.replace(/_/g, '') + ' ' + a.method;
        }).join(' ');
        var tablesText = it.tables.map(function (t) {
          return [t.title].concat(t.columns, t.rows.map(function (r) {
            return r.label + ' ' + r.values.join(' ');
          })).join(' ');
        }).join(' ');
        var hay = [it.subject, it.title, it.description, it.solution, it.date, answersText, tablesText]
          .join(' ')
          .toLowerCase()
          .replace(/ё/g, 'е');
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function buildCard(item) {
    var card = el('article', 'card');
    card.dataset.id = item.id;
    card.dataset.status = item.status;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', item.subject + ': ' + item.title + '. Статус: ' + STATUS[item.status].label);

    var top = el('div', 'card__top');
    top.appendChild(subjectPill(item.subject));
    top.appendChild(statusBadge(item.status));
    card.appendChild(top);

    card.appendChild(el('h3', 'card__title', item.title));

    if (item.description) {
      card.appendChild(el('p', 'card__desc', item.description));
    }

    var foot = el('div', 'card__footer');
    var meta = el('div', 'card__meta');
    if (item.date) {
      meta.appendChild(el('span', 'card__date', '📅 ' + formatShort(item.date)));
    }
    var cardViews = el('span', 'card__views', formatViewsShort(item.views));
    cardViews.hidden = typeof item.views !== 'number';
    cardViews.title = 'Сколько раз открывали решение (анонимно)';
    meta.appendChild(cardViews);
    if (item.files.length) {
      meta.appendChild(el('span', 'card__files', '📎 ' + item.files.length));
    }
    if (item.tables.length) {
      meta.appendChild(el('span', 'card__tables', '📊 ' + item.tables.length));
    }
    foot.appendChild(meta);
    foot.appendChild(el('span', 'card__open', item.status === 'ready' ? 'Смотреть →' : 'Подробнее →'));
    card.appendChild(foot);

    return card;
  }

  function showEmpty(mode) {
    els.empty.innerHTML = '';
    els.empty.appendChild(el('div', 'empty__icon', mode === 'none' ? '📭' : '🔍'));
    els.empty.appendChild(el('h2', 'empty__title', mode === 'none' ? 'Пока домашки нет' : 'Ничего не нашлось'));
    els.empty.appendChild(el('p', 'empty__text', mode === 'none'
      ? 'Как только появится первое задание — оно сразу окажется здесь. Заглядывай позже!'
      : 'Попробуй изменить запрос или сбросить фильтры.'));
    if (mode === 'filter') {
      var btn = el('button', 'btn btn--ghost empty__btn', 'Сбросить фильтры');
      btn.type = 'button';
      els.empty.appendChild(btn);
    }
    els.empty.hidden = false;
  }

  function renderGrid() {
    var list = getFiltered();
    els.grid.innerHTML = '';
    list.forEach(function (item) {
      els.grid.appendChild(buildCard(item));
    });
    els.grid.hidden = list.length === 0;
    els.controls.hidden = items.length === 0;
    if (items.length === 0) {
      showEmpty('none');
    } else if (list.length === 0) {
      showEmpty('filter');
    } else {
      els.empty.hidden = true;
    }
  }

  function syncStatusButtons() {
    els.statusButtons.forEach(function (btn) {
      var active = btn.dataset.filter === state.status;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  // ---------- Окно задания ----------

  // Таблица сравнения: { title, columns: ["Амазонка", "Обь"], rows: [{ label, values: ["...", "..."] }] }.
  function buildTableBlock(table, index) {
    var block = el('div', 'rtable');
    if (table.title) {
      var head = el('div', 'rtable__head');
      head.appendChild(el('span', 'rtable__num', String(index + 1)));
      head.appendChild(el('h3', 'rtable__title', table.title));
      block.appendChild(head);
    }

    var tbl = el('table', 'rtable__table');
    var thead = el('thead');
    var headRow = el('tr');
    var corner = el('th', 'rtable__corner', 'Признак');
    corner.scope = 'col';
    headRow.appendChild(corner);
    table.columns.forEach(function (col) {
      var th = el('th', null, col);
      th.scope = 'col';
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    tbl.appendChild(thead);

    var tbody = el('tbody');
    table.rows.forEach(function (row) {
      var tr = el('tr');
      var label = el('th', null, row.label);
      label.scope = 'row';
      tr.appendChild(label);
      table.columns.forEach(function (_, i) {
        tr.appendChild(el('td', null, row.values[i] || '—'));
      });
      tbody.appendChild(tr);
    });
    tbl.appendChild(tbody);
    block.appendChild(tbl);
    return block;
  }

  function buildModal(item) {
    var wrap = els.modalContent;
    wrap.innerHTML = '';

    var head = el('div', 'modal__head');
    head.appendChild(subjectPill(item.subject));
    head.appendChild(statusBadge(item.status));
    wrap.appendChild(head);

    var title = el('h2', 'modal__title', item.title);
    title.id = 'modal-title';
    wrap.appendChild(title);

    var modalMeta = el('div', 'modal__meta');
    if (item.date) {
      modalMeta.appendChild(el('span', 'modal__date', '📅 ' + formatFull(item.date)));
    }
    var modalViews = el('span', 'modal__views', formatViewsFull(item.views));
    modalViews.hidden = typeof item.views !== 'number';
    modalViews.title = 'Сколько раз открывали решение (анонимно)';
    modalMeta.appendChild(modalViews);
    wrap.appendChild(modalMeta);

    if (item.description) {
      wrap.appendChild(el('p', 'modal__desc', item.description));
    }

    var images = item.files.filter(function (f) { return f.type === 'image'; });
    var docs = item.files.filter(function (f) { return f.type !== 'image'; });

    if (item.answers.length) {
      var ansSection = el('div', 'modal__section');
      ansSection.appendChild(el('p', 'modal__label', 'Ответ'));
      var fullMorphemes = item.morphemes === 'full';
      var usedTypes = collectMorphemeTypes(item.answers, fullMorphemes);
      var hasOrtho = item.answers.some(answerHasOrtho);
      if (usedTypes.length || hasOrtho) {
        ansSection.appendChild(buildMorphemeLegend(usedTypes, hasOrtho));
      }
      var column = item.layout === 'column';
      var ansList = el('div', column ? 'answer-list' : 'answer-flow');
      item.answers.forEach(function (pair, index) {
        if (column) {
          var row = el('div', 'answer-row');
          row.appendChild(buildMorphemeWord(pair, fullMorphemes));
          if (pair.method) {
            row.appendChild(el('span', 'answer-dash', '—'));
            row.appendChild(el('span', 'answer-method', pair.method));
          }
          ansList.appendChild(row);
          return;
        }
        if (index > 0) ansList.appendChild(el('span', 'answer-sep', ', '));
        var itemEl = el('span', 'answer-item');
        itemEl.appendChild(buildMorphemeWord(pair, fullMorphemes));
        if (pair.method) {
          itemEl.appendChild(el('span', 'answer-dash', ' — '));
          itemEl.appendChild(el('span', 'answer-method', pair.method));
        }
        ansList.appendChild(itemEl);
      });
      ansSection.appendChild(ansList);
      wrap.appendChild(ansSection);
    }

    if (item.tables.length) {
      var tablesSection = el('div', 'modal__section');
      tablesSection.appendChild(el('p', 'modal__label', item.tables.length === 1 ? 'Таблица' : 'Таблицы'));
      var tablesWrap = el('div', 'tables');
      item.tables.forEach(function (table, index) {
        tablesWrap.appendChild(buildTableBlock(table, index));
      });
      tablesSection.appendChild(tablesWrap);
      wrap.appendChild(tablesSection);
    }

    if (item.solution) {
      var sol = el('div', 'modal__section');
      sol.appendChild(el('p', 'modal__label', 'Решение'));
      sol.appendChild(el('p', 'modal__solution', item.solution));
      wrap.appendChild(sol);
    }

    if (images.length) {
      var gal = el('div', 'modal__section');
      gal.appendChild(el('p', 'modal__label', images.length === 1 ? 'Фото' : 'Фото · ' + images.length));
      var grid = el('div', 'gallery');
      images.forEach(function (f, idx) {
        var btn = el('button', 'shot');
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Открыть фото: ' + f.name);
        var img = document.createElement('img');
        img.src = safeUrl(f.url);
        img.alt = f.name;
        img.loading = 'lazy';
        img.addEventListener('error', function () {
          img.style.display = 'none';
        });
        btn.appendChild(img);
        btn.addEventListener('click', function () { openLightbox(images, idx); });
        grid.appendChild(btn);
      });
      gal.appendChild(grid);
      wrap.appendChild(gal);
    }

    if (docs.length) {
      var listWrap = el('div', 'modal__section');
      listWrap.appendChild(el('p', 'modal__label', 'Файлы'));
      var list = el('div', 'file-list');
      docs.forEach(function (f) {
        var url = safeUrl(f.url);
        if (!url) return;
        var a = el('a', 'file-row');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener';
        a.appendChild(el('span', 'file-row__icon', fileIcon(f.name || f.url)));
        var info = el('span', 'file-row__info');
        info.appendChild(el('span', 'file-row__name', f.name || 'Файл'));
        info.appendChild(el('span', 'file-row__ext', fileExt(f.name || f.url) || 'файл'));
        a.appendChild(info);
        a.appendChild(el('span', 'file-row__arrow', '↗'));
        list.appendChild(a);
      });
      if (list.children.length) {
        listWrap.appendChild(list);
        wrap.appendChild(listWrap);
      }
    }

    var linkUrl = safeUrl(item.link);
    if (linkUrl) {
      var linkSection = el('div', 'modal__section');
      var linkBtn = el('a', 'btn btn--primary', 'Открыть по ссылке ↗');
      linkBtn.href = linkUrl;
      linkBtn.target = '_blank';
      linkBtn.rel = 'noopener';
      linkSection.appendChild(linkBtn);
      wrap.appendChild(linkSection);
    }

    if (!item.solution && !item.files.length && !linkUrl && !item.answers.length && !item.tables.length) {
      var note = el('div', 'modal__note');
      if (item.status === 'ready') {
        note.textContent = 'Статус «Готово», но файлы и решение пока не прикреплены.';
      } else if (item.status === 'progress') {
        note.textContent = '⏳ Решение уже в работе — скоро появится здесь.';
      } else {
        note.textContent = '📌 Это задание пока не решено. Как только решение будет готово, оно появится здесь.';
      }
      wrap.appendChild(note);
    }
  }

  function openModal(item) {
    currentItem = item;
    lastFocus = document.activeElement;
    buildModal(item);
    els.modalDialog.scrollTop = 0;
    els.modal.hidden = false;
    document.body.classList.add('no-scroll');
    els.modalClose.focus({ preventScroll: true });
    registerView(item);
  }

  function closeModal() {
    if (els.modal.hidden) return;
    els.modal.hidden = true;
    els.modalContent.innerHTML = '';
    currentItem = null;
    if (els.lightbox.hidden) document.body.classList.remove('no-scroll');
    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  // ---------- Просмотр фото ----------

  function openLightbox(images, index) {
    lbImages = images;
    lbIndex = index;
    lbOpener = document.activeElement;
    renderLightbox();
    els.lightbox.hidden = false;
    document.body.classList.add('no-scroll');
    els.lbClose.focus({ preventScroll: true });
  }

  function renderLightbox() {
    var img = lbImages[lbIndex];
    if (!img) return;
    els.lbImg.src = safeUrl(img.url);
    els.lbImg.alt = img.name || '';
    els.lbCaption.textContent = (img.name ? img.name + ' · ' : '') +
      (lbIndex + 1) + ' из ' + lbImages.length;
    var multi = lbImages.length > 1;
    els.lbPrev.hidden = !multi;
    els.lbNext.hidden = !multi;
  }

  function stepLightbox(delta) {
    if (lbImages.length < 2) return;
    lbIndex = (lbIndex + delta + lbImages.length) % lbImages.length;
    renderLightbox();
  }

  function closeLightbox() {
    if (els.lightbox.hidden) return;
    els.lightbox.hidden = true;
    els.lbImg.removeAttribute('src');
    els.lbImg.alt = '';
    lbImages = [];
    if (els.modal.hidden) document.body.classList.remove('no-scroll');
    if (lbOpener && document.body.contains(lbOpener)) {
      lbOpener.focus({ preventScroll: true });
    } else if (!els.modal.hidden) {
      els.modalClose.focus({ preventScroll: true });
    }
    lbOpener = null;
  }

  // ---------- Фокус внутри окон ----------

  function trapFocus(e, container) {
    var focusables = container.querySelectorAll('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])');
    var visible = [];
    for (var i = 0; i < focusables.length; i++) {
      if (focusables[i].offsetParent !== null) visible.push(focusables[i]);
    }
    if (!visible.length) return;
    var first = visible[0];
    var last = visible[visible.length - 1];
    var active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !container.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !container.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  // ---------- Фильтры ----------

  function resetFilters() {
    state.status = 'all';
    state.subject = 'all';
    state.query = '';
    els.search.value = '';
    syncStatusButtons();
    renderSubjects();
    renderGrid();
  }

  // ---------- События ----------

  function bindEvents() {
    els.search.addEventListener('input', function () {
      state.query = els.search.value;
      renderGrid();
    });

    els.statusButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.status = btn.dataset.filter;
        syncStatusButtons();
        renderGrid();
      });
    });

    els.subjects.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.chip') : null;
      if (!chip) return;
      state.subject = chip.dataset.subject;
      renderSubjects();
      renderGrid();
    });

    els.empty.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.empty__btn') : null;
      if (btn) resetFilters();
    });

    function activateCard(e) {
      var card = e.target.closest ? e.target.closest('.card') : null;
      if (!card) return false;
      var item = findItem(card.dataset.id);
      if (!item) return false;
      openModal(item);
      return true;
    }

    els.grid.addEventListener('click', activateCard);
    els.grid.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (activateCard(e)) e.preventDefault();
    });

    Array.prototype.forEach.call(els.modal.querySelectorAll('[data-modal-close]'), function (node) {
      node.addEventListener('click', closeModal);
    });

    els.lbBackdrop.addEventListener('click', closeLightbox);
    els.lbClose.addEventListener('click', closeLightbox);
    els.lbPrev.addEventListener('click', function () { stepLightbox(-1); });
    els.lbNext.addEventListener('click', function () { stepLightbox(1); });

    // Свайп в просмотре фото
    var touchX = null;
    els.lightbox.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) touchX = e.touches[0].clientX;
    }, { passive: true });
    els.lightbox.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (!els.lightbox.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
        else if (e.key === 'Tab') trapFocus(e, els.lightbox);
        return;
      }
      if (!els.modal.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
        else if (e.key === 'Tab') trapFocus(e, els.modalDialog);
      }
    });
  }

  // ---------- Запуск ----------

  function cacheDom() {
    els.grid = document.getElementById('grid');
    els.controls = document.getElementById('controls');
    els.subjects = document.getElementById('subjects');
    els.search = document.getElementById('search');
    els.empty = document.getElementById('empty');
    els.statReady = document.getElementById('stat-ready');
    els.statTotal = document.getElementById('stat-total');
    els.statViews = document.getElementById('stat-views');
    els.statUpdated = document.getElementById('stat-updated');
    els.statusButtons = Array.prototype.slice.call(document.querySelectorAll('.status-filter__btn'));
    els.modal = document.getElementById('modal');
    els.modalDialog = els.modal.querySelector('.modal__dialog');
    els.modalClose = els.modal.querySelector('.modal__close');
    els.modalContent = document.getElementById('modal-content');
    els.lightbox = document.getElementById('lightbox');
    els.lbImg = document.getElementById('lb-img');
    els.lbCaption = document.getElementById('lb-caption');
    els.lbPrev = document.getElementById('lb-prev');
    els.lbNext = document.getElementById('lb-next');
    els.lbClose = document.getElementById('lb-close');
    els.lbBackdrop = els.lightbox.querySelector('.lightbox__backdrop');
  }

  function init() {
    var rawItems = Array.isArray(DATA.items) ? DATA.items : [];
    items = rawItems.map(function (raw, index) {
      var it = normalizeItem(raw || {});
      if (!it.id) it.id = 'hw-' + index;
      return it;
    });

    items.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (STATUS_ORDER[a.status] || 9) - (STATUS_ORDER[b.status] || 9);
    });

    cacheDom();
    bindEvents();

    var viewsCache = loadViewsCache();
    items.forEach(function (it) {
      var cached = viewsCache[viewKey(it)];
      if (typeof cached === 'number' && isFinite(cached) && cached >= 0) {
        it.views = Math.floor(cached);
      }
    });

    renderStats();
    renderSubjects();
    syncStatusButtons();
    renderGrid();
    refreshViews();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
