/* Mobetta Site Builder — editor logic */
(function () {
  'use strict';

  var R = window.SiteRenderer;
  var STORAGE_KEY = 'mobetta-site-builder-v1';
  var TEMPLATE_KEYS = ['lawn', 'restaurant', 'salon', 'handyman'];
  var MAX_SERVICES = 8;

  var $ = function (id) { return document.getElementById(id); };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- state ---------- */

  function loadDraft() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      if (TEMPLATE_KEYS.indexOf(data.template) === -1) return null;
      if (!data.business || typeof data.business !== 'object') return null;
      return R.normalize(data);
    } catch (err) {
      return null;
    }
  }

  var state = loadDraft() || R.sampleData('lawn');

  function saveDraft() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (err) { /* private mode */ }
  }

  /* ---------- toast ---------- */

  var toastTimer = null;
  function toast(message) {
    var el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  /* ---------- preview ---------- */

  var previewTimer = null;
  var previewFrame = $('preview');
  var previewPayload = null;

  function postPreview() {
    if (!previewPayload || !previewFrame.contentWindow) return;
    previewFrame.contentWindow.postMessage(
      { type: 'mobetta-site-preview', template: previewPayload.template, bodyHtml: previewPayload.bodyHtml },
      window.location.origin
    );
  }

  /* The preview frame is the same-origin preview.html page, so the site policy
     allows it. That page loads css/site.css and fills in the generated markup. */
  function renderPreview() {
    previewPayload = R.renderPreview(state);
    postPreview();
  }
  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 140);
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;
    if (e.data && e.data.type === 'mobetta-site-preview-ready') postPreview();
  });
  previewFrame.addEventListener('load', postPreview);

  /* ---------- template cards ---------- */

  function renderTemplateCards() {
    var grid = $('tplGrid');
    grid.innerHTML = TEMPLATE_KEYS.map(function (key) {
      var t = R.TEMPLATES[key];
      return '<button type="button" class="tpl' + (state.template === key ? ' on' : '') + '" data-tpl="' + key + '" aria-pressed="' + (state.template === key) + '">' +
        '<span class="tpl-sw sw-' + key + '"><i></i></span>' +
        '<strong>' + esc(t.label) + '</strong>' +
        '<small>' + esc(t.blurb) + '</small>' +
      '</button>';
    }).join('');
  }

  function chooseTemplate(key) {
    if (!R.TEMPLATES[key] || state.template === key) return;
    state = R.sampleData(key);
    saveDraft();
    fillForm();
    renderPreview();
    toast(R.TEMPLATES[key].label + ' template loaded with example content.');
  }

  /* ---------- business fields ---------- */

  var FIELDS = [
    ['fName', 'name'],
    ['fTagline', 'tagline'],
    ['fPhone', 'phone'],
    ['fEmail', 'email'],
    ['fAddress', 'address']
  ];

  function bindFields() {
    FIELDS.forEach(function (pair) {
      var input = $(pair[0]);
      input.value = state.business[pair[1]] || '';
      input.addEventListener('input', function () {
        state.business[pair[1]] = input.value;
        saveDraft();
        schedulePreview();
      });
    });
  }

  function syncFieldValues() {
    FIELDS.forEach(function (pair) {
      $(pair[0]).value = state.business[pair[1]] || '';
    });
  }

  /* ---------- services ---------- */

  function renderServices() {
    var list = $('servicesList');
    list.innerHTML = state.services.map(function (s, i) {
      return '<div class="svc-edit" data-i="' + i + '">' +
        '<div class="svc-top">' +
          '<input type="text" data-k="name" maxlength="70" placeholder="Service name" aria-label="Service ' + (i + 1) + ' name" value="' + esc(s.name) + '">' +
          '<button type="button" class="iconbtn" data-act="remove" aria-label="Remove service ' + (i + 1) + '" title="Remove">\u00D7</button>' +
        '</div>' +
        '<input type="text" data-k="desc" maxlength="180" placeholder="One short sentence about it" aria-label="Service ' + (i + 1) + ' description" value="' + esc(s.desc) + '">' +
      '</div>';
    }).join('');
  }

  function bindServices() {
    var list = $('servicesList');

    list.addEventListener('input', function (e) {
      var input = e.target;
      var k = input.getAttribute('data-k');
      if (!k) return;
      var row = input.closest('.svc-edit');
      var i = Number(row.getAttribute('data-i'));
      if (!state.services[i]) return;
      state.services[i][k] = input.value;
      saveDraft();
      schedulePreview();
    });

    list.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act="remove"]');
      if (!btn) return;
      var row = btn.closest('.svc-edit');
      var i = Number(row.getAttribute('data-i'));
      state.services.splice(i, 1);
      saveDraft();
      renderServices();
      renderPreview();
    });

    $('btnAddSvc').addEventListener('click', function () {
      if (state.services.length >= MAX_SERVICES) {
        toast('You can add up to ' + MAX_SERVICES + ' services.');
        return;
      }
      state.services.push({ name: '', desc: '' });
      saveDraft();
      renderServices();
      var rows = $('servicesList').querySelectorAll('.svc-edit');
      var last = rows[rows.length - 1];
      if (last) last.querySelector('input').focus();
    });
  }

  /* ---------- hours ---------- */

  function renderHours() {
    var list = $('hoursList');
    list.innerHTML = state.hours.map(function (h, i) {
      var closed = !!h.closed;
      return '<div class="hrow-edit' + (closed ? ' is-closed' : '') + '" data-i="' + i + '">' +
        '<span class="day">' + R.DAYS[i] + '</span>' +
        '<input type="time" data-part="open" value="' + esc(h.open || '') + '" aria-label="' + R.DAYS[i] + ' opening time"' + (closed ? ' disabled' : '') + '>' +
        '<span class="to" aria-hidden="true">to</span>' +
        '<input type="time" data-part="close" value="' + esc(h.close || '') + '" aria-label="' + R.DAYS[i] + ' closing time"' + (closed ? ' disabled' : '') + '>' +
        '<label class="chk"><input type="checkbox" data-part="open-toggle"' + (closed ? '' : ' checked') + '><span>Open</span></label>' +
      '</div>';
    }).join('');
  }

  function bindHours() {
    var list = $('hoursList');

    list.addEventListener('input', function (e) {
      var input = e.target;
      var part = input.getAttribute('data-part');
      if (!part || part === 'open-toggle') return;
      var row = input.closest('.hrow-edit');
      var i = Number(row.getAttribute('data-i'));
      if (!state.hours[i]) return;
      state.hours[i][part] = input.value;
      saveDraft();
      schedulePreview();
    });

    list.addEventListener('change', function (e) {
      var input = e.target;
      if (input.getAttribute('data-part') !== 'open-toggle') return;
      var row = input.closest('.hrow-edit');
      var i = Number(row.getAttribute('data-i'));
      if (!state.hours[i]) return;
      state.hours[i].closed = !input.checked;
      row.classList.toggle('is-closed', !input.checked);
      row.querySelectorAll('input[type="time"]').forEach(function (t) { t.disabled = !input.checked; });
      saveDraft();
      renderPreview();
    });
  }

  /* ---------- fill whole form (template switch / first load) ---------- */

  function fillForm() {
    renderTemplateCards();
    syncFieldValues();
    renderServices();
    renderHours();
  }

  /* ---------- download ---------- */

  function requireName() {
    if (state.business.name.trim()) return true;
    toast('Add a business name first.');
    var nameInput = $('fName');
    if (nameInput.offsetParent !== null) {
      nameInput.focus();
      nameInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    return false;
  }

  function downloadHtml() {
    if (!requireName()) return;
    var html = R.renderSite(state);
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var filename = R.slug(state.business.name) + '.html';
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    toast('Downloaded ' + filename);
  }

  /* ---------- preview size + mobile tabs ---------- */

  function bindToolbar() {
    var stage = $('stage');
    document.querySelectorAll('.seg button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var view = btn.getAttribute('data-view');
        stage.classList.toggle('phone', view === 'phone');
        document.querySelectorAll('.seg button').forEach(function (b) {
          b.classList.toggle('on', b === btn);
        });
      });
    });

    document.querySelectorAll('.mobtabs button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tab = btn.getAttribute('data-tab');
        document.body.classList.toggle('view-edit', tab === 'edit');
        document.body.classList.toggle('view-preview', tab === 'preview');
        document.querySelectorAll('.mobtabs button').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('on', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (tab === 'preview') window.scrollTo(0, 0);
      });
    });
  }

  /* ---------- start ---------- */

  /* The server build loads share.js next to this file and uses this small hook. */
  window.MobettaBuilder = {
    getState: function () { return state; },
    requireName: requireName,
    toast: toast
  };

  renderTemplateCards();
  bindFields();
  renderServices();
  renderHours();
  bindServices();
  bindHours();

  $('tplGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-tpl]');
    if (btn) chooseTemplate(btn.getAttribute('data-tpl'));
  });
  $('btnDownload').addEventListener('click', downloadHtml);
  bindToolbar();

  renderPreview();
})();
