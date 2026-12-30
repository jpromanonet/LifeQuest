(function () {
  'use strict';

  /** Normaliza path+r (+ filtros estables) para comparar scroll memory entre redirects. */
  function pageKeyFromUrl(href) {
    try {
      var u = href ? new URL(href, location.origin) : new URL(location.href);
      var r = u.searchParams.get('r') || '';
      if (r.charAt(0) !== '/' && r !== '') {
        r = '/' + r;
      }
      var parts = [];
      if (r) {
        parts.push('r=' + r);
      }
      ['year', 'area', 'done', 'status', 'priority', 'q'].forEach(function (key) {
        var val = u.searchParams.get(key);
        if (val !== null && val !== '') {
          parts.push(key + '=' + val);
        }
      });
      return u.pathname + (parts.length ? '?' + parts.join('&') : '');
    } catch (e) {
      return location.pathname + location.search;
    }
  }

  function applySystemTheme() {
    var root = document.documentElement;
    var pref = root.getAttribute('data-theme-pref') || root.getAttribute('data-theme') || 'light';
    if (pref !== 'system') {
      return;
    }
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
  }

  function initTheme() {
    applySystemTheme();
    if (!window.matchMedia) {
      return;
    }
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var handler = function () {
      applySystemTheme();
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handler);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(handler);
    }
  }

  function initThemeToggle() {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var root = document.documentElement;
        var current = root.getAttribute('data-theme') || 'light';
        var next = current === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        root.setAttribute('data-theme-pref', next);

        var url = btn.getAttribute('data-theme-url');
        var csrf = btn.getAttribute('data-csrf') || csrfToken();
        if (!url) {
          return;
        }
        var body = new FormData();
        body.append('_csrf', csrf);
        body.append('r', '/settings/theme');
        body.append('theme', next);
        fetch(url, {
          method: 'POST',
          body: body,
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
        }).catch(function () {});
      });
    });
  }

  function appIndex() {
    return document.body.getAttribute('data-app-index') || 'index.php';
  }

  /** Pone la ruta en input[name=r] y el action solo en index.php (fiable en modales). */
  function setFormRoute(form, path) {
    if (!form) {
      return null;
    }
    path = String(path || '/');
    if (path.charAt(0) !== '/') {
      path = '/' + path;
    }
    form.action = appIndex();
    var r = form.querySelector('input[name="r"]');
    if (!r) {
      r = document.createElement('input');
      r.type = 'hidden';
      r.name = 'r';
      form.insertBefore(r, form.firstChild);
    }
    r.value = path;
    if (r.id) {
      /* keep id */
    }
    return form;
  }

  function routeAction(path) {
    path = String(path || '/');
    if (path.charAt(0) !== '/') {
      path = '/' + path;
    }
    return appIndex() + '?r=' + encodeURIComponent(path);
  }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    if (meta) {
      var content = meta.getAttribute('content');
      if (content) {
        return content;
      }
    }
    var el = document.querySelector('input[name="_csrf"]');
    return el ? el.value : '';
  }

  function attachCsrf(init) {
    init = init || {};
    var method = String(init.method || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD') {
      return init;
    }
    var token = csrfToken();
    if (!token) {
      return init;
    }
    var headers = init.headers;
    if (headers instanceof Headers) {
      if (!headers.has('X-CSRF-Token')) {
        headers.set('X-CSRF-Token', token);
      }
    } else {
      headers = Object.assign({}, headers || {});
      if (!headers['X-CSRF-Token']) {
        headers['X-CSRF-Token'] = token;
      }
      init.headers = headers;
    }
    if (typeof FormData !== 'undefined' && init.body instanceof FormData && !init.body.get('_csrf')) {
      init.body.append('_csrf', token);
    }
    return init;
  }

  var rawFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    return rawFetch(input, attachCsrf(init));
  };

  function initDailyQty() {
    document.querySelectorAll('[data-qty-delta], [data-water-delta]').forEach(function (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var wrap = form.closest('[data-habit-qty], [data-habit-water]');
        var body = new FormData(form);
        fetch(appIndex(), {
          method: 'POST',
          body: body,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
        })
          .then(function (res) {
            return res.json().then(function (data) {
              if (!res.ok || (data && data.ok === false)) {
                throw new Error((data && data.error) || 'No se pudo actualizar.');
              }
              return data;
            });
          })
          .then(function (data) {
            var progress = (data && data.progress) || {};
            var qty = Number(progress.quantity) || 0;
            var target = Number(progress.target) || 1;
            if (wrap) {
              var qtyEl = wrap.querySelector('[data-qty-value], [data-water-qty]');
              var bar = wrap.querySelector('[data-qty-bar], [data-water-bar]');
              if (qtyEl) {
                qtyEl.textContent = String(Math.round(qty));
              }
              if (bar) {
                bar.style.width = String(Math.min(100, Math.round((qty / target) * 100))) + '%';
              }
              var row = wrap.closest('.habit-row');
              if (row) {
                row.classList.toggle('is-done', !!progress.done);
              }
            }
          })
          .catch(function (err) {
            showToast((err && err.message) || 'No se pudo actualizar. Recargá la página.', true);
          });
      });
    });
  }

  function initWaterQty() {
    initDailyQty();
  }

  function initHabitDaySelect() {
    document.querySelectorAll('[data-day-select]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        if (sel.value) {
          window.location.href = sel.value;
        }
      });
    });
  }

  function initHabitToggles() {
    document.querySelectorAll('[data-habit-toggle]').forEach(function (form) {
      var checkbox = form.querySelector('input[type="checkbox"]');
      if (!checkbox) {
        return;
      }
      checkbox.addEventListener('change', function () {
        var statusInput = form.querySelector('input[name="status"]');
        if (statusInput) {
          statusInput.value = checkbox.checked ? 'completed' : 'missed';
        }

        var body = new FormData(form);
        fetch(form.action || appIndex(), {
          method: 'POST',
          body: body,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
        })
          .then(function (res) {
            if (!res.ok) {
              throw new Error('toggle failed');
            }
            return res.json().catch(function () {
              return { ok: true };
            });
          })
          .then(function () {
            var row = form.closest('.habit-row');
            if (row) {
              row.classList.toggle('is-done', checkbox.checked);
            }
            if (document.getElementById('weekChart')) {
              window.location.reload();
            }
          })
          .catch(function () {
            checkbox.checked = !checkbox.checked;
            if (statusInput) {
              statusInput.value = checkbox.checked ? 'completed' : 'missed';
            }
          });
      });
    });
  }

  function setHoursText(el, text, prefix) {
    if (!el) {
      return;
    }
    var value = text || '';
    if (value && prefix) {
      value = prefix + value;
    }
    el.textContent = value;
    el.hidden = value === '';
  }

  function applyHoursCard(card, hours) {
    if (!card) {
      return;
    }
    hours = hours || {};
    var total = Number(hours.minutes_total) || 0;
    var has = total > 0;
    card.hidden = !has;
    if (!has) {
      return;
    }
    var doneEl = card.querySelector('[data-hours-done]');
    var totalEl = card.querySelector('[data-hours-total]');
    var bar = card.querySelector('[data-hours-bar]');
    var pct = card.querySelector('[data-hours-pct]');
    var percent = Math.min(100, Number(hours.percent) || 0);
    if (doneEl) {
      doneEl.textContent = hours.done_label || '0 h';
    }
    if (totalEl) {
      totalEl.textContent = hours.total_label || '0 h';
    }
    if (bar) {
      bar.style.width = percent + '%';
    }
    if (pct) {
      pct.textContent = String(Math.round(percent)) + '%';
    }
  }

  function syncHoursGrid(root) {
    var grid = (root || document).querySelector('[data-hours-grid]');
    if (!grid) {
      return;
    }
    var visible = false;
    grid.querySelectorAll('.today-hours-card').forEach(function (card) {
      if (!card.hidden) {
        visible = true;
      }
    });
    grid.hidden = !visible;
  }

  function updateWeekHours(weekStats) {
    if (!weekStats) {
      return;
    }
    var hours = weekStats.hours || {};
    var todayHours = weekStats.today_hours || {};
    document.querySelectorAll('[data-week-hours-card]').forEach(function (card) {
      applyHoursCard(card, hours);
    });
    document.querySelectorAll('[data-week-hours]').forEach(function (el) {
      if (el.closest('.today-hours-board')) {
        return;
      }
      setHoursText(el, hours.label || '');
      if (!hours.label) {
        el.textContent = 'Sin tiempo estimado';
        el.hidden = false;
      }
    });
    document.querySelectorAll('[data-week-hours-short]').forEach(function (el) {
      el.textContent = hours.short || '0 h';
    });
    document.querySelectorAll('[data-week-hours-bar]').forEach(function (el) {
      el.style.width = String(Math.min(100, Number(hours.percent) || 0)) + '%';
    });
    document.querySelectorAll('[data-today-hours]').forEach(function (el) {
      if (el.closest('.today-hours-board') || el.hasAttribute('data-day-hours')) {
        return;
      }
      if (todayHours.label) {
        el.textContent = todayHours.label;
        el.hidden = false;
      }
    });
    document.querySelectorAll('[data-hours-grid]').forEach(function (grid) {
      syncHoursGrid(grid.parentElement || document);
    });
  }

  function updateDayBanner(dayRoot, dayStats) {
    if (!dayRoot || !dayStats) {
      return;
    }
    var pct = dayRoot.querySelector('[data-day-pct]');
    if (pct) {
      pct.textContent = String(dayStats.done) + '/' + String(dayStats.total);
    }
    var banner = dayRoot.querySelector('[data-day-banner]');
    if (banner) {
      banner.hidden = !dayStats.complete;
    }
    dayRoot.classList.toggle('is-complete', !!dayStats.complete);
    var hours = dayStats.hours || {};
    applyHoursCard(dayRoot.querySelector('[data-day-hours-card]'), hours);
    setHoursText(dayRoot.querySelector('[data-day-hours]'), hours.label || '');
    setHoursText(dayRoot.querySelector('[data-day-hours-short]'), hours.short || '');
    syncHoursGrid(dayRoot);
  }

  function initTaskToggles() {
    document.querySelectorAll('[data-task-toggle]').forEach(function (form) {
      var checkbox = form.querySelector('input[type="checkbox"]');
      if (!checkbox) {
        return;
      }
      checkbox.addEventListener('change', function () {
        var statusInput = form.querySelector('input[name="status"]');
        if (statusInput) {
          statusInput.value = checkbox.checked ? 'completed' : 'pending';
        }
        var body = new FormData(form);
        fetch(appIndex(), {
          method: 'POST',
          body: body,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
        })
          .then(function (res) {
            if (!res.ok) {
              throw new Error('toggle failed');
            }
            return res.json();
          })
          .then(function (data) {
            var row = form.closest('.weekly-task-row, .habit-row');
            if (row) {
              row.classList.toggle('is-done', checkbox.checked);
            }
            var dayRoot = form.closest('[data-day-date]');
            if (data && data.day) {
              updateDayBanner(dayRoot, data.day);
            }
            if (data && data.week) {
              updateWeekHours(data.week);
            }
          })
          .catch(function () {
            checkbox.checked = !checkbox.checked;
            if (statusInput) {
              statusInput.value = checkbox.checked ? 'completed' : 'pending';
            }
          });
      });
    });
  }

  function weekTitleIndex() {
    var el = document.getElementById('lq-week-titles');
    if (!el) {
      return {};
    }
    try {
      var data = JSON.parse(el.textContent || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (err) {
      return {};
    }
  }

  function normalizeTitleKey(title) {
    return String(title || '').trim().toLowerCase();
  }

  function isoDowFromDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return 0;
    }
    var d = new Date(dateStr + 'T12:00:00');
    if (isNaN(d.getTime())) {
      return 0;
    }
    var n = d.getDay();
    return n === 0 ? 7 : n;
  }

  function dayHasTitle(index, dow, titleKey, skipOne) {
    var list = index[String(dow)] || [];
    var count = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i] === titleKey) {
        count++;
      }
    }
    if (skipOne) {
      count -= 1;
    }
    return count > 0;
  }

  function syncRepeatChips(form) {
    if (!form || form.id === 'horarioForm') {
      return;
    }
    var chips = form.querySelectorAll('input[name="repeat_days[]"]');
    if (!chips.length) {
      return;
    }
    var titleInput = form.querySelector('[name="title"]');
    var dateInput = form.querySelector('[name="task_date"]');
    var titleKey = normalizeTitleKey(titleInput ? titleInput.value : '');
    var originDow = isoDowFromDate(dateInput ? dateInput.value : '');
    var excludeDate = form.getAttribute('data-repeat-exclude-date') || '';
    var excludeTitle = normalizeTitleKey(form.getAttribute('data-repeat-exclude-title') || '');
    var index = weekTitleIndex();

    chips.forEach(function (cb) {
      var dow = parseInt(cb.value, 10);
      var label = cb.closest('.task-repeat-chip');
      var skipOwn =
        excludeDate !== '' &&
        isoDowFromDate(excludeDate) === dow &&
        excludeTitle !== '' &&
        excludeTitle === titleKey;
      var taken = false;
      var reason = '';
      if (originDow && dow === originDow) {
        taken = true;
        reason = 'Ya está en este día';
      } else if (titleKey && dayHasTitle(index, dow, titleKey, skipOwn)) {
        taken = true;
        reason = 'Ya existe este día';
      }
      cb.disabled = taken;
      if (taken) {
        cb.checked = false;
      }
      if (label) {
        label.classList.toggle('is-disabled', taken);
        if (taken) {
          label.setAttribute('title', reason);
        } else {
          label.removeAttribute('title');
        }
      }
    });
  }

  function initRepeatDayGuards() {
    document.querySelectorAll('form').forEach(function (form) {
      if (!form.querySelector('input[name="repeat_days[]"]')) {
        return;
      }
      var sync = function () {
        syncRepeatChips(form);
      };
      var titleInput = form.querySelector('[name="title"]');
      var dateInput = form.querySelector('[name="task_date"]');
      if (titleInput) {
        titleInput.addEventListener('input', sync);
        titleInput.addEventListener('change', sync);
      }
      if (dateInput) {
        dateInput.addEventListener('change', sync);
      }
      sync();
    });
  }

  function syncTaskTagOptions(form, preferredTagId) {
    var select = form ? form.querySelector('[data-task-tag-select]') : null;
    if (!select) {
      return;
    }
    var kindInput = form.querySelector('input[name="task_kind"]:checked');
    var kind = kindInput ? kindInput.value : 'work';
    var preferred = String(preferredTagId || select.value || '');
    var matched = false;
    Array.prototype.forEach.call(select.options, function (opt) {
      if (!opt.value) {
        opt.hidden = false;
        return;
      }
      var ok = opt.getAttribute('data-kind') === kind;
      opt.hidden = !ok;
      opt.disabled = !ok;
      if (ok && opt.value === preferred) {
        matched = true;
      }
    });
    select.value = matched ? preferred : '';
  }

  function setTaskKind(kind) {
    var value = kind === 'work' ? 'work' : 'personal';
    document.querySelectorAll('#weeklyTaskForm input[name="task_kind"]').forEach(function (radio) {
      radio.checked = radio.value === value;
    });
  }

  function parseLinksAttr(raw) {
    if (!raw) {
      return [];
    }
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch (err) {
      return [];
    }
  }

  function fillItemLinks(fieldId, links) {
    var field = document.getElementById(fieldId);
    if (!field) {
      return;
    }
    var list = field.querySelector('[data-links-list]');
    var tpl = field.querySelector('[data-link-row-template]');
    if (!list || !tpl) {
      return;
    }
    list.innerHTML = '';
    (links || []).forEach(function (url) {
      var node = tpl.content.cloneNode(true);
      var input = node.querySelector('input');
      if (input) {
        input.value = url;
      }
      list.appendChild(node);
    });
  }

  function initItemLinksFields() {
    document.querySelectorAll('[data-item-links]').forEach(function (field) {
      if (field.getAttribute('data-links-ready') === '1') {
        return;
      }
      field.setAttribute('data-links-ready', '1');
      var list = field.querySelector('[data-links-list]');
      var tpl = field.querySelector('[data-link-row-template]');
      var addBtn = field.querySelector('[data-add-link]');
      if (!list || !tpl || !addBtn) {
        return;
      }
      addBtn.addEventListener('click', function () {
        var node = tpl.content.cloneNode(true);
        list.appendChild(node);
        var input = list.lastElementChild ? list.lastElementChild.querySelector('input') : null;
        if (input) {
          input.focus();
        }
      });
      field.addEventListener('click', function (event) {
        var remove = event.target.closest('[data-remove-link]');
        if (!remove || !field.contains(remove)) {
          return;
        }
        var row = remove.closest('.item-link-row');
        if (row) {
          row.remove();
        }
      });
    });
  }

  function initItemLinkMenus() {
    document.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-item-links-menu]');
      var openMenus = document.querySelectorAll('.item-link-menu.is-open');
      openMenus.forEach(function (menu) {
        if (!btn || !menu.contains(btn)) {
          menu.classList.remove('is-open');
          var toggle = menu.querySelector('[data-item-links-menu]');
          var pop = menu.querySelector('.item-link-popover');
          if (toggle) {
            toggle.setAttribute('aria-expanded', 'false');
          }
          if (pop) {
            pop.hidden = true;
          }
        }
      });
      if (!btn) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      var wrap = btn.closest('.item-link-menu');
      if (!wrap) {
        return;
      }
      var popover = wrap.querySelector('.item-link-popover');
      var willOpen = !wrap.classList.contains('is-open');
      wrap.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (popover) {
        popover.hidden = !willOpen;
      }
    });
  }

  function openWeeklyTaskModal(opts) {
    var dialog = document.getElementById('weeklyTaskModal');
    var form = document.getElementById('weeklyTaskForm');
    var route = document.getElementById('weeklyTaskRoute');
    if (!dialog || !form || !route) {
      return;
    }
    var isEdit = !!opts.id;
    route.value = isEdit ? '/weekly/' + opts.id : '/weekly';
    setFormRoute(form, route.value);

    var heading = document.getElementById('weeklyTaskModalTitle');
    var submit = document.getElementById('weeklyTaskSubmit');
    if (heading) {
      heading.textContent = isEdit ? 'Editar tarea' : 'Nueva tarea';
    }
    if (submit) {
      submit.textContent = isEdit ? 'Guardar' : 'Crear';
    }

    var title = document.getElementById('weeklyTaskTitle');
    var date = document.getElementById('weeklyTaskDate');
    var notes = document.getElementById('weeklyTaskNotes');
    var start = document.getElementById('weeklyTaskStart');
    var minutes = document.getElementById('weeklyTaskMinutes');
    if (title) {
      title.value = opts.title || '';
    }
    if (date) {
      date.value = opts.date || date.value || '';
    }
    if (notes) {
      notes.value = opts.notes || '';
    }
    if (start) {
      start.value = opts.start || '';
    }
    if (minutes) {
      minutes.value = opts.minutes || '';
    }
    setTaskKind(opts.kind || 'work');
    fillItemLinks('weeklyTaskLinks', opts.links || []);
    syncTaskTagOptions(form, opts.tag || '');

    form.setAttribute('data-repeat-exclude-date', opts.date || '');
    form.setAttribute('data-repeat-exclude-title', normalizeTitleKey(opts.title || ''));
    form.querySelectorAll('input[name="repeat_days[]"]').forEach(function (cb) {
      cb.checked = false;
    });
    syncRepeatChips(form);
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
    if (title) {
      title.focus();
    }
  }

  function openWeeklyTagModal(opts) {
    opts = opts || {};
    var dialog = document.getElementById('weeklyTagModal');
    var form = document.getElementById('weeklyTagForm');
    var route = document.getElementById('weeklyTagRoute');
    if (!dialog || !form || !route) {
      return;
    }
    var isEdit = !!opts.id;
    route.value = isEdit ? '/weekly/tags/' + opts.id : '/weekly/tags';
    setFormRoute(form, route.value);

    var heading = document.getElementById('weeklyTagModalTitle');
    var submit = document.getElementById('weeklyTagSubmit');
    if (heading) {
      heading.textContent = isEdit ? 'Editar etiqueta' : 'Nueva etiqueta';
    }
    if (submit) {
      submit.textContent = isEdit ? 'Guardar' : 'Crear etiqueta';
    }
    var deleteBtn = document.getElementById('weeklyTagDelete');
    var deleteForm = document.getElementById('weeklyTagDeleteForm');
    if (deleteBtn) {
      deleteBtn.hidden = !isEdit;
    }
    if (deleteForm && isEdit) {
      setFormRoute(deleteForm, '/weekly/tags/' + opts.id + '/delete');
    }

    var name = document.getElementById('weeklyTagName');
    if (name) {
      name.value = opts.name || '';
    }
    var kind = opts.kind === 'personal' ? 'personal' : 'work';
    form.querySelectorAll('input[name="task_kind"]').forEach(function (radio) {
      radio.checked = radio.value === kind;
    });
    var color = opts.color || 'lavender';
    var colorMatched = false;
    form.querySelectorAll('input[name="color"]').forEach(function (radio) {
      var on = radio.value === color;
      radio.checked = on;
      if (on) {
        colorMatched = true;
      }
    });
    if (!colorMatched) {
      var lavender = form.querySelector('input[name="color"][value="lavender"]');
      if (lavender) {
        lavender.checked = true;
      }
    }
    var days = {};
    String(opts.days || '1,2,3,4,5,6,7').split(',').forEach(function (d) {
      var n = parseInt(d, 10);
      if (n >= 1 && n <= 7) {
        days[n] = true;
      }
    });
    form.querySelectorAll('input[name="tag_days[]"]').forEach(function (cb) {
      cb.checked = !!days[parseInt(cb.value, 10)];
    });
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
    if (name) {
      name.focus();
    }
  }

  function initWeeklyTaskModal() {
    document.querySelectorAll('[data-edit-task]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWeeklyTaskModal({
          id: btn.getAttribute('data-id') || '',
          title: btn.getAttribute('data-title') || '',
          date: btn.getAttribute('data-date') || '',
          kind: btn.getAttribute('data-kind') || 'personal',
          tag: btn.getAttribute('data-tag') || '',
          notes: btn.getAttribute('data-notes') || '',
          links: parseLinksAttr(btn.getAttribute('data-links') || '[]'),
          start: btn.getAttribute('data-start') || '',
          minutes: btn.getAttribute('data-minutes') || '',
        });
      });
    });
    document.querySelectorAll('[data-new-task]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWeeklyTaskModal({
          date: btn.getAttribute('data-date') || '',
          kind: 'work',
          tag: '',
          links: [],
        });
      });
    });
    document.querySelectorAll('[data-open-tag-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWeeklyTagModal();
      });
    });
    document.querySelectorAll('[data-edit-tag]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWeeklyTagModal({
          id: btn.getAttribute('data-id') || '',
          name: btn.getAttribute('data-name') || '',
          kind: btn.getAttribute('data-kind') || 'work',
          color: btn.getAttribute('data-color') || 'lavender',
          days: btn.getAttribute('data-days') || '1,2,3,4,5,6,7',
        });
      });
    });
    document.querySelectorAll('#weeklyTaskForm input[name="task_kind"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        var form = document.getElementById('weeklyTaskForm');
        syncTaskTagOptions(form, '');
      });
    });
  }

  function initCharts() {
    if (typeof Chart === 'undefined') {
      return;
    }
    document.querySelectorAll('script[data-chart]').forEach(function (script) {
      var id = script.getAttribute('data-chart');
      var canvas = id ? document.getElementById(id) : null;
      if (!canvas) {
        return;
      }
      // Un canvas dentro de un <details> cerrado mide 0: lo dibujamos al abrirlo.
      var details = canvas.closest('details');
      if (details && !details.open) {
        details.addEventListener('toggle', function once() {
          if (details.open) {
            details.removeEventListener('toggle', once);
            initCharts();
          }
        });
        return;
      }
      try {
        var config = JSON.parse(script.textContent || '{}');
        var type = config.type || 'bar';
        var data = config.data || config;
        var options = Object.assign({}, config.options || {});
        var box = canvas.closest('.chart-box');
        if (!box) {
          box = document.createElement('div');
          box.className = 'chart-box';
          canvas.parentNode.insertBefore(box, canvas);
          box.appendChild(canvas);
        }
        options.responsive = true;
        options.maintainAspectRatio = false;
        options.resizeDelay = 50;
        if (!options.plugins) {
          options.plugins = {};
        }
        if (typeof Chart.getChart === 'function') {
          var existing = Chart.getChart(canvas);
          if (existing) {
            existing.destroy();
          }
        }
        new Chart(canvas, { type: type, data: data, options: options });
      } catch (err) {
        console.warn('Chart init failed', id, err);
      }
    });
  }

  function initSidebar() {
    var toggle = document.getElementById('sidebarToggle');
    var sidebar = document.getElementById('sidebar');
    var backdrop = document.getElementById('sidebarBackdrop');
    if (!toggle || !sidebar) {
      return;
    }

    function close() {
      sidebar.classList.remove('is-open');
      if (backdrop) {
        backdrop.hidden = true;
      }
    }

    function open() {
      sidebar.classList.add('is-open');
      if (backdrop) {
        backdrop.hidden = false;
      }
    }

    toggle.addEventListener('click', function () {
      if (sidebar.classList.contains('is-open')) {
        close();
      } else {
        open();
      }
    });

    if (backdrop) {
      backdrop.addEventListener('click', close);
    }
  }

  function fillGoalEditModal(source) {
    var dialog = document.getElementById('goalEditModal');
    var form = document.getElementById('goalEditForm');
    var route = document.getElementById('editRoute');
    var deleteRoute = document.getElementById('deleteRoute');
    var monthRoute = document.getElementById('monthRoute');
    var binaryRoute = document.getElementById('binaryRoute');
    var unitsRoute = document.getElementById('unitsRoute');
    var monthGrid = document.getElementById('editMonthGrid');
    if (!dialog || !form || !source) {
      return null;
    }

    var id = source.getAttribute('data-id') || '';
    if (route) {
      route.value = '/goals/' + id;
    }
    setFormRoute(form, '/goals/' + id);
    if (deleteRoute) {
      deleteRoute.value = '/goals/' + id + '/delete';
    }
    var deleteForm = document.getElementById('goalDeleteForm');
    if (deleteForm) {
      setFormRoute(deleteForm, '/goals/' + id + '/delete');
    }
    if (monthRoute) {
      monthRoute.value = '/goals/' + id + '/months';
    }
    var monthForm = document.getElementById('goalMonthToggleForm');
    if (monthForm) {
      setFormRoute(monthForm, '/goals/' + id + '/months');
    }
    if (binaryRoute) {
      binaryRoute.value = '/goals/' + id + '/binary';
    }
    var binaryForm = document.getElementById('goalBinaryToggleForm');
    if (binaryForm) {
      setFormRoute(binaryForm, '/goals/' + id + '/binary');
    }
    if (unitsRoute) {
      unitsRoute.value = '/goals/' + id + '/units';
    }
    var unitsForm = document.getElementById('goalUnitsForm');
    if (unitsForm) {
      setFormRoute(unitsForm, '/goals/' + id + '/units');
    }
    if (monthGrid) {
      monthGrid.setAttribute('data-goal-id', id);
    }

    var map = {
      editTitle: 'data-title',
      editDescription: 'data-description',
      editAreaId: 'data-area-id',
      editPeriodYear: 'data-period-year',
      editStatus: 'data-status',
      editPriority: 'data-priority',
      editDueDate: 'data-due-date',
      editNextAction: 'data-next-action',
      editSuccessCriteria: 'data-success-criteria',
      editProgressMode: 'data-progress-mode',
    };

    Object.keys(map).forEach(function (fieldId) {
      var el = document.getElementById(fieldId);
      if (!el) {
        return;
      }
      var value = source.getAttribute(map[fieldId]);
      el.value = value == null ? '' : value;
    });

    var mode = normalizeProgressMode(source.getAttribute('data-progress-mode'));
    var modeSelect = document.getElementById('editProgressMode');
    if (modeSelect) {
      modeSelect.value = mode;
    }

    var currentInput = document.getElementById('editCurrentValue');
    var targetInput = document.getElementById('editTargetValue');
    if (currentInput) {
      currentInput.value = source.getAttribute('data-current-value') || '0';
    }
    if (targetInput) {
      targetInput.value = source.getAttribute('data-target-value') || '12';
    }
    setUnitsUnit(source.getAttribute('data-unit') || 'unidades');
    updateUnitsLabel();

    syncGoalProgressUi(mode, parseFloat(source.getAttribute('data-progress') || '0') >= 100);
    fillItemLinks('goalEditLinks', parseLinksAttr(source.getAttribute('data-links') || '[]'));

    var monthsCsv = source.getAttribute('data-months') || '';
    var checked = {};
    monthsCsv.split(',').forEach(function (part) {
      var n = parseInt(part, 10);
      if (n >= 1 && n <= 12) {
        checked[n] = true;
      }
    });
    applyMonthChecks(checked);

    return dialog;
  }

  function normalizeProgressMode(mode) {
    return mode === 'binary' || mode === 'quantity' ? mode : 'months';
  }

  var unitsUnit = 'unidades';

  function setUnitsUnit(unit) {
    unitsUnit = unit || 'unidades';
    var hint = document.getElementById('editUnitsUnit');
    if (hint) {
      hint.textContent = unitsUnit;
    }
  }

  function updateUnitsLabel() {
    var label = document.getElementById('editUnitsLabel');
    var currentInput = document.getElementById('editCurrentValue');
    var targetInput = document.getElementById('editTargetValue');
    if (!label || !currentInput || !targetInput) {
      return;
    }
    var current = parseFloat(currentInput.value) || 0;
    var target = parseFloat(targetInput.value) || 0;
    var percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
    label.textContent = percent + '% · ' + current + '/' + target + ' ' + unitsUnit;
  }

  /** Campos en bloques ocultos no deben validar ni viajar en el POST. */
  function setBlockFieldsEnabled(block, enabled) {
    if (!block) {
      return;
    }
    block.querySelectorAll('input, select, textarea, button').forEach(function (el) {
      if (el.hasAttribute('data-keep-enabled')) {
        return;
      }
      el.disabled = !enabled;
    });
  }

  function syncGoalProgressUi(mode, binaryDone) {
    mode = normalizeProgressMode(mode);
    var monthsBlock = document.getElementById('editMonthsBlock');
    var binaryBlock = document.getElementById('editBinaryBlock');
    var unitsBlock = document.getElementById('editUnitsBlock');
    var binaryBtn = document.getElementById('editBinaryToggle');
    var binaryLabel = document.getElementById('editBinaryLabel');
    if (monthsBlock) {
      monthsBlock.hidden = mode !== 'months';
      setBlockFieldsEnabled(monthsBlock, mode === 'months');
    }
    if (binaryBlock) {
      binaryBlock.hidden = mode !== 'binary';
      setBlockFieldsEnabled(binaryBlock, mode === 'binary');
    }
    if (unitsBlock) {
      unitsBlock.hidden = mode !== 'quantity';
      setBlockFieldsEnabled(unitsBlock, mode === 'quantity');
      if (mode === 'quantity') {
        var targetInput = document.getElementById('editTargetValue');
        var currentInput = document.getElementById('editCurrentValue');
        if (targetInput) {
          var t = parseFloat(targetInput.value);
          if (!isFinite(t) || t < 1) {
            targetInput.value = '12';
          }
        }
        if (currentInput && currentInput.value === '') {
          currentInput.value = '0';
        }
      }
    }
    if (binaryLabel) {
      binaryLabel.textContent = binaryDone ? '100% · Hecho' : '0% · Pendiente';
    }
    if (binaryBtn) {
      binaryBtn.textContent = binaryDone ? 'Marcar como pendiente' : 'Marcar como hecho';
      binaryBtn.setAttribute('data-done', binaryDone ? '1' : '0');
    }
  }

  function applyMonthChecks(checkedMap, gridEl, labelEl) {
    var grid = gridEl || document.getElementById('editMonthGrid');
    var label = labelEl || document.getElementById('editProgressLabel');
    if (!grid) {
      return;
    }
    var count = 0;
    grid.querySelectorAll('input[data-month]').forEach(function (input) {
      var m = parseInt(input.getAttribute('data-month'), 10);
      var on = !!checkedMap[m];
      input.checked = on;
      if (on) {
        count += 1;
      }
      var chip = input.closest('.month-chip');
      if (chip) {
        chip.classList.toggle('is-on', on);
      }
    });
    if (label) {
      label.textContent = Math.round((count / 12) * 100) + '% · ' + count + '/12';
    }
  }

  function initGoalMonthToggles() {
    var grid = document.getElementById('editMonthGrid');
    var monthForm = document.getElementById('goalMonthToggleForm');
    if (!grid || !monthForm) {
      return;
    }

    grid.querySelectorAll('input[data-month]').forEach(function (input) {
      input.addEventListener('change', function () {
        var goalId = grid.getAttribute('data-goal-id') || '';
        var month = input.getAttribute('data-month') || '';
        if (!goalId || !month) {
          return;
        }

        var csrf = monthForm.querySelector('input[name="_csrf"]');
        var body = new FormData();
        body.append('_csrf', csrf ? csrf.value : '');
        body.append('r', '/goals/' + goalId + '/months');
        body.append('month', month);

        fetch(monthForm.getAttribute('action') || window.location.pathname, {
          method: 'POST',
          body: body,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
        })
          .then(function (res) {
            return res.json();
          })
          .then(function (data) {
            if (!data || !data.ok || !data.progress) {
              input.checked = !input.checked;
              return;
            }
            applyMonthChecks(data.progress.months || {});
            var row = document.querySelector('[data-edit-goal][data-id="' + goalId + '"]');
            if (row) {
              var months = data.progress.months || {};
              var csv = [];
              Object.keys(months).forEach(function (k) {
                if (months[k]) {
                  csv.push(k);
                }
              });
              row.setAttribute('data-months', csv.join(','));
              row.setAttribute('data-progress', String(Math.round(data.progress.percent || 0)));
              var bar = row.querySelector('.progress > span');
              if (bar) {
                bar.style.width = Math.min(100, data.progress.percent || 0) + '%';
              }
              var pct = row.querySelector('.small');
              if (pct) {
                pct.textContent = Math.round(data.progress.percent || 0) + '%';
              }
              var tiny = row.querySelector('.tiny');
              if (tiny) {
                tiny.textContent = (data.progress.checked || 0) + '/12';
              }
            }
          })
          .catch(function () {
            input.checked = !input.checked;
          });
      });
    });
  }

  function initGoalEditModal() {
    document.addEventListener('click', function (event) {
      var row = event.target.closest('[data-edit-goal]');
      if (!row) {
        return;
      }
      if (event.target.closest('a, button, label, input, select, textarea, form')) {
        return;
      }
      var dialog = fillGoalEditModal(row);
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }
      var row = event.target.closest('[data-edit-goal]');
      if (!row || event.target !== row) {
        return;
      }
      event.preventDefault();
      var dialog = fillGoalEditModal(row);
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    });

    var auto = document.getElementById('goalEditModal');
    if (auto && auto.getAttribute('data-auto-open') === '1') {
      fillGoalEditModal(auto);
      if (typeof auto.showModal === 'function') {
        auto.showModal();
      }
    }

    var modeSelect = document.getElementById('editProgressMode');
    if (modeSelect) {
      modeSelect.addEventListener('change', function () {
        var done = parseFloat((document.getElementById('editBinaryLabel') || {}).textContent || '0') >= 100;
        var btn = document.getElementById('editBinaryToggle');
        if (btn) {
          done = btn.getAttribute('data-done') === '1';
        }
        syncGoalProgressUi(modeSelect.value, done);
      });
    }

    initGoalMonthToggles();
    initGoalBinaryToggle();
    initGoalUnits();
    initGoalCreateMode();
  }

  function initGoalCreateMode() {
    var mode = document.getElementById('createProgressMode');
    var targetField = document.getElementById('createTargetField');
    if (!mode) {
      return;
    }
    var sync = function () {
      var isQty = mode.value === 'quantity';
      if (targetField) {
        targetField.hidden = !isQty;
        setBlockFieldsEnabled(targetField, isQty);
        if (isQty) {
          var input = targetField.querySelector('input[name="target_value"]');
          if (input) {
            var t = parseFloat(input.value);
            if (!isFinite(t) || t < 1) {
              input.value = '12';
            }
          }
        }
      }
    };
    mode.addEventListener('change', sync);
    sync();
  }

  function initGoalUnits() {
    var block = document.getElementById('editUnitsBlock');
    var form = document.getElementById('goalUnitsForm');
    var currentInput = document.getElementById('editCurrentValue');
    var targetInput = document.getElementById('editTargetValue');
    var plusBtn = document.getElementById('editUnitsPlus');
    var saveBtn = document.getElementById('editUnitsSave');
    if (!block || !form || !currentInput || !targetInput) {
      return;
    }

    [currentInput, targetInput].forEach(function (input) {
      input.addEventListener('input', updateUnitsLabel);
    });

    function submitUnits(current) {
      var grid = document.getElementById('editMonthGrid');
      var goalId = grid ? grid.getAttribute('data-goal-id') : '';
      if (!goalId) {
        return;
      }
      var csrf = form.querySelector('input[name="_csrf"]');
      var body = new FormData();
      body.append('_csrf', csrf ? csrf.value : '');
      body.append('r', '/goals/' + goalId + '/units');
      body.append('current_value', String(current));
      body.append('target_value', targetInput.value || '12');

      fetch(form.getAttribute('action') || window.location.pathname, {
        method: 'POST',
        body: body,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok || !data.progress) {
            return;
          }
          currentInput.value = data.progress.current;
          targetInput.value = data.progress.target;
          setUnitsUnit(data.progress.unit);
          updateUnitsLabel();

          var statusEl = document.getElementById('editStatus');
          if (statusEl && data.progress.status) {
            statusEl.value = data.progress.status;
          }

          var row = document.querySelector('[data-edit-goal][data-id="' + goalId + '"]');
          if (row) {
            row.setAttribute('data-current-value', String(data.progress.current));
            row.setAttribute('data-target-value', String(data.progress.target));
            row.setAttribute('data-unit', data.progress.unit || '');
            row.setAttribute('data-progress', String(Math.round(data.progress.percent || 0)));
            row.setAttribute('data-progress-mode', 'quantity');
            var bar = row.querySelector('.progress > span');
            if (bar) {
              bar.style.width = Math.min(100, data.progress.percent || 0) + '%';
            }
            var pct = row.querySelector('.small');
            if (pct) {
              pct.textContent = Math.round(data.progress.percent || 0) + '%';
            }
            var tiny = row.querySelector('.tiny');
            if (tiny) {
              tiny.textContent = data.progress.current + '/' + data.progress.target + ' ' + (data.progress.unit || '');
            }
          }
        })
        .catch(function () {});
    }

    if (plusBtn) {
      plusBtn.addEventListener('click', function () {
        submitUnits((parseFloat(currentInput.value) || 0) + 1);
      });
    }
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        submitUnits(parseFloat(currentInput.value) || 0);
      });
    }
  }

  function initGoalBinaryToggle() {
    var btn = document.getElementById('editBinaryToggle');
    var form = document.getElementById('goalBinaryToggleForm');
    var modeSelect = document.getElementById('editProgressMode');
    if (modeSelect) {
      modeSelect.addEventListener('change', function () {
        var toggle = document.getElementById('editBinaryToggle');
        var done = toggle ? toggle.getAttribute('data-done') === '1' : false;
        syncGoalProgressUi(modeSelect.value, done);
      });
    }
    if (!btn || !form) {
      return;
    }
    btn.addEventListener('click', function () {
      var grid = document.getElementById('editMonthGrid');
      var goalId = grid ? grid.getAttribute('data-goal-id') : '';
      if (!goalId) {
        return;
      }
      var csrf = form.querySelector('input[name="_csrf"]');
      var body = new FormData();
      body.append('_csrf', csrf ? csrf.value : '');
      body.append('r', '/goals/' + goalId + '/binary');
      fetch(form.getAttribute('action') || window.location.pathname, {
        method: 'POST',
        body: body,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok || !data.progress) {
            return;
          }
          syncGoalProgressUi('binary', !!data.progress.done);
          var row = document.querySelector('[data-edit-goal][data-id="' + goalId + '"]');
          if (row) {
            row.setAttribute('data-progress', String(Math.round(data.progress.percent || 0)));
            row.setAttribute('data-progress-mode', 'binary');
            row.setAttribute('data-status', data.progress.status || '');
          }
          var statusEl = document.getElementById('editStatus');
          if (statusEl && data.progress.status) {
            statusEl.value = data.progress.status;
          }
        })
        .catch(function () {});
    });
  }

  function initHorizonEditModal() {
    var binaryBlock = document.getElementById('horizonBinaryBlock');
    var horizonLabel = document.getElementById('horizonProgressLabel');
    var toggleBtn = document.getElementById('horizonBinaryToggle');

    function applyHorizonDone(done) {
      if (horizonLabel) {
        horizonLabel.textContent = done ? 'Logrado' : 'En camino';
      }
      if (toggleBtn) {
        toggleBtn.setAttribute('data-done', done ? '1' : '0');
        toggleBtn.textContent = done ? 'Desmarcar' : 'Marcar como logrado';
        toggleBtn.classList.toggle('btn-primary', !done);
        toggleBtn.classList.toggle('btn-ghost', done);
      }
    }

    function fillHorizonEditModal(source) {
      var dialog = document.getElementById('horizonEditModal');
      var route = document.getElementById('horizonEditRoute');
      var deleteRoute = document.getElementById('horizonDeleteRoute');
      var binaryRoute = document.getElementById('horizonBinaryRoute');
      if (!dialog || !source) {
        return null;
      }

      var id = source.getAttribute('data-id') || '';
      var form = document.getElementById('horizonEditForm');
      if (route) {
        route.value = '/horizon/' + id;
      }
      if (form) {
        setFormRoute(form, '/horizon/' + id);
      }
      if (deleteRoute) {
        deleteRoute.value = '/horizon/' + id + '/delete';
      }
      var deleteForm = document.getElementById('horizonDeleteForm');
      if (deleteForm) {
        setFormRoute(deleteForm, '/horizon/' + id + '/delete');
      }
      if (binaryRoute) {
        binaryRoute.value = '/goals/' + id + '/binary';
      }
      var binaryForm = document.getElementById('horizonBinaryToggleForm');
      if (binaryForm) {
        setFormRoute(binaryForm, '/goals/' + id + '/binary');
      }
      if (binaryBlock) {
        binaryBlock.setAttribute('data-goal-id', id);
      }

      var map = {
        horizonEditTitle: 'data-title',
        horizonEditDescription: 'data-description',
        horizonEditAreaId: 'data-area-id',
        horizonEditStatus: 'data-status',
        horizonEditNextAction: 'data-next-action',
      };

      Object.keys(map).forEach(function (fieldId) {
        var el = document.getElementById(fieldId);
        if (!el) {
          return;
        }
        var value = source.getAttribute(map[fieldId]);
        el.value = value == null ? '' : value;
      });

      applyHorizonDone(source.getAttribute('data-done') === '1');
      fillItemLinks('horizonEditLinks', parseLinksAttr(source.getAttribute('data-links') || '[]'));

      return dialog;
    }

    document.addEventListener('click', function (event) {
      var row = event.target.closest('[data-edit-horizon]');
      if (!row) {
        return;
      }
      if (event.target.closest('a, button, label, input, select, textarea, form')) {
        return;
      }
      var dialog = fillHorizonEditModal(row);
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }
      var row = event.target.closest('[data-edit-horizon]');
      if (!row || event.target !== row) {
        return;
      }
      event.preventDefault();
      var dialog = fillHorizonEditModal(row);
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    });

    var auto = document.getElementById('horizonEditModal');
    if (auto && auto.getAttribute('data-auto-open') === '1') {
      fillHorizonEditModal(auto);
      if (typeof auto.showModal === 'function') {
        auto.showModal();
      }
    }

    var binaryForm = document.getElementById('horizonBinaryToggleForm');
    if (binaryBlock && binaryForm && toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        var goalId = binaryBlock.getAttribute('data-goal-id') || '';
        if (!goalId) {
          return;
        }

        var csrf = binaryForm.querySelector('input[name="_csrf"]');
        var body = new FormData();
        body.append('_csrf', csrf ? csrf.value : '');
        body.append('r', '/goals/' + goalId + '/binary');

        fetch(binaryForm.getAttribute('action') || window.location.pathname, {
          method: 'POST',
          body: body,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
        })
          .then(function (res) {
            return res.json();
          })
          .then(function (data) {
            if (!data || !data.ok || !data.progress) {
              return;
            }
            var done = !!data.progress.done;
            applyHorizonDone(done);

            var statusEl = document.getElementById('horizonEditStatus');
            if (statusEl && data.progress.status) {
              statusEl.value = data.progress.status;
            }

            var row = document.querySelector('[data-edit-horizon][data-id="' + goalId + '"]');
            if (row) {
              row.setAttribute('data-done', done ? '1' : '0');
              row.setAttribute('data-status', data.progress.status || '');
              var flag = row.querySelector('[data-horizon-flag]');
              if (flag) {
                flag.textContent = done ? 'Logrado' : 'En camino';
                flag.classList.toggle('status-completed', done);
                flag.classList.toggle('status-planned', !done);
              }
            }
          })
          .catch(function () {});
      });
    }
  }

  function initHabitEditModal() {
    function fillHabitEditModal(source) {
      var dialog = document.getElementById('habitEditModal');
      var form = document.getElementById('habitEditForm');
      if (!dialog || !form || !source) {
        return null;
      }
      var id = source.getAttribute('data-id') || '';
      setFormRoute(form, '/habits/' + id);
      var archiveForm = document.getElementById('habitArchiveForm');
      var deleteForm = document.getElementById('habitDeleteForm');
      var monthForm = document.getElementById('habitMonthToggleForm');
      var unitsForm = document.getElementById('habitUnitsForm');
      if (archiveForm) {
        setFormRoute(archiveForm, '/habits/' + id + '/archive');
      }
      if (deleteForm) {
        setFormRoute(deleteForm, '/habits/' + id + '/delete');
      }
      if (monthForm) {
        setFormRoute(monthForm, '/habits/' + id + '/months');
      }
      if (unitsForm) {
        setFormRoute(unitsForm, '/habits/' + id + '/units');
      }
      var isSystem = source.getAttribute('data-is-system') === '1';
      if (isSystem) {
        return null;
      }
      var archiveBtn = document.querySelector('#habitEditModal button[form="habitArchiveForm"]');
      var deleteBtn = document.querySelector('#habitEditModal button[form="habitDeleteForm"]');
      if (archiveBtn) {
        archiveBtn.hidden = isSystem;
      }
      if (deleteBtn) {
        deleteBtn.hidden = isSystem;
      }
      var nameInput = document.getElementById('habitEditName');
      if (nameInput) {
        nameInput.readOnly = isSystem;
      }

      var map = {
        habitEditName: 'data-name',
        habitEditDescription: 'data-description',
        habitEditTrackingMode: 'data-tracking-mode',
        habitEditTarget: 'data-target',
        habitEditUnit: 'data-unit',
        habitEditFrequency: 'data-frequency',
        habitEditCurrent: 'data-current',
        habitEditTargetLive: 'data-target',
      };
      Object.keys(map).forEach(function (fieldId) {
        var el = document.getElementById(fieldId);
        if (!el) {
          return;
        }
        var value = source.getAttribute(map[fieldId]);
        el.value = value == null ? '' : value;
      });

      var grid = document.getElementById('habitEditMonthGrid');
      if (grid) {
        grid.setAttribute('data-habit-id', id);
      }
      var checked = {};
      (source.getAttribute('data-months') || '').split(',').forEach(function (part) {
        var n = parseInt(part, 10);
        if (n >= 1 && n <= 12) {
          checked[n] = true;
        }
      });
      applyMonthChecks(checked, grid, document.getElementById('habitEditProgressLabel'));
      syncHabitEditMode(source.getAttribute('data-tracking-mode') || 'months');
      updateHabitUnitsLabel();
      var tagSelect = document.getElementById('habitEditTag');
      if (tagSelect) {
        tagSelect.value = source.getAttribute('data-tag') || '';
      }
      return dialog;
    }

    function syncHabitEditMode(mode) {
      mode = mode === 'units' || mode === 'daily' ? mode : 'months';
      var unitsFields = document.getElementById('habitEditUnitsFields');
      var freqField = document.getElementById('habitEditFrequencyField');
      var monthsBlock = document.getElementById('habitEditMonthsBlock');
      var unitsBlock = document.getElementById('habitEditUnitsBlock');
      if (unitsFields) {
        unitsFields.hidden = mode !== 'units';
        setBlockFieldsEnabled(unitsFields, mode === 'units');
      }
      if (freqField) {
        freqField.hidden = mode !== 'daily';
        setBlockFieldsEnabled(freqField, mode === 'daily');
      }
      if (monthsBlock) {
        monthsBlock.hidden = mode !== 'months';
      }
      if (unitsBlock) {
        unitsBlock.hidden = mode !== 'units';
      }
    }

    function updateHabitUnitsLabel() {
      var label = document.getElementById('habitEditUnitsLabel');
      var current = document.getElementById('habitEditCurrent');
      var target = document.getElementById('habitEditTargetLive');
      if (!label || !current || !target) {
        return;
      }
      var c = parseFloat(current.value) || 0;
      var t = parseFloat(target.value) || 0;
      var pct = t > 0 ? Math.min(100, Math.round((c / t) * 100)) : 0;
      label.textContent = pct + '% · ' + c + '/' + t;
    }

    document.addEventListener('click', function (event) {
      var row = event.target.closest('[data-edit-habit]');
      if (!row || row.getAttribute('data-is-system') === '1') {
        return;
      }
      if (event.target.closest('form, a, button, label, input, [data-drag-handle]')) {
        return;
      }
      var dialog = fillHabitEditModal(row);
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') {
        return;
      }
      var row = event.target.closest('[data-edit-habit]');
      if (!row || row.getAttribute('data-is-system') === '1' || event.target !== row) {
        return;
      }
      event.preventDefault();
      var dialog = fillHabitEditModal(row);
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
    });

    var auto = document.getElementById('habitEditModal');
    if (auto && auto.getAttribute('data-auto-open') === '1') {
      fillHabitEditModal(auto);
      if (typeof auto.showModal === 'function') {
        auto.showModal();
      }
    }

    var modeSelect = document.getElementById('habitEditTrackingMode');
    if (modeSelect) {
      modeSelect.addEventListener('change', function () {
        syncHabitEditMode(modeSelect.value);
      });
    }

    var grid = document.getElementById('habitEditMonthGrid');
    var monthForm = document.getElementById('habitMonthToggleForm');
    if (grid && monthForm) {
      grid.querySelectorAll('input[data-month]').forEach(function (input) {
        input.addEventListener('change', function () {
          var habitId = grid.getAttribute('data-habit-id') || '';
          var month = input.getAttribute('data-month') || '';
          if (!habitId || !month) {
            return;
          }
          setFormRoute(monthForm, '/habits/' + habitId + '/months');
          var body = new FormData(monthForm);
          body.set('month', month);
          fetch(appIndex(), {
            method: 'POST',
            body: body,
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
          })
            .then(function (res) {
              return res.json();
            })
            .then(function (data) {
              if (!data || !data.ok || !data.progress) {
                input.checked = !input.checked;
                return;
              }
              applyMonthChecks(data.progress.months || {}, grid, document.getElementById('habitEditProgressLabel'));
              var row = document.querySelector('[data-edit-habit][data-id="' + habitId + '"]');
              if (row) {
                var months = data.progress.months || {};
                var csv = [];
                Object.keys(months).forEach(function (k) {
                  if (months[k]) {
                    csv.push(k);
                  }
                });
                row.setAttribute('data-months', csv.join(','));
                row.setAttribute('data-progress', String(Math.round(data.progress.percent || 0)));
              }
            })
            .catch(function () {
              input.checked = !input.checked;
            });
        });
      });
    }

    var plusBtn = document.getElementById('habitEditUnitsPlus');
    var saveBtn = document.getElementById('habitEditUnitsSave');
    var currentInput = document.getElementById('habitEditCurrent');
    var targetLive = document.getElementById('habitEditTargetLive');
    if (currentInput) {
      currentInput.addEventListener('input', updateHabitUnitsLabel);
    }
    if (targetLive) {
      targetLive.addEventListener('input', updateHabitUnitsLabel);
    }
    if (plusBtn && currentInput) {
      plusBtn.addEventListener('click', function () {
        currentInput.value = String((parseFloat(currentInput.value) || 0) + 1);
        updateHabitUnitsLabel();
      });
    }
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var gridEl = document.getElementById('habitEditMonthGrid');
        var habitId = gridEl ? gridEl.getAttribute('data-habit-id') : '';
        var unitsForm = document.getElementById('habitUnitsForm');
        if (!habitId || !unitsForm || !currentInput) {
          return;
        }
        setFormRoute(unitsForm, '/habits/' + habitId + '/units');
        var body = new FormData(unitsForm);
        body.set('current_value', currentInput.value || '0');
        if (targetLive) {
          body.set('target_per_period', targetLive.value || '12');
        }
        fetch(appIndex(), {
          method: 'POST',
          body: body,
          credentials: 'same-origin',
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        })
          .then(function (res) {
            return res.json();
          })
            .then(function (data) {
            if (!data || !data.ok) {
              showToast((data && data.error) || 'No se pudo guardar.', true);
              return;
            }
            if (data.progress) {
              var cur = data.progress.current_value != null ? data.progress.current_value : data.progress.current;
              var tgt = data.progress.target != null ? data.progress.target : data.progress.target_per_period;
              currentInput.value = cur;
              if (targetLive && tgt != null) {
                targetLive.value = tgt;
              }
              updateHabitUnitsLabel();
              var row = document.querySelector('[data-edit-habit][data-id="' + habitId + '"]');
              if (row) {
                row.setAttribute('data-current', String(cur));
                if (tgt != null) {
                  row.setAttribute('data-target', String(tgt));
                }
                row.setAttribute('data-progress', String(Math.round(data.progress.percent || 0)));
              }
            }
            showToast('Unidades actualizadas.', false);
          })
          .catch(function () {
            showToast('Error de red al guardar.', true);
          });
      });
    }
  }

  function initHabitDragReorder() {
    var list = document.querySelector('.habit-list-full');
    if (!list || list.classList.contains('habits-locked')) {
      return;
    }
    var dragging = null;
    var orderBefore = '';

    function currentOrder() {
      var ids = [];
      list.querySelectorAll('.habit-row[data-habit-id]').forEach(function (row) {
        ids.push(row.getAttribute('data-habit-id'));
      });
      return ids;
    }

    function renumberRows() {
      list.querySelectorAll('.habit-row[data-habit-id]').forEach(function (row, index) {
        var n = index + 1;
        var numEl = row.querySelector('.habit-num');
        if (numEl) {
          numEl.textContent = String(n);
        }
        row.setAttribute('data-color-group', String(Math.floor((n - 1) / 3) % 12));
      });
    }

    function saveOrder() {
      var ids = currentOrder();
      if (ids.join(',') === orderBefore) {
        return;
      }
      renumberRows();
      var csrfInput = document.querySelector('input[name="_csrf"]');
      var body = new FormData();
      body.append('_csrf', csrfInput ? csrfInput.value : '');
      body.append('r', '/habits/reorder');
      body.append('order', ids.join(','));
      fetch(appIndex(), {
        method: 'POST',
        body: body,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok) {
            showToast('No se pudo guardar el orden.', true);
            return;
          }
          showToast('Orden actualizado.', false);
        })
        .catch(function () {
          showToast('Error de red al reordenar.', true);
        });
    }

    function rowAfterY(y) {
      var rows = Array.prototype.slice.call(
        list.querySelectorAll('.habit-row[data-habit-id]:not(.is-dragging)')
      );
      var closest = null;
      var closestOffset = -Infinity;
      rows.forEach(function (row) {
        var box = row.getBoundingClientRect();
        var offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closestOffset) {
          closestOffset = offset;
          closest = row;
        }
      });
      return closest;
    }

    list.querySelectorAll('.habit-row[data-habit-id]').forEach(function (row) {
      var handle = row.querySelector('[data-drag-handle]');
      if (!handle) {
        return;
      }
      handle.addEventListener('mousedown', function () {
        row.draggable = true;
      });
      row.addEventListener('dragstart', function (event) {
        dragging = row;
        orderBefore = currentOrder().join(',');
        row.classList.add('is-dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', row.getAttribute('data-habit-id') || '');
        }
      });
      row.addEventListener('dragend', function () {
        row.draggable = false;
        row.classList.remove('is-dragging');
        if (dragging === row) {
          dragging = null;
          saveOrder();
        }
      });
    });

    list.addEventListener('dragover', function (event) {
      if (!dragging) {
        return;
      }
      event.preventDefault();
      var after = rowAfterY(event.clientY);
      if (after === null) {
        list.appendChild(dragging);
      } else if (after !== dragging) {
        list.insertBefore(dragging, after);
      }
    });
    list.addEventListener('drop', function (event) {
      if (dragging) {
        event.preventDefault();
      }
    });
  }

  function initExerciseRename() {
    document.querySelectorAll('.sport-name-input').forEach(function (input) {
      var initial = input.value;
      input.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          input.value = initial;
          input.blur();
        }
      });
      input.addEventListener('change', function () {
        var next = input.value.trim();
        if (next === '' || next === initial) {
          input.value = initial;
          return;
        }
        input.value = next;
        if (input.form) {
          input.form.submit();
        }
      });
    });
  }

  function initExerciseDragReorder() {
    var list = document.querySelector('.sport-check-list[data-exercise-order]');
    if (!list) {
      return;
    }
    var dragging = null;
    var orderBefore = '';

    function currentOrder() {
      var ids = [];
      list.querySelectorAll('[data-exercise-id]').forEach(function (row) {
        ids.push(row.getAttribute('data-exercise-id'));
      });
      return ids;
    }

    function renumberRows() {
      list.querySelectorAll('[data-exercise-id]').forEach(function (row, index) {
        var numEl = row.querySelector('.habit-num');
        if (numEl) {
          numEl.textContent = String(index + 1);
        }
        row.setAttribute('data-color-group', String(Math.floor(index / 3) % 12));
      });
    }

    function saveOrder() {
      var ids = currentOrder();
      if (ids.join(',') === orderBefore) {
        return;
      }
      renumberRows();
      var csrfInput = document.querySelector('input[name="_csrf"]');
      var body = new FormData();
      body.append('_csrf', csrfInput ? csrfInput.value : '');
      body.append('r', '/deportes/exercises/reorder');
      body.append('order', ids.join(','));
      fetch(appIndex(), {
        method: 'POST',
        body: body,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok) {
            showToast('No se pudo guardar el orden.', true);
            return;
          }
          showToast('Orden actualizado.', false);
        })
        .catch(function () {
          showToast('Error de red al reordenar.', true);
        });
    }

    function rowAfterY(y) {
      var rows = Array.prototype.slice.call(
        list.querySelectorAll('[data-exercise-id]:not(.is-dragging)')
      );
      var closest = null;
      var closestOffset = -Infinity;
      rows.forEach(function (row) {
        var box = row.getBoundingClientRect();
        var offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closestOffset) {
          closestOffset = offset;
          closest = row;
        }
      });
      return closest;
    }

    list.querySelectorAll('[data-exercise-id]').forEach(function (row) {
      var handle = row.querySelector('[data-drag-handle]');
      if (!handle) {
        return;
      }
      handle.addEventListener('mousedown', function () {
        row.draggable = true;
      });
      row.addEventListener('dragstart', function (event) {
        dragging = row;
        orderBefore = currentOrder().join(',');
        row.classList.add('is-dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', row.getAttribute('data-exercise-id') || '');
        }
      });
      row.addEventListener('dragend', function () {
        row.draggable = false;
        row.classList.remove('is-dragging');
        if (dragging === row) {
          dragging = null;
          saveOrder();
        }
      });
    });

    list.addEventListener('dragover', function (event) {
      if (!dragging) {
        return;
      }
      event.preventDefault();
      var after = rowAfterY(event.clientY);
      if (after === null) {
        list.appendChild(dragging);
      } else if (after !== dragging) {
        list.insertBefore(dragging, after);
      }
    });
    list.addEventListener('drop', function (event) {
      if (dragging) {
        event.preventDefault();
      }
    });
  }

  function initTaskKindDrag() {
    document.querySelectorAll('.weekly-task-list').forEach(function (list) {
      var dragging = null;
      var snapshot = '';

      function kindOfRow(row) {
        var prev = row.previousElementSibling;
        var kind = 'personal';
        while (prev) {
          if (prev.classList.contains('task-kind-divider')) {
            kind = prev.getAttribute('data-task-kind') === 'work' ? 'work' : 'personal';
            break;
          }
          prev = prev.previousElementSibling;
        }
        return kind;
      }

      function currentItems() {
        var items = [];
        list.querySelectorAll('.weekly-task-row[data-task-id]').forEach(function (row) {
          items.push({
            id: parseInt(row.getAttribute('data-task-id') || '0', 10),
            kind: kindOfRow(row),
          });
        });
        return items;
      }

      function refreshSections() {
        var counts = { work: 0, personal: 0 };
        list.querySelectorAll('.weekly-task-row[data-task-id]').forEach(function (row) {
          var kind = kindOfRow(row);
          row.setAttribute('data-task-kind', kind);
          var edit = row.querySelector('[data-edit-task]');
          if (edit) {
            edit.setAttribute('data-kind', kind);
          }
          counts[kind] = (counts[kind] || 0) + 1;
          var num = row.querySelector('.task-num, .habit-num');
          if (num) {
            num.textContent = String(counts[kind]);
          }
        });
        list.querySelectorAll('[data-empty-kind]').forEach(function (empty) {
          var kind = empty.getAttribute('data-empty-kind');
          empty.hidden = (counts[kind] || 0) > 0;
          var divider = list.querySelector('.task-kind-divider[data-task-kind="' + kind + '"]');
          if (divider && empty.previousElementSibling !== divider) {
            divider.after(empty);
          }
        });
      }

      function saveItems() {
        var items = currentItems();
        var next = JSON.stringify(items);
        if (next === snapshot) {
          return;
        }
        var csrfInput = document.querySelector('input[name="_csrf"]');
        var body = new FormData();
        body.append('_csrf', csrfInput ? csrfInput.value : '');
        body.append('r', '/weekly/reorder');
        body.append('items', next);
        fetch(appIndex(), {
          method: 'POST',
          body: body,
          credentials: 'same-origin',
          headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        })
          .then(function (res) {
            return res.json();
          })
          .then(function (data) {
            if (!data || !data.ok) {
              showToast('No se pudo guardar el cambio.', true);
              return;
            }
            showToast('Tarea actualizada.', false);
          })
          .catch(function () {
            showToast('Error de red al mover la tarea.', true);
          });
      }

      function rowAfterY(y) {
        var nodes = Array.prototype.slice.call(
          list.querySelectorAll(
            '.weekly-task-row[data-task-id]:not(.is-dragging), .task-kind-divider, [data-empty-kind]:not([hidden])'
          )
        );
        var closest = null;
        var closestOffset = -Infinity;
        nodes.forEach(function (node) {
          var box = node.getBoundingClientRect();
          var offset = y - box.top - box.height / 2;
          if (offset < 0 && offset > closestOffset) {
            closestOffset = offset;
            closest = node;
          }
        });
        return closest;
      }

      list.querySelectorAll('.weekly-task-row[data-task-id]').forEach(function (row) {
        var handle = row.querySelector('[data-drag-handle]');
        if (!handle) {
          return;
        }
        handle.addEventListener('mousedown', function () {
          row.draggable = true;
        });
        row.addEventListener('dragstart', function (event) {
          dragging = row;
          snapshot = JSON.stringify(currentItems());
          row.classList.add('is-dragging');
          if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', row.getAttribute('data-task-id') || '');
          }
        });
        row.addEventListener('dragend', function () {
          row.draggable = false;
          row.classList.remove('is-dragging');
          if (dragging === row) {
            dragging = null;
            refreshSections();
            saveItems();
          }
        });
      });

      list.addEventListener('dragover', function (event) {
        if (!dragging) {
          return;
        }
        event.preventDefault();
        var after = rowAfterY(event.clientY);
        if (after && after.classList.contains('task-kind-divider')) {
          var slot = after.nextElementSibling;
          if (slot && slot.hasAttribute('data-empty-kind')) {
            slot.after(dragging);
          } else {
            after.after(dragging);
          }
        } else if (after && after.hasAttribute('data-empty-kind')) {
          after.after(dragging);
        } else if (after === null) {
          list.appendChild(dragging);
        } else if (after !== dragging) {
          list.insertBefore(dragging, after);
        }
        var firstDivider = list.querySelector('.task-kind-divider');
        if (firstDivider && dragging.compareDocumentPosition(firstDivider) & Node.DOCUMENT_POSITION_FOLLOWING) {
          var firstEmpty = firstDivider.nextElementSibling;
          if (firstEmpty && firstEmpty.hasAttribute('data-empty-kind')) {
            firstEmpty.after(dragging);
          } else {
            firstDivider.after(dragging);
          }
        }
      });
      list.addEventListener('drop', function (event) {
        if (dragging) {
          event.preventDefault();
        }
      });
    });
  }

  function initTaskDetails() {
    var STORAGE_KEY = 'lqOpenTasks';

    function readOpen() {
      try {
        var raw = sessionStorage.getItem(STORAGE_KEY);
        var list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch (err) {
        return [];
      }
    }

    function writeOpen(list) {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      } catch (err) {
        /* sin persistencia */
      }
    }

    function setExpanded(row, open) {
      var detail = row.querySelector('[data-task-detail]');
      if (!detail) {
        return;
      }
      detail.hidden = !open;
      row.querySelectorAll('[data-task-expand]').forEach(function (el) {
        el.setAttribute('aria-expanded', open ? 'true' : 'false');
        el.classList.toggle('is-open', open);
      });
    }

    document.addEventListener('click', function (event) {
      var trigger = event.target.closest('[data-task-expand]');
      if (!trigger) {
        return;
      }
      var row = trigger.closest('[data-task-id]');
      if (!row) {
        return;
      }
      var detail = row.querySelector('[data-task-detail]');
      if (!detail) {
        return;
      }
      var open = detail.hidden;
      setExpanded(row, open);
      var id = row.getAttribute('data-task-id');
      var list = readOpen().filter(function (x) {
        return x !== id;
      });
      if (open) {
        list.push(id);
      }
      writeOpen(list);
    });

    readOpen().forEach(function (id) {
      document.querySelectorAll('[data-task-id="' + id + '"]').forEach(function (row) {
        setExpanded(row, true);
      });
    });

    document.querySelectorAll('[data-step-toggle]').forEach(function (form) {
      var checkbox = form.querySelector('input[type="checkbox"]');
      if (!checkbox) {
        return;
      }
      checkbox.addEventListener('change', function () {
        fetch(form.action || appIndex(), {
          method: 'POST',
          body: new FormData(form),
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          credentials: 'same-origin',
        })
          .then(function (res) {
            if (!res.ok) {
              throw new Error('step toggle failed');
            }
            return res.json();
          })
          .then(function (data) {
            var li = form.closest('.task-step');
            if (li) {
              li.classList.toggle('is-done', !!data.is_done);
            }
            var row = form.closest('[data-task-id]');
            if (row) {
              var count = row.querySelector('[data-steps-count]');
              if (count && typeof data.steps_done !== 'undefined') {
                count.textContent = data.steps_done + '/' + data.steps_total;
              }
            }
          })
          .catch(function () {
            checkbox.checked = !checkbox.checked;
            showToast('No se pudo actualizar el paso.', true);
          });
      });
    });
  }

  function initRuleModals() {
    document.querySelectorAll('[data-edit-rule-category]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dialog = document.getElementById('ruleCategoryEditModal');
        var form = document.getElementById('ruleCategoryEditForm');
        var nameInput = document.getElementById('ruleCategoryEditName');
        if (!dialog || !form) {
          return;
        }
        setFormRoute(form, '/rules/categories/' + (btn.getAttribute('data-id') || '0'));
        if (nameInput) {
          nameInput.value = btn.getAttribute('data-name') || '';
        }
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
      });
    });

    document.querySelectorAll('[data-edit-rule]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dialog = document.getElementById('ruleEditModal');
        var form = document.getElementById('ruleEditForm');
        var titleInput = document.getElementById('ruleEditTitle');
        var bodyInput = document.getElementById('ruleEditBody');
        if (!dialog || !form) {
          return;
        }
        setFormRoute(form, '/rules/' + (btn.getAttribute('data-id') || '0'));
        if (titleInput) {
          titleInput.value = btn.getAttribute('data-title') || '';
        }
        if (bodyInput) {
          bodyInput.value = btn.getAttribute('data-body') || '';
        }
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
      });
    });
  }

  function initHabitTrackingFields() {
    var mode = document.getElementById('habitTrackingMode');
    var unitsFields = document.getElementById('habitUnitsFields');
    if (!mode || !unitsFields) {
      return;
    }
    var sync = function () {
      unitsFields.hidden = mode.value !== 'units';
    };
    mode.addEventListener('change', sync);
    sync();
  }

  function initBookModal() {
    var dialog = document.getElementById('bookModal');
    var form = document.getElementById('bookForm');
    var route = document.getElementById('bookRoute');
    var titleEl = document.getElementById('bookModalTitle');
    var submitEl = document.getElementById('bookSubmit');
    if (!dialog || !form || !route) {
      return;
    }

    var defaultYear = dialog.getAttribute('data-default-year') || String(new Date().getFullYear());

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) {
        el.value = value == null ? '' : String(value);
      }
    }

    function resetCreate() {
      route.value = '/books';
      setFormRoute(form, '/books');
      if (titleEl) {
        titleEl.textContent = 'Nuevo libro';
      }
      if (submitEl) {
        submitEl.textContent = 'Guardar';
      }
      form.reset();
      route.value = '/books';
      setField('bookYear', defaultYear);
      setField('bookPagesRead', '0');
      setField('bookStatus', 'planned');
    }

    function fillEdit(source) {
      var id = source.getAttribute('data-id') || '';
      route.value = '/books/' + id;
      setFormRoute(form, '/books/' + id);
      if (titleEl) {
        titleEl.textContent = 'Editar libro';
      }
      if (submitEl) {
        submitEl.textContent = 'Guardar cambios';
      }
      setField('bookTitle', source.getAttribute('data-title'));
      setField('bookYear', source.getAttribute('data-year') || defaultYear);
      setField('bookPlannedMonth', source.getAttribute('data-planned-month') || '');
      setField('bookStatus', source.getAttribute('data-status') || 'planned');
      setField('bookFinishedAt', source.getAttribute('data-finished-at') || '');
      setField('bookPages', source.getAttribute('data-pages') || '');
      setField('bookPagesRead', source.getAttribute('data-pages-read') || '0');
      setField('bookGoodreads', source.getAttribute('data-goodreads') || '');
      setField('bookNotes', source.getAttribute('data-notes') || '');
    }

    document.querySelectorAll('[data-open-modal="bookModal"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        resetCreate();
      });
    });

    document.querySelectorAll('[data-edit-book]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        fillEdit(btn);
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
      });
    });
  }

  function showToast(message, isError) {
    var existing = document.querySelector('.lq-toast');
    if (existing) {
      existing.remove();
    }
    var el = document.createElement('div');
    el.className = 'flash ' + (isError ? 'flash-error' : 'flash-success') + ' lq-toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.appendChild(el);
    window.setTimeout(function () {
      if (el.parentNode) {
        el.remove();
      }
    }, 4500);
  }

  /**
   * Guardado fiable de modales / data-lq-save:
   * POST a index.php con r en el body → JSON → location.replace.
   */
  function initLqSaveForms() {
    document.addEventListener('invalid', function (event) {
      var el = event.target;
      if (!el || !el.form) {
        return;
      }
      if (!el.form.hasAttribute('data-lq-save') && !el.form.closest('dialog.modal')) {
        return;
      }
      event.preventDefault();
      showToast('Revisá los campos: hay un valor inválido (' + (el.name || el.id || 'campo') + ').', true);
      try {
        el.focus();
      } catch (e) {
        /* ignore */
      }
    }, true);

    document.addEventListener('submit', function (event) {
      var form = event.target;
      if (!form || form.tagName !== 'FORM') {
        return;
      }
      if (event.defaultPrevented) {
        return;
      }
      if ((form.getAttribute('method') || 'get').toLowerCase() !== 'post') {
        return;
      }
      if (form.hasAttribute('data-habit-toggle') || form.hasAttribute('data-no-lq-save')) {
        return;
      }
      var formId = form.id || '';
      if (/ToggleForm$|UnitsForm$/.test(formId)) {
        return;
      }

      var shouldHandle = form.hasAttribute('data-lq-save') || !!form.closest('dialog.modal');
      if (!shouldHandle) {
        return;
      }

      var rInput = form.querySelector('input[name="r"]');
      if (!rInput || !String(rInput.value || '').trim()) {
        showToast('No se pudo guardar: falta la ruta del formulario.', true);
        event.preventDefault();
        return;
      }

      if (String(rInput.value).indexOf('/goals/0') === 0 && form.id === 'goalEditForm') {
        showToast('No se pudo guardar: objetivo sin ID. Cerrá el modal y abrilo de nuevo.', true);
        event.preventDefault();
        return;
      }

      event.preventDefault();
      form.action = appIndex();

      var btn = event.submitter;
      var prevLabel = null;
      if (btn && btn.tagName === 'BUTTON') {
        prevLabel = btn.textContent;
        btn.textContent = /eliminar|archivar/i.test(prevLabel || '') ? '…' : 'Guardando…';
      }

      var body = new FormData(form);
      if (btn && btn.name) {
        body.append(btn.name, btn.value || '');
      }

      fetch(appIndex(), {
        method: 'POST',
        body: body,
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      })
        .then(function (res) {
          var ct = res.headers.get('content-type') || '';
          if (ct.indexOf('application/json') !== -1) {
            return res.json().then(function (data) {
              return { kind: 'json', ok: res.ok, data: data, url: res.url };
            });
          }
          return { kind: 'html', ok: res.ok, url: res.url, status: res.status };
        })
        .then(function (result) {
          var dialog = form.closest('dialog');
          if (result.kind === 'json' && result.data) {
            if (result.data.ok === false || result.data.error) {
              if (btn && prevLabel !== null) {
                btn.textContent = prevLabel;
              }
              showToast(result.data.error || 'No se pudo guardar.', true);
              return;
            }
            if (result.data.redirect) {
              if (dialog && dialog.open) {
                try {
                  dialog.close();
                } catch (e) {
                  /* ignore */
                }
              }
              if (result.data.message) {
                showToast(result.data.message, false);
              }
              if (typeof window.__lqSaveScroll === 'function') {
                var focusId = null;
                var focusKind = null;
                var rv = rInput ? String(rInput.value || '') : '';
                var hm = rv.match(/^\/(?:horizon|goals|habits)\/(\d+)/);
                if (hm) {
                  focusId = hm[1];
                  focusKind = rv.indexOf('/horizon/') === 0 ? 'horizon' : (rv.indexOf('/habits/') === 0 ? 'habit' : 'goal');
                }
                // Guardar path del destino del redirect para que coincida al recargar.
                var y = window.scrollY || document.documentElement.scrollTop || 0;
                var destPath = pageKeyFromUrl(result.data.redirect);
                try {
                  sessionStorage.setItem('lq:scroll', JSON.stringify({
                    path: destPath || (location.pathname + location.search),
                    y: y,
                    t: Date.now(),
                    focusId: focusId,
                    focusKind: focusKind,
                  }));
                } catch (e) {
                  window.__lqSaveScroll(focusId ? { focusId: focusId, focusKind: focusKind } : {});
                }
              }
              window.location.replace(result.data.redirect);
              return;
            }
          }
          if (result.kind === 'html' && result.url && /r=%2Flogin|r=\/login|[?&]r=\/login/.test(result.url)) {
            if (btn && prevLabel !== null) {
              btn.textContent = prevLabel;
            }
            showToast('Sesión expirada. Volvé a iniciar sesión.', true);
            window.location.replace(result.url);
            return;
          }
          if (result.url && result.ok) {
            window.location.replace(result.url);
            return;
          }
          if (btn && prevLabel !== null) {
            btn.textContent = prevLabel;
          }
          showToast('No se pudo guardar (respuesta inesperada).', true);
        })
        .catch(function () {
          if (btn && prevLabel !== null) {
            btn.textContent = prevLabel;
          }
          showToast('Error de red al guardar. Probá de nuevo.', true);
        });
    });
  }

  function initSortableTables() {
    document.querySelectorAll('[data-sortable]').forEach(function (table) {
      var head = table.querySelector('.goal-table-head, .archive-table-head');
      if (!head) {
        return;
      }
      head.querySelectorAll('.sort-btn[data-sort]').forEach(function (btn) {
        btn.addEventListener('click', function (event) {
          event.preventDefault();
          event.stopPropagation();
          var key = btn.getAttribute('data-sort') || '';
          if (!key) {
            return;
          }
          var type = btn.getAttribute('data-sort-type') || 'text';
          var prev = table.getAttribute('data-sort-key');
          var dir = table.getAttribute('data-sort-dir') === 'asc' ? 'desc' : 'asc';
          if (prev !== key) {
            dir = type === 'number' || type === 'date' ? 'desc' : 'asc';
          }
          table.setAttribute('data-sort-key', key);
          table.setAttribute('data-sort-dir', dir);

          head.querySelectorAll('.sort-btn').forEach(function (other) {
            other.removeAttribute('aria-sort');
            other.classList.remove('is-asc', 'is-desc');
          });
          btn.setAttribute('aria-sort', dir === 'asc' ? 'ascending' : 'descending');
          btn.classList.add(dir === 'asc' ? 'is-asc' : 'is-desc');

          var rows = Array.prototype.slice.call(table.children).filter(function (el) {
            return el !== head && (el.classList.contains('goal-row') || el.classList.contains('archive-row'));
          });

          rows.sort(function (a, b) {
            var av = a.getAttribute('data-sort-' + key);
            var bv = b.getAttribute('data-sort-' + key);
            if (av == null) {
              av = '';
            }
            if (bv == null) {
              bv = '';
            }
            var cmp = 0;
            if (type === 'number') {
              cmp = (parseFloat(av) || 0) - (parseFloat(bv) || 0);
            } else if (type === 'date') {
              var ad = av || '9999-99-99';
              var bd = bv || '9999-99-99';
              cmp = ad < bd ? -1 : ad > bd ? 1 : 0;
            } else {
              cmp = String(av).localeCompare(String(bv), 'es', { sensitivity: 'base', numeric: true });
            }
            return dir === 'asc' ? cmp : -cmp;
          });

          rows.forEach(function (row) {
            table.appendChild(row);
          });
        });
      });
    });
  }

  function initMilestoneModal() {
    var dialog = document.getElementById('milestoneModal');
    var form = document.getElementById('milestoneForm');
    var route = document.getElementById('milestoneRoute');
    if (!dialog || !form || !route) {
      return;
    }
    document.querySelectorAll('[data-open-modal="milestoneModal"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        route.value = '/milestones';
        setFormRoute(form, '/milestones');
        var titleEl = document.getElementById('milestoneModalTitle');
        if (titleEl) {
          titleEl.textContent = 'Nuevo hito';
        }
        var title = document.getElementById('milestoneTitle');
        var date = document.getElementById('milestoneDate');
        var notes = document.getElementById('milestoneNotes');
        if (title) {
          title.value = '';
        }
        if (date && !date.value) {
          date.value = new Date().toISOString().slice(0, 10);
        }
        if (notes) {
          notes.value = '';
        }
      });
    });
    document.querySelectorAll('[data-edit-milestone]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id') || '0';
        route.value = '/milestones/' + id;
        setFormRoute(form, '/milestones/' + id);
        var titleEl = document.getElementById('milestoneModalTitle');
        if (titleEl) {
          titleEl.textContent = 'Editar hito';
        }
        var title = document.getElementById('milestoneTitle');
        var date = document.getElementById('milestoneDate');
        var notes = document.getElementById('milestoneNotes');
        if (title) {
          title.value = btn.getAttribute('data-title') || '';
        }
        if (date) {
          date.value = btn.getAttribute('data-date') || '';
        }
        if (notes) {
          notes.value = btn.getAttribute('data-notes') || '';
        }
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
      });
    });
  }

  function initMilestoneBlock() {
    var dialog = document.getElementById('milestoneBlockModal');
    if (!dialog || typeof dialog.showModal !== 'function') {
      return;
    }
    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
    });
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) {
        event.preventDefault();
        event.stopPropagation();
      }
    });
    try {
      dialog.showModal();
    } catch (err) {
      // ignore
    }
  }

  function initModals() {
    document.querySelectorAll('[data-open-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open-modal');
        var dialog = id ? document.getElementById(id) : null;
        if (dialog && typeof dialog.showModal === 'function') {
          dialog.showModal();
        }
      });
    });

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dialog = btn.closest('dialog');
        if (dialog) {
          dialog.close();
        }
      });
    });
  }

  function initScrollTop() {
    const btn = document.getElementById('scrollTopBtn');
    if (!btn) {
      return;
    }
    const sync = function () {
      const show = window.scrollY > 240;
      btn.hidden = !show;
      btn.classList.toggle('is-visible', show);
    };
    window.addEventListener('scroll', sync, { passive: true });
    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    sync();
  }

  /**
   * Guarda la posición de scroll antes de un submit y la restaura al volver
   * a la misma vista, para no perder el lugar al editar un objetivo, hábito u horizonte.
   */
  function initScrollMemory() {
    const KEY = 'lq:scroll';
    const MAX_AGE = 30000;

    const pageKey = function (href) {
      return pageKeyFromUrl(href);
    };

    const read = function () {
      try {
        return JSON.parse(sessionStorage.getItem(KEY) || 'null');
      } catch (e) {
        return null;
      }
    };

    const write = function (extra) {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const payload = Object.assign({ path: pageKey(), y: y, t: Date.now() }, extra || {});
      try {
        sessionStorage.setItem(KEY, JSON.stringify(payload));
      } catch (e) {
        /* sessionStorage bloqueado */
      }
      return payload;
    };

    window.__lqSaveScroll = write;

    document.addEventListener('submit', function (event) {
      const form = event.target;
      if (!form || form.hasAttribute('data-reset-scroll')) {
        return;
      }
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      if (y < 40 && !form.closest('dialog.modal')) {
        return;
      }
      var focusId = null;
      var rInput = form.querySelector('input[name="r"]');
      var rVal = rInput ? String(rInput.value || '') : '';
      var m = rVal.match(/^\/(?:horizon|goals|habits)\/(\d+)/);
      if (m) {
        focusId = m[1];
      }
      write(focusId ? { focusId: focusId, focusKind: rVal.indexOf('/horizon/') === 0 ? 'horizon' : (rVal.indexOf('/habits/') === 0 ? 'habit' : 'goal') } : {});
    }, true);

    const saved = read();
    try {
      sessionStorage.removeItem(KEY);
    } catch (e) {
      /* ignorado */
    }
    if (!saved || saved.path !== pageKey() || Date.now() - saved.t > MAX_AGE) {
      return;
    }

    const restore = function () {
      if (saved.focusId) {
        var selector =
          saved.focusKind === 'horizon'
            ? '[data-edit-horizon][data-id="' + saved.focusId + '"]'
            : saved.focusKind === 'habit'
              ? '[data-habit-id="' + saved.focusId + '"], [data-id="' + saved.focusId + '"]'
              : '[data-edit-goal][data-id="' + saved.focusId + '"]';
        var el = document.querySelector(selector);
        if (el) {
          el.scrollIntoView({ block: 'center' });
          el.classList.add('is-scroll-focus');
          window.setTimeout(function () {
            el.classList.remove('is-scroll-focus');
          }, 1600);
          return;
        }
      }
      window.scrollTo(0, saved.y || 0);
    };
    requestAnimationFrame(restore);
    window.addEventListener('load', restore, { once: true });
    window.setTimeout(restore, 120);
  }

  function initHorario() {
    var board = document.getElementById('horarioBoard');
    var dialog = document.getElementById('horarioModal');
    var form = document.getElementById('horarioForm');
    if (!board || !dialog || !form) {
      return;
    }

    var dayStart = Number(board.dataset.dayStart) || 360;
    var dayEnd = Number(board.dataset.dayEnd) || 1440;
    var snap = Number(board.dataset.snap) || 60;
    var titleInput = document.getElementById('horarioTitle');
    var notesInput = document.getElementById('horarioNotes');
    var dayInput = document.getElementById('horarioWeekday');
    var startInput = document.getElementById('horarioStart');
    var endInput = document.getElementById('horarioEnd');
    var routeInput = document.getElementById('horarioRoute');
    var errorEl = document.getElementById('horarioError');
    var deleteBtn = document.getElementById('horarioDelete');
    var heading = document.getElementById('horarioModalTitle');
    var editingId = 0;

    function hourPx() {
      var col = board.querySelector('.horario-col.is-selected') || board.querySelector('.horario-col');
      var hours = (dayEnd - dayStart) / 60;
      if (!col || hours < 1) {
        return 40;
      }
      var height = col.getBoundingClientRect().height;
      return height > 0 ? height / hours : 40;
    }

    function minutesToTop(minute) {
      return ((minute - dayStart) / 60) * hourPx();
    }

    function snapMinute(minute) {
      return Math.round(minute / snap) * snap;
    }

    function showError(message) {
      if (!errorEl) {
        return;
      }
      errorEl.hidden = !message;
      errorEl.textContent = message || '';
    }

    function layoutColumn(col) {
      if (!col) {
        return;
      }
      var blocks = Array.prototype.slice.call(col.querySelectorAll('.horario-block'));
      blocks.sort(function (a, b) {
        var byStart = Number(a.dataset.start) - Number(b.dataset.start);
        return byStart || Number(a.dataset.id) - Number(b.dataset.id);
      });
      var laneEnds = [];
      blocks.forEach(function (block) {
        var start = Number(block.dataset.start);
        var lane = 0;
        while (laneEnds[lane] !== undefined && laneEnds[lane] > start) {
          lane++;
        }
        laneEnds[lane] = Number(block.dataset.end);
        block.dataset.lane = String(lane);
      });
      blocks.forEach(function (block) {
        var start = Number(block.dataset.start);
        var end = Number(block.dataset.end);
        var max = Number(block.dataset.lane);
        blocks.forEach(function (other) {
          var os = Number(other.dataset.start);
          var oe = Number(other.dataset.end);
          if (start < oe && os < end) {
            max = Math.max(max, Number(other.dataset.lane));
          }
        });
        var lanes = max + 1;
        var lane = Number(block.dataset.lane);
        block.dataset.lanes = String(lanes);
        var height = Math.max(18, minutesToTop(end) - minutesToTop(start) - 3);
        block.style.top = minutesToTop(start) + 'px';
        block.style.height = height + 'px';
        block.style.left = 'calc(' + lane + ' * (100% / ' + lanes + ') + 4px)';
        block.style.width = 'calc(100% / ' + lanes + ' - 8px)';
        block.classList.toggle('is-compact', height < 26);
        block.classList.toggle('is-snug', height < 40);
      });
    }

    function layoutAll() {
      board.querySelectorAll('.horario-col').forEach(layoutColumn);
    }

    function paintBlock(el, block) {
      el.dataset.id = String(block.id);
      el.dataset.title = block.title || '';
      el.dataset.notes = block.notes || '';
      el.dataset.weekday = String(block.weekday);
      el.dataset.series = String(block.series_id || block.id || '');
      el.dataset.start = String(block.start_minute);
      el.dataset.end = String(block.end_minute);
      el.dataset.startLabel = block.start_label || '';
      el.dataset.endLabel = block.end_label || '';
      el.setAttribute('data-color', block.color || 'lavender');
      var strong = el.querySelector('strong');
      var time = el.querySelector('.horario-time');
      if (strong) {
        strong.textContent = block.title || '';
      }
      if (time) {
        time.textContent = (block.start_label || '') + ' – ' + (block.end_label || '');
      }
      var note = el.querySelector('.horario-note');
      if (note) {
        note.textContent = block.notes || '';
      }
    }

    function makeBlock(block) {
      var el = document.createElement('article');
      el.className = 'horario-block';
      el.innerHTML = '<strong></strong><span class="horario-time"></span><em class="horario-note"></em><i class="horario-resize" data-resize aria-hidden="true"></i>';
      paintBlock(el, block);
      bindBlock(el);
      return el;
    }

    function columnFor(weekday) {
      return board.querySelector('.horario-col[data-weekday="' + weekday + '"]');
    }

    function placeBlock(block) {
      var existing = board.querySelector('.horario-block[data-id="' + block.id + '"]');
      var previous = existing ? existing.parentElement : null;
      var col = columnFor(block.weekday);
      if (!col) {
        return;
      }
      var el = existing || makeBlock(block);
      paintBlock(el, block);
      if (el.parentElement !== col) {
        col.appendChild(el);
      }
      layoutColumn(col);
      if (previous && previous !== col) {
        layoutColumn(previous);
      }
    }

    function setColor(color) {
      var radio = form.querySelector('input[name="color"][value="' + color + '"]');
      if (radio) {
        radio.checked = true;
      }
    }

    function horarioHasTitle(dow, titleKey, skipId) {
      var col = columnFor(dow);
      if (!col || !titleKey) {
        return false;
      }
      var found = false;
      col.querySelectorAll('.horario-block').forEach(function (block) {
        if (skipId && String(block.dataset.id) === String(skipId)) {
          return;
        }
        if (normalizeTitleKey(block.dataset.title) === titleKey) {
          found = true;
        }
      });
      return found;
    }

    function syncHorarioRepeat(resetChecks) {
      var origin = Number(dayInput && dayInput.value);
      var titleKey = normalizeTitleKey(titleInput ? titleInput.value : '');
      form.querySelectorAll('input[name="repeat_days[]"]').forEach(function (cb) {
        var label = cb.closest('.task-repeat-chip');
        var dow = Number(cb.value);
        var isOrigin = dow === origin;
        var taken = !isOrigin && horarioHasTitle(dow, titleKey, editingId);
        var locked = isOrigin || taken;
        cb.disabled = locked;
        if (resetChecks || locked) {
          cb.checked = false;
        }
        if (label) {
          label.classList.toggle('is-disabled', locked);
          label.classList.toggle('is-today-day', isOrigin);
          if (isOrigin) {
            label.setAttribute('title', 'Ya está en este día');
          } else if (taken) {
            label.setAttribute('title', 'Ya existe este día');
          } else {
            label.removeAttribute('title');
          }
        }
      });
    }

    function openModal(opts) {
      opts = opts || {};
      editingId = opts.id ? Number(opts.id) : 0;
      if (routeInput) {
        routeInput.value = editingId ? '/horario/' + editingId : '/horario';
      }
      if (heading) {
        heading.textContent = editingId ? 'Editar bloque' : 'Nuevo bloque';
      }
      if (deleteBtn) {
        deleteBtn.hidden = !editingId;
      }
      if (titleInput) {
        titleInput.value = opts.title || '';
      }
      if (notesInput) {
        notesInput.value = opts.notes || '';
      }
      if (dayInput) {
        dayInput.value = String(opts.weekday || dayInput.value || '1');
      }
      if (startInput) {
        startInput.value = String(opts.start || dayStart + 120);
      }
      if (endInput) {
        endInput.value = String(opts.end || Number(startInput && startInput.value) + 60);
      }
      setColor(opts.color || 'lavender');
      showError('');
      syncHorarioRepeat(true);
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      }
      if (titleInput) {
        titleInput.focus();
      }
    }

    function seriesMates(seriesId, skipId) {
      if (!seriesId) {
        return [];
      }
      var mates = [];
      board.querySelectorAll('.horario-block').forEach(function (block) {
        if (String(block.dataset.series) === String(seriesId) && String(block.dataset.id) !== String(skipId)) {
          mates.push(block);
        }
      });
      return mates;
    }

    var scopeDialog = document.getElementById('horarioScope');
    var scopeText = document.getElementById('horarioScopeText');
    var scopeWait = null;

    function finishScope(value) {
      var wait = scopeWait;
      scopeWait = null;
      if (scopeDialog && scopeDialog.open) {
        scopeDialog.close();
      }
      if (wait) {
        wait(value);
      }
    }

    function askScope(text) {
      return new Promise(function (resolve) {
        if (!scopeDialog) {
          resolve('this');
          return;
        }
        if (scopeText) {
          scopeText.textContent = text;
        }
        scopeWait = resolve;
        scopeDialog.showModal();
      });
    }

    ['horarioScopeThis', 'horarioScopeAll', 'horarioScopeCancel', 'horarioScopeClose'].forEach(function (id) {
      var button = document.getElementById(id);
      if (!button) {
        return;
      }
      button.addEventListener('click', function () {
        if (id === 'horarioScopeThis') {
          finishScope('this');
        } else if (id === 'horarioScopeAll') {
          finishScope('all');
        } else {
          finishScope('');
        }
      });
    });
    if (scopeDialog) {
      scopeDialog.addEventListener('cancel', function (event) {
        event.preventDefault();
        finishScope('');
      });
    }

    function applyPayload(payload) {
      var list = payload.blocks && payload.blocks.length ? payload.blocks : [];
      if (!list.length && payload.block) {
        list = [payload.block];
      }
      var seen = {};
      list.forEach(function (block) {
        if (!block || seen[block.id]) {
          return;
        }
        seen[block.id] = true;
        placeBlock(block);
      });
    }

    function postForm(action, body) {
      return fetch(form.action, {
        method: 'POST',
        body: body,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
      }).then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok || !data.ok) {
            throw new Error((data && data.error) || 'No se pudo guardar.');
          }
          return data;
        });
      });
    }

    function revertMove(blockEl, previous) {
      blockEl.dataset.weekday = previous.weekday;
      blockEl.dataset.start = previous.start;
      blockEl.dataset.end = previous.end;
      if (previous.parent) {
        previous.parent.appendChild(blockEl);
      }
      var time = blockEl.querySelector('.horario-time');
      if (time && blockEl.dataset.startLabel) {
        blockEl.dataset.startLabel = labelFromMinute(Number(previous.start));
        blockEl.dataset.endLabel = labelFromMinute(Number(previous.end));
        time.textContent = blockEl.dataset.startLabel + ' – ' + blockEl.dataset.endLabel;
      }
      layoutColumn(previous.parent);
      layoutColumn(blockEl.parentElement);
    }

    function labelFromMinute(minute) {
      if (minute >= 24 * 60) {
        return '00:00';
      }
      var h = Math.floor(minute / 60);
      var m = minute % 60;
      return h + ':' + (m < 10 ? '0' : '') + m;
    }

    function saveMove(blockEl, previous) {
      var data = new FormData();
      var token = form.querySelector('input[name="_csrf"]');
      data.append('_csrf', token ? token.value : '');
      data.append('r', '/horario/' + blockEl.dataset.id);
      data.append('title', blockEl.dataset.title || '');
      data.append('notes', blockEl.dataset.notes || '');
      data.append('weekday', blockEl.dataset.weekday || '1');
      data.append('start_minute', blockEl.dataset.start || '0');
      data.append('end_minute', blockEl.dataset.end || '0');
      data.append('color', blockEl.getAttribute('data-color') || 'lavender');
      var mates = seriesMates(blockEl.dataset.series, blockEl.dataset.id);
      var timeChanged = String(previous.start) !== String(blockEl.dataset.start)
        || String(previous.end) !== String(blockEl.dataset.end);
      var decide = mates.length && timeChanged
        ? askScope('Cambiaste el horario de un bloque que está en otros días. ¿Aplicarlo solo a este o a todos?')
        : Promise.resolve('keep');
      decide.then(function (scope) {
        if (!scope) {
          revertMove(blockEl, previous);
          return null;
        }
        if (scope === 'this' || scope === 'all') {
          data.append('apply_scope', scope);
        }
        return postForm(form.action, data);
      }).then(function (payload) {
        if (!payload) {
          return;
        }
        applyPayload(payload);
        if (dayQuery.matches && payload.block && payload.block.weekday) {
          selectHorarioDay(payload.block.weekday);
        }
      }).catch(function () {
        revertMove(blockEl, previous);
      });
    }

    function bindBlock(blockEl) {
      blockEl.addEventListener('click', function (event) {
        if (event.target.closest('[data-resize]')) {
          return;
        }
        if (blockEl.dataset.dragged === '1') {
          blockEl.dataset.dragged = '0';
          return;
        }
        openModal({
          id: Number(blockEl.dataset.id),
          title: blockEl.dataset.title,
          notes: blockEl.dataset.notes,
          weekday: Number(blockEl.dataset.weekday),
          start: Number(blockEl.dataset.start),
          end: Number(blockEl.dataset.end),
          color: blockEl.getAttribute('data-color'),
        });
      });

      blockEl.addEventListener('pointerdown', function (event) {
        if (event.button !== undefined && event.button !== 0) {
          return;
        }
        var resizing = !!event.target.closest('[data-resize]');
        var originX = event.clientX;
        var originY = event.clientY;
        var start = Number(blockEl.dataset.start);
        var end = Number(blockEl.dataset.end);
        var duration = end - start;
        var originParent = blockEl.parentElement;
        var originWeekday = blockEl.dataset.weekday || '1';
        var moved = false;
        var grabY = event.clientY - blockEl.getBoundingClientRect().top;
        blockEl.setPointerCapture(event.pointerId);
        board.classList.add('is-interacting');
        blockEl.classList.add(resizing ? 'is-resizing' : 'is-dragging');

        function labelMinute(minute) {
          var h = Math.floor(minute / 60);
          var m = minute % 60;
          return h + ':' + (m < 10 ? '0' : '') + m;
        }

        function syncLabel() {
          var time = blockEl.querySelector('.horario-time');
          var from = labelMinute(Number(blockEl.dataset.start));
          var to = labelMinute(Number(blockEl.dataset.end));
          blockEl.dataset.startLabel = from;
          blockEl.dataset.endLabel = to;
          if (time) {
            time.textContent = from + ' – ' + to;
          }
        }

        function onMove(ev) {
          if (Math.abs(ev.clientX - originX) + Math.abs(ev.clientY - originY) > 4) {
            moved = true;
          }
          if (!moved) {
            return;
          }
          var current = blockEl.parentElement || originParent;
          if (!resizing) {
            var target = current;
            board.querySelectorAll('.horario-col').forEach(function (col) {
              var rect = col.getBoundingClientRect();
              if (ev.clientX >= rect.left && ev.clientX <= rect.right) {
                target = col;
              }
            });
            if (target && target !== current) {
              target.appendChild(blockEl);
              current = target;
              blockEl.dataset.weekday = target.dataset.weekday || blockEl.dataset.weekday;
            }
          }
          var rect = current.getBoundingClientRect();
          if (resizing) {
            var rawEnd = start + ((ev.clientY - rect.top - minutesToTop(start)) / hourPx()) * 60;
            var nextEnd = snapMinute(rawEnd);
            if (nextEnd < start + snap) {
              nextEnd = start + snap;
            }
            if (nextEnd > dayEnd) {
              nextEnd = dayEnd;
            }
            blockEl.dataset.end = String(nextEnd);
            blockEl.style.top = minutesToTop(start) + 'px';
            blockEl.style.height = Math.max(18, minutesToTop(nextEnd) - minutesToTop(start) - 3) + 'px';
          } else {
            var rawStart = dayStart + ((ev.clientY - rect.top - grabY) / hourPx()) * 60;
            var nextStart = snapMinute(rawStart);
            if (nextStart < dayStart) {
              nextStart = dayStart;
            }
            if (nextStart + duration > dayEnd) {
              nextStart = dayEnd - duration;
            }
            blockEl.dataset.start = String(nextStart);
            blockEl.dataset.end = String(nextStart + duration);
            blockEl.style.top = minutesToTop(nextStart) + 'px';
            blockEl.style.height = Math.max(18, (duration / 60) * hourPx() - 3) + 'px';
            blockEl.style.left = '4px';
            blockEl.style.width = 'calc(100% - 8px)';
          }
          syncLabel();
        }

        function onUp() {
          blockEl.removeEventListener('pointermove', onMove);
          blockEl.removeEventListener('pointerup', onUp);
          blockEl.removeEventListener('pointercancel', onUp);
          board.classList.remove('is-interacting');
          blockEl.classList.remove('is-dragging', 'is-resizing');
          var current = blockEl.parentElement;
          if (!moved) {
            layoutColumn(current);
            return;
          }
          blockEl.dataset.dragged = '1';
          var samePlace = String(start) === blockEl.dataset.start
            && String(end) === blockEl.dataset.end
            && current === originParent;
          if (samePlace) {
            layoutColumn(current);
            return;
          }
          saveMove(blockEl, {
            weekday: originWeekday,
            start: String(start),
            end: String(end),
            parent: originParent,
          });
        }

        blockEl.addEventListener('pointermove', onMove);
        blockEl.addEventListener('pointerup', onUp);
        blockEl.addEventListener('pointercancel', onUp);
      });
    }

    board.querySelectorAll('.horario-block').forEach(bindBlock);
    layoutAll();

    var daySwitch = document.getElementById('horarioDaySwitch');
    var dayQuery = window.matchMedia('(max-width: 860px)');
    var swipe = null;

    function visibleWeekday() {
      var selected = board.querySelector('.horario-col.is-selected');
      if (selected) {
        return selected.dataset.weekday || '1';
      }
      var todayCol = board.querySelector('.horario-col.is-today');
      return (todayCol && todayCol.dataset.weekday) || '1';
    }

    function selectHorarioDay(weekday) {
      var day = String(weekday || '1');
      board.querySelectorAll('.horario-col').forEach(function (col) {
        col.classList.toggle('is-selected', col.dataset.weekday === day);
      });
      if (daySwitch) {
        daySwitch.querySelectorAll('button').forEach(function (btn) {
          var on = btn.dataset.weekday === day;
          btn.classList.toggle('is-active', on);
          btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }
      try {
        sessionStorage.setItem('lq-horario-day', day);
      } catch (err) {
        void err;
      }
      layoutAll();
    }

    function syncDayMode() {
      if (!dayQuery.matches) {
        layoutAll();
        return;
      }
      var saved = '';
      try {
        saved = sessionStorage.getItem('lq-horario-day') || '';
      } catch (err) {
        void err;
      }
      selectHorarioDay(saved || visibleWeekday());
    }

    if (daySwitch) {
      daySwitch.addEventListener('click', function (event) {
        var btn = event.target.closest('button');
        if (!btn) {
          return;
        }
        selectHorarioDay(btn.dataset.weekday);
      });
    }

    board.addEventListener('pointerdown', function (event) {
      if (!dayQuery.matches || event.target.closest('.horario-block')) {
        swipe = null;
        return;
      }
      swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });

    board.addEventListener('pointerup', function (event) {
      if (!swipe || swipe.id !== event.pointerId) {
        return;
      }
      var dx = event.clientX - swipe.x;
      var dy = event.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) {
        return;
      }
      board.dataset.skipClick = '1';
      var day = Number(visibleWeekday());
      selectHorarioDay(dx < 0 ? (day % 7) + 1 : ((day + 5) % 7) + 1);
    });

    if (dayQuery.addEventListener) {
      dayQuery.addEventListener('change', syncDayMode);
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(syncDayMode);
    });
    window.addEventListener('resize', syncDayMode);

    board.querySelectorAll('.horario-col').forEach(function (col) {
      col.addEventListener('click', function (event) {
        if (event.target.closest('.horario-block')) {
          return;
        }
        if (board.dataset.skipClick === '1') {
          board.dataset.skipClick = '0';
          return;
        }
        var y = event.clientY - col.getBoundingClientRect().top;
        var start = snapMinute(dayStart + (y / hourPx()) * 60);
        if (start < dayStart) {
          start = dayStart;
        }
        if (start > dayEnd - snap) {
          start = dayEnd - snap;
        }
        var end = Math.min(dayEnd, start + 60);
        if (end - start < snap) {
          end = Math.min(dayEnd, start + snap);
        }
        openModal({
          weekday: Number(col.dataset.weekday),
          start: start,
          end: end,
        });
      });
    });

    function exportHorarioImage() {
      layoutAll();
      var dayNames = [];
      board.querySelectorAll('.horario-day-name').forEach(function (el) {
        var name = el.querySelector('span');
        dayNames.push(name ? name.textContent.trim() : '');
      });
      var hours = (dayEnd - dayStart) / 60;
      var hourH = 78;
      var headH = 54;
      var gutter = 78;
      var colW = 220;
      var margin = 32;
      var titleH = 42;
      var width = margin * 2 + gutter + dayNames.length * colW;
      var height = margin * 2 + titleH + headH + hours * hourH;
      var canvas = document.createElement('canvas');
      var scale = 2;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      var ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.scale(scale, scale);
      ctx.fillStyle = '#F7F7FB';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#FFFFFF';
      roundBox(ctx, margin - 12, margin + titleH - 8, width - (margin - 12) * 2, height - margin - titleH - 8, 18);
      ctx.fill();

      ctx.fillStyle = '#2E3142';
      ctx.font = '800 26px Manrope, sans-serif';
      ctx.fillText('Horario', margin, margin + 26);

      var textColor = window.getComputedStyle(document.body).color || '#2E3142';
      var mutedColor = '#73778C';
      var sampleTime = board.querySelector('.horario-time');
      if (sampleTime) {
        mutedColor = window.getComputedStyle(sampleTime).color || mutedColor;
      }

      var originX = margin;
      var originY = margin + titleH;
      var gridH = hours * hourH;

      dayNames.forEach(function (_, index) {
        var col = columnFor(index + 1);
        if (!col || !col.classList.contains('is-today')) {
          return;
        }
        var x = originX + gutter + index * colW;
        ctx.fillStyle = '#EEF0FF';
        ctx.fillRect(x, originY + headH, colW, gridH);
      });

      ctx.fillStyle = '#FBFBFE';
      ctx.fillRect(originX, originY, gutter, headH);
      dayNames.forEach(function (name, index) {
        var x = originX + gutter + index * colW;
        var isToday = board.querySelector('.horario-col[data-weekday="' + (index + 1) + '"]');
        isToday = isToday && isToday.classList.contains('is-today');
        ctx.fillStyle = isToday ? '#EEF0FF' : '#FFFFFF';
        ctx.fillRect(x, originY, colW, headH);
        ctx.fillStyle = textColor;
        ctx.font = '800 18px Manrope, sans-serif';
        ctx.textAlign = 'left';
        if (isToday) {
          var nameWidth = ctx.measureText(name).width;
          ctx.font = '700 11px Manrope, sans-serif';
          var pillWidth = ctx.measureText('hoy').width + 14;
          var rowWidth = nameWidth + 8 + pillWidth;
          var rowX = x + (colW - rowWidth) / 2;
          ctx.font = '800 18px Manrope, sans-serif';
          ctx.fillStyle = textColor;
          ctx.fillText(name, rowX, originY + 34);
          roundBox(ctx, rowX + nameWidth + 8, originY + 18, pillWidth, 18, 9);
          ctx.fillStyle = '#E8E9FF';
          ctx.fill();
          ctx.fillStyle = '#6B72D4';
          ctx.font = '700 11px Manrope, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('hoy', rowX + nameWidth + 8 + pillWidth / 2, originY + 31);
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(name, x + colW / 2, originY + 34);
        }
        ctx.textAlign = 'left';
      });

      for (var h = 0; h <= hours; h++) {
        var y = originY + headH + h * hourH;
        ctx.strokeStyle = '#E5E7F2';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(originX + gutter, y);
        ctx.lineTo(originX + gutter + dayNames.length * colW, y);
        ctx.stroke();
        if (h < hours) {
          ctx.strokeStyle = '#F0F1F8';
          ctx.beginPath();
          ctx.moveTo(originX + gutter, y + hourH / 2);
          ctx.lineTo(originX + gutter + dayNames.length * colW, y + hourH / 2);
          ctx.stroke();
        }
        var minute = dayStart + h * 60;
        var label = minute >= 24 * 60 ? '00:00' : Math.floor(minute / 60) + ':' + (minute % 60 < 10 ? '0' : '') + (minute % 60);
        ctx.fillStyle = '#73778C';
        ctx.font = '600 13px Manrope, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(label, originX + gutter - 10, h === hours ? y - 8 : y + 16);
        ctx.textAlign = 'left';
      }

      dayNames.forEach(function (_, index) {
        var x = originX + gutter + index * colW;
        ctx.strokeStyle = '#E5E7F2';
        ctx.beginPath();
        ctx.moveTo(x, originY);
        ctx.lineTo(x, originY + headH + gridH);
        ctx.stroke();
        var items = [];
        var col = columnFor(index + 1);
        if (!col) {
          return;
        }
        col.querySelectorAll('.horario-block').forEach(function (el) {
          var paint = window.getComputedStyle(el);
          var accent = '#C9B6E4';
          var shadowColors = String(paint.boxShadow || '').match(/rgba?\([^)]+\)/g);
          if (shadowColors && shadowColors.length) {
            accent = shadowColors[shadowColors.length - 1];
          }
          items.push({
            title: el.dataset.title || '',
            notes: el.dataset.notes || '',
            start: Number(el.dataset.start),
            end: Number(el.dataset.end),
            lane: Number(el.dataset.lane) || 0,
            lanes: Math.max(1, Number(el.dataset.lanes) || 1),
            from: el.dataset.startLabel || '',
            to: el.dataset.endLabel || '',
            bg: paint.backgroundColor,
            accent: accent
          });
        });
        items.sort(function (a, b) {
          return a.start - b.start;
        });
        items.forEach(function (item) {
          var top = originY + headH + ((item.start - dayStart) / 60) * hourH + 2;
          var blockH = Math.max(16, ((item.end - item.start) / 60) * hourH - 4);
          var laneW = colW / item.lanes;
          var left = x + item.lane * laneW + 4;
          var blockW = Math.max(12, laneW - 8);
          ctx.save();
          roundBox(ctx, left, top, blockW, blockH, 10);
          ctx.fillStyle = item.bg;
          ctx.fill();
          ctx.clip();
          ctx.fillStyle = item.accent;
          ctx.fillRect(left, top, 4, blockH);
          var textX = left + 10;
          var textMax = blockW - 16;
          var textY = top + 14;
          var textBottom = top + blockH - 4;
          ctx.fillStyle = textColor;
          ctx.font = '700 12px Manrope, sans-serif';
          ctx.textAlign = 'left';
          wrapLines(ctx, item.title, textMax).forEach(function (line) {
            if (textY > textBottom) {
              return;
            }
            ctx.fillText(line, textX, textY);
            textY += 14;
          });
          if (blockH >= 26 && item.from && textY <= textBottom) {
            ctx.fillStyle = mutedColor;
            ctx.font = '600 11px Manrope, sans-serif';
            ctx.fillText(item.from + ' – ' + item.to, textX, textY);
            textY += 13;
          }
          if (item.notes && blockH >= 40 && textY <= textBottom) {
            ctx.fillStyle = mutedColor;
            ctx.font = '500 11px Manrope, sans-serif';
            wrapLines(ctx, item.notes, textMax).forEach(function (line) {
              if (textY > textBottom) {
                return;
              }
              ctx.fillText(line, textX, textY);
              textY += 13;
            });
          }
          ctx.restore();
        });
      });

      canvas.toBlob(function (blob) {
        if (!blob) {
          return;
        }
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'horario.png';
        link.click();
        window.setTimeout(function () {
          URL.revokeObjectURL(link.href);
        }, 1500);
      }, 'image/png');
    }

    function roundBox(ctx, x, y, w, h, r) {
      var radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    function wrapLines(ctx, text, maxWidth) {
      var words = String(text || '').trim().split(/\s+/);
      var lines = [];
      var line = '';
      words.forEach(function (word) {
        if (!word) {
          return;
        }
        var next = line ? line + ' ' + word : word;
        if (line && ctx.measureText(next).width > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      });
      if (line) {
        lines.push(line);
      }
      return lines;
    }

    var addBtn = document.getElementById('horarioAdd');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        var todayCol = board.querySelector('.horario-col.is-today');
        var weekday = todayCol ? Number(todayCol.dataset.weekday) : 1;
        openModal({ weekday: weekday, start: 9 * 60, end: 10 * 60 });
      });
    }

    var exportBtn = document.getElementById('horarioExport');
    if (exportBtn) {
      exportBtn.addEventListener('click', exportHorarioImage);
    }

    if (dayInput) {
      dayInput.addEventListener('change', function () {
        syncHorarioRepeat(false);
      });
    }
    if (titleInput) {
      titleInput.addEventListener('input', function () {
        syncHorarioRepeat(false);
      });
    }

    if (startInput && endInput) {
      startInput.addEventListener('change', function () {
        if (Number(endInput.value) <= Number(startInput.value)) {
          endInput.value = String(Math.min(dayEnd, Number(startInput.value) + 60));
        }
      });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      event.stopPropagation();
      showError('');
      syncHorarioRepeat(false);
      if (Number(endInput.value) <= Number(startInput.value)) {
        showError('La hora de fin tiene que ser después de la de inicio.');
        return;
      }
      var body = new FormData(form);
      var origin = String(dayInput ? dayInput.value : '');
      body.delete('repeat_days[]');
      form.querySelectorAll('input[name="repeat_days[]"]').forEach(function (cb) {
        if (cb.checked && !cb.disabled && cb.value !== origin) {
          body.append('repeat_days[]', cb.value);
        }
      });
      var current = editingId ? board.querySelector('.horario-block[data-id="' + editingId + '"]') : null;
      var mates = current ? seriesMates(current.dataset.series, editingId) : [];
      var decide = mates.length
        ? askScope('Este bloque también está en otros días. ¿Aplicar el nombre, el horario y el color solo a este o a todos? Cada uno se queda en su día.')
        : Promise.resolve('keep');
      decide.then(function (scope) {
        if (!scope) {
          return null;
        }
        if (scope === 'this' || scope === 'all') {
          body.append('apply_scope', scope);
        }
        return postForm(form.action, body);
      }).then(function (payload) {
        if (!payload) {
          return;
        }
        applyPayload(payload);
        if (dayQuery.matches && payload.block && payload.block.weekday) {
          selectHorarioDay(payload.block.weekday);
        }
        dialog.close();
      }).catch(function (err) {
        showError(err.message || 'No se pudo guardar.');
      });
    });

    if (deleteBtn) {
      deleteBtn.addEventListener('click', function () {
        if (!editingId) {
          return;
        }
        var current = board.querySelector('.horario-block[data-id="' + editingId + '"]');
        var mates = current ? seriesMates(current.dataset.series, editingId) : [];
        var decide = mates.length
          ? askScope('¿Eliminar solo este bloque o también los de los otros días?')
          : (window.confirm('¿Eliminar este bloque del horario?') ? Promise.resolve('this') : Promise.resolve(''));
        decide.then(function (scope) {
          if (!scope) {
            return null;
          }
          var data = new FormData();
          var token = form.querySelector('input[name="_csrf"]');
          data.append('_csrf', token ? token.value : '');
          data.append('r', '/horario/' + editingId + '/delete');
          data.append('apply_scope', scope === 'all' ? 'all' : 'this');
          return postForm(form.action, data);
        }).then(function (payload) {
          if (!payload) {
            return;
          }
          var ids = payload.ids && payload.ids.length ? payload.ids : [editingId];
          var columns = [];
          ids.forEach(function (id) {
            var el = board.querySelector('.horario-block[data-id="' + id + '"]');
            if (!el) {
              return;
            }
            var col = el.parentElement;
            if (col && columns.indexOf(col) === -1) {
              columns.push(col);
            }
            el.remove();
          });
          columns.forEach(layoutColumn);
          dialog.close();
        }).catch(function (err) {
          showError(err.message || 'No se pudo eliminar.');
        });
      });
    }
  }

  function openWorkHabitTagModal(opts) {
    opts = opts || {};
    var dialog = document.getElementById('workHabitTagModal');
    var form = document.getElementById('workHabitTagForm');
    var route = document.getElementById('workHabitTagRoute');
    if (!dialog || !form || !route) {
      return;
    }
    var isEdit = !!opts.id;
    route.value = isEdit ? '/habits-laborales/tags/' + opts.id : '/habits-laborales/tags';
    setFormRoute(form, route.value);
    var heading = document.getElementById('workHabitTagModalTitle');
    var submit = document.getElementById('workHabitTagSubmit');
    if (heading) {
      heading.textContent = isEdit ? 'Editar etiqueta' : 'Nueva etiqueta';
    }
    if (submit) {
      submit.textContent = isEdit ? 'Guardar' : 'Crear etiqueta';
    }
    var deleteBtn = document.getElementById('workHabitTagDelete');
    var deleteForm = document.getElementById('workHabitTagDeleteForm');
    if (deleteBtn) {
      deleteBtn.hidden = !isEdit;
    }
    if (deleteForm && isEdit) {
      setFormRoute(deleteForm, '/habits-laborales/tags/' + opts.id + '/delete');
    }
    var name = document.getElementById('workHabitTagName');
    if (name) {
      name.value = opts.name || '';
    }
    var color = opts.color || 'lavender';
    var colorMatched = false;
    form.querySelectorAll('input[name="color"]').forEach(function (radio) {
      var on = radio.value === color;
      radio.checked = on;
      if (on) {
        colorMatched = true;
      }
    });
    if (!colorMatched) {
      var lavender = form.querySelector('input[name="color"][value="lavender"]');
      if (lavender) {
        lavender.checked = true;
      }
    }
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
    if (name) {
      name.focus();
    }
  }

  function initWorkHabitTags() {
    document.querySelectorAll('[data-open-work-tag-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWorkHabitTagModal();
      });
    });
    document.querySelectorAll('[data-edit-work-tag]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openWorkHabitTagModal({
          id: btn.getAttribute('data-id') || '',
          name: btn.getAttribute('data-name') || '',
          color: btn.getAttribute('data-color') || 'lavender',
        });
      });
    });
  }

  function initWorkHabitDrag() {
    var list = document.querySelector('.work-habit-list');
    if (!list || list.classList.contains('habits-locked')) {
      return;
    }
    var dragging = null;
    var snapshot = '';

    function tagOfRow(row) {
      var prev = row.previousElementSibling;
      while (prev) {
        if (prev.classList.contains('task-tag-divider')) {
          return prev.getAttribute('data-tag-id') || '0';
        }
        prev = prev.previousElementSibling;
      }
      return '0';
    }

    function currentItems() {
      var items = [];
      list.querySelectorAll('.habit-row[data-habit-id]').forEach(function (row) {
        items.push({
          id: parseInt(row.getAttribute('data-habit-id') || '0', 10),
          tag_id: parseInt(tagOfRow(row) || '0', 10),
        });
      });
      return items;
    }

    function renumberRows() {
      list.querySelectorAll('.habit-row[data-habit-id]').forEach(function (row, index) {
        var n = index + 1;
        var numEl = row.querySelector('.habit-num');
        if (numEl) {
          numEl.textContent = String(n);
        }
        row.setAttribute('data-color-group', String(Math.floor((n - 1) / 3) % 12));
        row.setAttribute('data-tag-id', tagOfRow(row));
        row.setAttribute('data-tag', tagOfRow(row));
      });
    }

    function saveItems() {
      var items = currentItems();
      var next = JSON.stringify(items);
      if (next === snapshot) {
        return;
      }
      renumberRows();
      var csrfInput = document.querySelector('input[name="_csrf"]');
      var body = new FormData();
      body.append('_csrf', csrfInput ? csrfInput.value : '');
      body.append('r', '/habits-laborales/reorder');
      body.append('items', next);
      fetch(appIndex(), {
        method: 'POST',
        body: body,
        credentials: 'same-origin',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      })
        .then(function (res) {
          return res.json();
        })
        .then(function (data) {
          if (!data || !data.ok) {
            showToast('No se pudo guardar el cambio.', true);
            return;
          }
          showToast('Hábito actualizado.', false);
        })
        .catch(function () {
          showToast('Error de red al mover el hábito.', true);
        });
    }

    function rowAfterY(y) {
      var nodes = Array.prototype.slice.call(
        list.querySelectorAll('.habit-row[data-habit-id]:not(.is-dragging), .task-tag-divider')
      );
      var closest = null;
      var closestOffset = -Infinity;
      nodes.forEach(function (node) {
        var box = node.getBoundingClientRect();
        var offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closestOffset) {
          closestOffset = offset;
          closest = node;
        }
      });
      return closest;
    }

    list.querySelectorAll('.habit-row[data-habit-id]').forEach(function (row) {
      var handle = row.querySelector('[data-drag-handle]');
      if (!handle) {
        return;
      }
      handle.addEventListener('mousedown', function () {
        row.draggable = true;
      });
      row.addEventListener('dragstart', function (event) {
        dragging = row;
        snapshot = JSON.stringify(currentItems());
        row.classList.add('is-dragging');
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = 'move';
          event.dataTransfer.setData('text/plain', row.getAttribute('data-habit-id') || '');
        }
      });
      row.addEventListener('dragend', function () {
        row.draggable = false;
        row.classList.remove('is-dragging');
        if (dragging === row) {
          dragging = null;
          saveItems();
        }
      });
    });

    list.addEventListener('dragover', function (event) {
      if (!dragging) {
        return;
      }
      event.preventDefault();
      var after = rowAfterY(event.clientY);
      if (after && after.classList.contains('task-tag-divider')) {
        after.after(dragging);
      } else if (after === null) {
        list.appendChild(dragging);
      } else if (after !== dragging) {
        list.insertBefore(dragging, after);
      }
    });
    list.addEventListener('drop', function (event) {
      if (dragging) {
        event.preventDefault();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initScrollMemory();
    initTheme();
    initThemeToggle();
    initHabitToggles();
    initHabitDaySelect();
    initWaterQty();
    initTaskToggles();
    initItemLinksFields();
    initItemLinkMenus();
    initWeeklyTaskModal();
    initRepeatDayGuards();
    initCharts();
    initSidebar();
    initSortableTables();
    initModals();
    initLqSaveForms();
    initBookModal();
    initGoalEditModal();
    initHorizonEditModal();
    initHabitEditModal();
    initHabitDragReorder();
    initWorkHabitTags();
    initWorkHabitDrag();
    initExerciseDragReorder();
    initExerciseRename();
    initTaskKindDrag();
    initRuleModals();
    initMilestoneModal();
    initMilestoneBlock();
    initTaskDetails();
    initHabitTrackingFields();
    initHorario();
    initScrollTop();
    void csrfToken;
  });
})();
