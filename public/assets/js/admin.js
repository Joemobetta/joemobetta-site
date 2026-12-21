// JoeGetta MoBetta — private admin area.
// Auth, row level security, storage rules and account permissions are enforced
// by Supabase on the server. This file only renders the UI and calls the server.
(function () {
  "use strict";

  var cfg = window.JM_ADMIN_CONFIG || {};
  var BUCKET = cfg.BUCKET || "jm-admin-chat";
  var LEADS_BUCKET = cfg.LEADS_BUCKET || "jm-lead-photos";
  var OWNER_EMAIL = "joseph@joemobetta.com";

  var loginView = document.getElementById("login-view");
  var loginForm = document.getElementById("login-form");
  var loginEmail = document.getElementById("login-email");
  var loginPassword = document.getElementById("login-password");
  var loginError = document.getElementById("login-error");
  var loginSubmit = document.getElementById("login-submit");
  var appRoot = document.getElementById("app-root");

  var client = null;
  var me = null;
  var isOwner = false;
  var lastId = 0;
  var pendingFiles = [];
  var mode = "text";
  var channel = null;
  var pollTimer = null;
  var refreshing = false;
  var sending = false;
  var tickCount = 0;
  var refreshTimer = null;
  var signedUrls = new Map();
  var leadUrls = new Map();
  var lightboxAttachment = null;
  var ui = {};
  var accountBusy = false;
  var activeTab = "chat";
  var leadsRows = [];
  var leadsLoading = false;
  var leadsPollTimer = null;
  var toolsLoaded = false;
  var toolsLoading = false;
  var activeTool = "payroll";
  var payrollApp = null;
  var invoicingApp = null;

  var APP_HTML = [
    '<section class="admin-app" id="app-view" aria-label="Admin console">',
    '  <div class="admin-topbar">',
    '    <div class="admin-head">',
    '      <h1 class="admin-title" id="admin-title">Team chat</h1>',
    '      <div class="admin-tabs" role="group" aria-label="Admin sections">',
    '        <button class="tab-btn is-active" type="button" id="tab-chat" aria-pressed="true">Team chat</button>',
    '        <button class="tab-btn" type="button" id="tab-leads" aria-pressed="false" hidden>Leads<span class="tab-count" id="leads-count" hidden></span></button>',
    '        <button class="tab-btn" type="button" id="tab-tools" aria-pressed="false">Tools</button>',
    '      </div>',
    '    </div>',
    '    <div class="admin-me">',
    '      <span id="me-name" class="me-name"></span>',
    '      <span id="me-role" class="role-badge"></span>',
    '      <button class="btn btn-sm btn-outline" type="button" id="signout-btn">Sign out</button>',
    '    </div>',
    '  </div>',
    '  <div class="admin-layout" id="admin-layout">',
    '    <section class="panel chat-panel" id="chat-panel" aria-labelledby="chat-heading">',
    '      <h2 id="chat-heading" class="sr-only">Live chat</h2>',
    '      <div id="messages" class="messages" aria-live="polite" aria-label="Chat messages"></div>',
    '      <p class="chat-status form-status" id="chat-status" role="status" aria-live="polite"></p>',
    '      <form id="composer" class="composer">',
    '        <div class="composer-modes" role="group" aria-label="Message type">',
    '          <button type="button" class="mode-btn is-active" id="mode-text" data-mode="text" aria-pressed="true">Message</button>',
    '          <button type="button" class="mode-btn" id="mode-code" data-mode="code" aria-pressed="false">Code / bulk text</button>',
    '        </div>',
    '        <label for="message-input" class="sr-only">Message</label>',
    '        <textarea id="message-input" class="composer-input" rows="3" placeholder="Write a message"></textarea>',
    '        <div id="pending-files" class="pending-files" hidden></div>',
    '        <div class="composer-actions">',
    '          <input type="file" id="image-input" accept="image/*" multiple hidden>',
    '          <button type="button" class="btn btn-sm btn-outline" id="add-images-btn">Add images</button>',
    '          <span class="composer-hint">Drag and drop images too. Original bytes are kept.</span>',
    '          <button type="submit" class="btn" id="send-btn">Send</button>',
    '        </div>',
    '      </form>',
    '    </section>',
    '    <aside class="panel accounts-panel" id="accounts-panel" hidden aria-labelledby="accounts-heading">',
    '      <h2 id="accounts-heading">Accounts</h2>',
    '      <form id="account-form" class="form">',
    '        <h3>Add account</h3>',
    '        <div class="field"><label for="acct-name">Display name</label><input id="acct-name" type="text" maxlength="80" autocomplete="off" required></div>',
    '        <div class="field"><label for="acct-email">Email</label><input id="acct-email" type="email" autocomplete="off" required></div>',
    '        <div class="field"><label for="acct-password">Password (8 or more characters)</label><input id="acct-password" type="password" minlength="8" autocomplete="new-password" required></div>',
    '        <div class="field"><label for="acct-role">Role</label><select id="acct-role"><option value="agent">Agent</option><option value="admin">Admin</option></select></div>',
    '        <button class="btn btn-sm" type="submit" id="acct-submit">Add account</button>',
    '        <p class="form-status" id="account-status" role="status" aria-live="polite"></p>',
    '      </form>',
    '      <h3 class="accounts-list-h">Current accounts</h3>',
    '      <ul id="accounts-list" class="accounts-list"></ul>',
    '    </aside>',
    '  </div>',
    '  <section class="panel leads-panel" id="leads-view" hidden aria-labelledby="leads-heading">',
    '    <div class="leads-head">',
    '      <div>',
    '        <h2 id="leads-heading">Estimate requests</h2>',
    '        <p class="leads-summary" id="leads-summary"></p>',
    '      </div>',
    '      <button class="btn btn-sm btn-outline" type="button" id="leads-refresh">Refresh</button>',
    '    </div>',
    '    <p class="leads-warning" id="leads-warning" hidden></p>',
    '    <p class="form-status leads-status" id="leads-status" role="status" aria-live="polite"></p>',
    '    <div class="leads-list" id="leads-list"></div>',
    '  </section>',
    '  <section class="panel tools-panel admin-tools" id="tools-view" hidden aria-labelledby="tools-heading">',
    '    <div class="tools-head">',
    '      <div>',
    '        <h2 id="tools-heading">Tools</h2>',
    '        <p class="tools-summary">Payroll, invoices, and estimates. Saved on this device.</p>',
    '      </div>',
    '      <button class="btn btn-sm btn-outline" type="button" id="tools-back">Back to team chat</button>',
    '    </div>',
    '    <div class="admin-tabs tools-switch" role="tablist" aria-label="Choose a tool">',
    '      <button class="tab-btn is-active" type="button" role="tab" id="tool-btn-payroll" data-tool="payroll" aria-selected="true" aria-controls="tools-payroll">Payroll</button>',
    '      <button class="tab-btn" type="button" role="tab" id="tool-btn-invoices" data-tool="invoices" aria-selected="false" aria-controls="tools-invoicing">Invoices</button>',
    '      <button class="tab-btn" type="button" role="tab" id="tool-btn-estimates" data-tool="estimates" aria-selected="false" aria-controls="tools-invoicing">Estimates</button>',
    '    </div>',
    '    <p class="form-status tools-status" id="tools-status" role="status" aria-live="polite"></p>',
    '    <div class="tools-mount" id="tools-payroll" role="tabpanel" aria-labelledby="tool-btn-payroll"></div>',
    '    <div class="tools-mount" id="tools-invoicing" role="tabpanel" aria-labelledby="tool-btn-invoices" hidden></div>',
    '  </section>',
    '</section>',
    '<dialog id="lightbox" class="lightbox" aria-label="Image preview">',
    '  <div class="lightbox-inner">',
    '    <div class="lightbox-bar">',
    '      <span id="lightbox-name" class="lightbox-name"></span>',
    '      <div class="lightbox-actions">',
    '        <button type="button" class="btn btn-sm" id="lightbox-download">Download</button>',
    '        <button type="button" class="btn btn-sm btn-outline" id="lightbox-close">Close</button>',
    '      </div>',
    '    </div>',
    '    <div class="lightbox-img-wrap"><img id="lightbox-img" alt=""></div>',
    '  </div>',
    '</dialog>'
  ].join("\n");

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
  }

  function formatTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function formatBytes(n) {
    if (!n && n !== 0) return "";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  function roleLabel(role) {
    return role === "admin" ? "Admin" : "Agent";
  }

  function showLogin(message) {
    appRoot.innerHTML = "";
    loginView.hidden = false;
    loginError.textContent = message || "";
    loginSubmit.disabled = false;
    loginSubmit.textContent = "Sign in";
    if (loginEmail) loginEmail.focus();
  }

  function setLoginBusy(busy) {
    loginSubmit.disabled = busy;
    loginSubmit.textContent = busy ? "Signing in…" : "Sign in";
  }

  // ---------- App build ----------

  function showApp() {
    loginView.hidden = true;
    loginError.textContent = "";
    destroyTools();
    appRoot.innerHTML = APP_HTML;

    activeTab = "chat";
    activeTool = "payroll";
    leadsRows = [];
    leadUrls.clear();
    ui = {
      app: document.getElementById("app-view"),
      layout: document.getElementById("admin-layout"),
      title: document.getElementById("admin-title"),
      tabChat: document.getElementById("tab-chat"),
      tabLeads: document.getElementById("tab-leads"),
      tabTools: document.getElementById("tab-tools"),
      toolsView: document.getElementById("tools-view"),
      toolsBack: document.getElementById("tools-back"),
      toolsStatus: document.getElementById("tools-status"),
      toolsPayroll: document.getElementById("tools-payroll"),
      toolsInvoicing: document.getElementById("tools-invoicing"),
      toolBtns: Array.prototype.slice.call(document.querySelectorAll("#tools-view [data-tool]")),
      leadsCount: document.getElementById("leads-count"),
      leadsView: document.getElementById("leads-view"),
      leadsList: document.getElementById("leads-list"),
      leadsSummary: document.getElementById("leads-summary"),
      leadsWarning: document.getElementById("leads-warning"),
      leadsStatus: document.getElementById("leads-status"),
      leadsRefresh: document.getElementById("leads-refresh"),
      meName: document.getElementById("me-name"),
      meRole: document.getElementById("me-role"),
      signoutBtn: document.getElementById("signout-btn"),
      messages: document.getElementById("messages"),
      chatPanel: document.getElementById("chat-panel"),
      chatStatus: document.getElementById("chat-status"),
      composer: document.getElementById("composer"),
      modeText: document.getElementById("mode-text"),
      modeCode: document.getElementById("mode-code"),
      input: document.getElementById("message-input"),
      pending: document.getElementById("pending-files"),
      imageInput: document.getElementById("image-input"),
      addImagesBtn: document.getElementById("add-images-btn"),
      sendBtn: document.getElementById("send-btn"),
      accountsPanel: document.getElementById("accounts-panel"),
      accountForm: document.getElementById("account-form"),
      acctName: document.getElementById("acct-name"),
      acctEmail: document.getElementById("acct-email"),
      acctPassword: document.getElementById("acct-password"),
      acctRole: document.getElementById("acct-role"),
      acctSubmit: document.getElementById("acct-submit"),
      accountStatus: document.getElementById("account-status"),
      accountsList: document.getElementById("accounts-list"),
      lightbox: document.getElementById("lightbox"),
      lightboxName: document.getElementById("lightbox-name"),
      lightboxImg: document.getElementById("lightbox-img"),
      lightboxDownload: document.getElementById("lightbox-download"),
      lightboxClose: document.getElementById("lightbox-close")
    };

    ui.meName.textContent = me.display_name;
    ui.meRole.textContent = roleLabel(me.role);
    ui.meRole.className = "role-badge" + (me.role === "admin" ? " role-admin" : "");

    ui.signoutBtn.addEventListener("click", signOut);
    ui.composer.addEventListener("submit", sendMessage);
    ui.modeText.addEventListener("click", function () { setMode("text"); });
    ui.modeCode.addEventListener("click", function () { setMode("code"); });
    ui.addImagesBtn.addEventListener("click", function () { ui.imageInput.click(); });
    ui.imageInput.addEventListener("change", function () {
      addFiles(ui.imageInput.files);
      ui.imageInput.value = "";
    });

    ["dragenter", "dragover"].forEach(function (name) {
      ui.chatPanel.addEventListener(name, function (event) {
        event.preventDefault();
        ui.chatPanel.classList.add("is-dragover");
      });
    });
    ui.chatPanel.addEventListener("dragleave", function (event) {
      if (!ui.chatPanel.contains(event.relatedTarget)) {
        ui.chatPanel.classList.remove("is-dragover");
      }
    });
    ui.chatPanel.addEventListener("drop", function (event) {
      event.preventDefault();
      ui.chatPanel.classList.remove("is-dragover");
      if (event.dataTransfer && event.dataTransfer.files) {
        addFiles(event.dataTransfer.files);
      }
    });

    ui.lightboxClose.addEventListener("click", closeLightbox);
    ui.lightboxDownload.addEventListener("click", function () {
      if (lightboxAttachment) downloadAttachment(lightboxAttachment);
    });
    ui.lightbox.addEventListener("click", function (event) {
      if (event.target === ui.lightbox) closeLightbox();
    });
    ui.lightbox.addEventListener("close", function () {
      ui.lightboxImg.removeAttribute("src");
      lightboxAttachment = null;
    });

    ui.tabChat.addEventListener("click", function () { showTab("chat"); });
    ui.tabLeads.addEventListener("click", function () { showTab("leads"); });
    ui.tabTools.addEventListener("click", function () { showTab("tools"); });
    ui.toolsBack.addEventListener("click", function () { showTab("chat"); });
    ui.toolBtns.forEach(function (btn) {
      btn.addEventListener("click", function () { selectTool(btn.getAttribute("data-tool")); });
    });
    ui.leadsRefresh.addEventListener("click", function () { loadLeads(true); });

    if (me && me.role === "admin") {
      ui.tabLeads.hidden = false;
    }

    if (isOwner) {
      ui.accountsPanel.hidden = false;
      ui.layout.classList.add("has-accounts");
      ui.accountForm.addEventListener("submit", addAccount);
    }
  }

  // ---------- Auth ----------

  async function enterApp() {
    var res = await client.rpc("jm_me");
    var row = res.error ? null : (Array.isArray(res.data) ? res.data[0] : res.data);
    if (!row) {
      try { await client.auth.signOut(); } catch (_) {}
      showLogin("Email or password is incorrect.");
      return;
    }
    me = row;
    isOwner = me.role === "admin" && String(me.email).toLowerCase() === OWNER_EMAIL;
    showApp();
    var startTab = String(window.location.hash || "").replace(/^#/, "");
    if (startTab === "tools") showTab("tools");
    else if (startTab === "leads" && me.role === "admin") showTab("leads");
    await loadInitialMessages();
    startLive();
    if (isOwner) loadAccounts();
  }

  async function signOut() {
    stopLive();
    stopLeadsPolling();
    destroyTools();
    try { await client.auth.signOut(); } catch (_) {}
    me = null;
    isOwner = false;
    lastId = 0;
    pendingFiles = [];
    signedUrls.clear();
    leadUrls.clear();
    leadsRows = [];
    activeTab = "chat";
    activeTool = "payroll";
    ui = {};
    setTabHash("chat");
    showLogin("");
  }

  // ---------- Messages ----------

  async function fetchMessages(initial) {
    var query = client
      .from("jm_messages")
      .select("id, sender_id, sender_name, sender_role, kind, body, created_at, jm_attachments(id, storage_path, file_name, mime_type, size_bytes)");

    if (initial) {
      query = query.order("id", { ascending: false }).limit(200);
    } else {
      query = query.gt("id", lastId).order("id", { ascending: true }).limit(200);
    }

    var res = await query;
    if (res.error) {
      setChatStatus("Could not load messages: " + res.error.message);
      return [];
    }
    var rows = res.data || [];
    if (initial) rows.reverse();
    return rows;
  }

  async function loadInitialMessages() {
    var rows = await fetchMessages(true);
    await appendRows(rows, true);
    scrollToBottom();
  }

  function scheduleRefresh() {
    if (refreshTimer) return;
    refreshTimer = setTimeout(function () {
      refreshTimer = null;
      refreshNew();
    }, 150);
  }

  async function refreshNew() {
    if (!me || refreshing || sending) return;
    refreshing = true;
    try {
      var rows = await fetchMessages(false);
      if (rows.length) await appendRows(rows, false);
    } finally {
      refreshing = false;
    }
  }

  function startLive() {
    stopLive();

    channel = client
      .channel("jm-admin-chat")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "jm_messages" }, scheduleRefresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "jm_attachments" }, scheduleRefresh)
      .subscribe();

    tickCount = 0;
    pollTimer = setInterval(async function () {
      tickCount += 1;
      if (tickCount % 6 === 0) {
        var meRes = await client.rpc("jm_me");
        var row = meRes.error ? null : (Array.isArray(meRes.data) ? meRes.data[0] : meRes.data);
        if (!row) {
          await signOut();
          showLogin("Your access has ended. Sign in again or ask the owner.");
          return;
        }
      }
      refreshNew();
    }, 2500);
  }

  function stopLive() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (refreshTimer) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    if (channel && client) {
      try { client.removeChannel(channel); } catch (_) {}
      channel = null;
    }
  }

  // ---------- Signed image URLs ----------

  function cacheUrl(path, url) {
    if (!path || !url) return;
    signedUrls.set(path, { url: url, exp: Date.now() + 3300 * 1000 });
  }

  async function ensureUrls(paths) {
    var now = Date.now();
    var need = [];
    var seen = {};
    paths.forEach(function (path) {
      if (!path || seen[path]) return;
      seen[path] = true;
      var cached = signedUrls.get(path);
      if (!cached || cached.exp < now + 60 * 1000) need.push(path);
    });
    if (!need.length) return;

    for (var i = 0; i < need.length; i += 50) {
      var chunk = need.slice(i, i + 50);
      var res = await client.storage.from(BUCKET).createSignedUrls(chunk, 3600);
      if (res.error || !res.data) continue;
      res.data.forEach(function (item, index) {
        if (item && item.signedUrl) {
          cacheUrl(chunk[index], item.signedUrl);
          if (item.path) cacheUrl(item.path, item.signedUrl);
        }
      });
    }
  }

  function signedUrlFor(path) {
    var cached = signedUrls.get(path);
    return cached && cached.exp > Date.now() ? cached.url : "";
  }

  // ---------- Rendering ----------

  async function appendRows(rows, initial) {
    if (!rows || !rows.length) return;

    var paths = [];
    rows.forEach(function (m) {
      (m.jm_attachments || []).forEach(function (a) { paths.push(a.storage_path); });
    });
    await ensureUrls(paths);

    var wasNearBottom = initial || isNearBottom();
    var newOnes = 0;

    rows.forEach(function (m) {
      if (Number(m.id) <= lastId) return;
      var node = renderMessage(m);
      ui.messages.appendChild(node);
      lastId = Number(m.id);
      newOnes += 1;
    });

    if (newOnes && wasNearBottom) scrollToBottom();
  }

  function isNearBottom() {
    if (!ui.messages) return true;
    return ui.messages.scrollHeight - ui.messages.scrollTop - ui.messages.clientHeight < 140;
  }

  function scrollToBottom() {
    if (!ui.messages) return;
    ui.messages.scrollTop = ui.messages.scrollHeight;
  }

  function renderMessage(m) {
    var article = el("article", "msg" + (me && m.sender_id === me.id ? " is-own" : ""));

    var head = el("div", "msg-head");
    head.appendChild(el("strong", "msg-name", m.sender_name));
    head.appendChild(el("span", "role-badge" + (m.sender_role === "admin" ? " role-admin" : ""), roleLabel(m.sender_role)));
    var time = el("time", "msg-time", formatTime(m.created_at));
    if (m.created_at) time.dateTime = m.created_at;
    head.appendChild(time);
    article.appendChild(head);

    if (m.kind === "code") {
      article.appendChild(renderCodeBlock(m.body || ""));
    } else if (m.body) {
      article.appendChild(el("p", m.kind === "images" ? "msg-body msg-caption" : "msg-body", m.body));
    }

    var attachments = m.jm_attachments || [];
    if (attachments.length) {
      var gallery = el("div", "gallery");
      attachments.forEach(function (att) {
        var btn = el("button", "thumb");
        btn.type = "button";
        btn.setAttribute("aria-label", "Open image " + att.file_name);
        var url = signedUrlFor(att.storage_path);
        if (url) {
          var img = el("img");
          img.loading = "lazy";
          img.alt = att.file_name;
          img.src = url;
          btn.appendChild(img);
        } else {
          btn.textContent = att.file_name;
        }
        btn.addEventListener("click", function () { openLightbox(att); });
        gallery.appendChild(btn);
      });
      article.appendChild(gallery);
    }

    return article;
  }

  function renderCodeBlock(text) {
    var wrap = el("div", "code-block");
    var bar = el("div", "code-bar");
    bar.appendChild(el("span", "code-label", "Code / bulk text"));
    var copyBtn = el("button", "btn btn-sm code-copy", "Copy");
    copyBtn.type = "button";
    copyBtn.addEventListener("click", async function () {
      var ok = await copyText(text);
      copyBtn.textContent = ok ? "Copied" : "Copy failed";
      setTimeout(function () { copyBtn.textContent = "Copy"; }, 1800);
    });
    bar.appendChild(copyBtn);
    wrap.appendChild(bar);

    var pre = el("pre", "code-pre");
    var code = el("code");
    code.textContent = text;
    pre.appendChild(code);
    wrap.appendChild(pre);
    return wrap;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.className = "copy-helper";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (_) {}
    ta.remove();
    return ok;
  }

  // ---------- Image preview and download ----------

  async function openLightbox(att) {
    lightboxAttachment = att;
    ui.lightboxName.textContent = att.file_name;
    ui.lightboxImg.alt = att.file_name;
    ui.lightboxImg.removeAttribute("src");
    if (typeof ui.lightbox.showModal === "function" && !ui.lightbox.open) {
      ui.lightbox.showModal();
    }
    var url = "";
    if (att.bucket === LEADS_BUCKET) {
      await ensureLeadUrls([att.storage_path]);
      url = leadUrlFor(att.storage_path);
    } else {
      await ensureUrls([att.storage_path]);
      url = signedUrlFor(att.storage_path);
    }
    if (url && lightboxAttachment === att) ui.lightboxImg.src = url;
  }

  function closeLightbox() {
    if (ui.lightbox && ui.lightbox.open) ui.lightbox.close();
  }

  async function downloadAttachment(att) {
    try {
      var bucket = att.bucket === LEADS_BUCKET ? LEADS_BUCKET : BUCKET;
      var res = await client.storage.from(bucket).createSignedUrl(att.storage_path, 120, { download: att.file_name });
      if (res.error || !res.data || !res.data.signedUrl) {
        throw res.error || new Error("No download link");
      }
      var link = document.createElement("a");
      link.href = res.data.signedUrl;
      link.download = att.file_name;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setChatStatus("Download failed: " + (err && err.message ? err.message : "try again"));
    }
  }

  // ---------- Composer ----------

  function setMode(next) {
    mode = next === "code" ? "code" : "text";
    ui.modeText.classList.toggle("is-active", mode === "text");
    ui.modeCode.classList.toggle("is-active", mode === "code");
    ui.modeText.setAttribute("aria-pressed", mode === "text" ? "true" : "false");
    ui.modeCode.setAttribute("aria-pressed", mode === "code" ? "true" : "false");
    ui.input.classList.toggle("is-code", mode === "code");
    ui.input.placeholder = mode === "code" ? "Paste code or long text. The whole message is kept." : "Write a message";
    ui.input.focus();
  }

  function setChatStatus(text) {
    if (ui.chatStatus) ui.chatStatus.textContent = text || "";
  }

  function setSending(busy) {
    sending = busy;
    if (!ui.sendBtn) return;
    ui.sendBtn.disabled = busy;
    ui.addImagesBtn.disabled = busy;
    ui.modeText.disabled = busy;
    ui.modeCode.disabled = busy;
    ui.sendBtn.textContent = busy ? "Sending…" : "Send";
  }

  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    var skipped = 0;
    files.forEach(function (file) {
      if (!file.type || file.type.indexOf("image/") !== 0) {
        skipped += 1;
        return;
      }
      if (pendingFiles.length >= 50) {
        skipped += 1;
        return;
      }
      pendingFiles.push(file);
    });
    renderPending();
    if (skipped) {
      setChatStatus(skipped + " file(s) skipped. Only images are accepted, with up to 50 per message.");
    } else if (files.length) {
      setChatStatus("");
    }
  }

  function renderPending() {
    ui.pending.innerHTML = "";
    ui.pending.hidden = pendingFiles.length === 0;
    pendingFiles.forEach(function (file, index) {
      var chip = el("span", "pending-chip");
      chip.appendChild(el("span", "", file.name + " · " + formatBytes(file.size)));
      var remove = el("button", "", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + file.name);
      remove.addEventListener("click", function () {
        pendingFiles.splice(index, 1);
        renderPending();
      });
      chip.appendChild(remove);
      ui.pending.appendChild(chip);
    });
  }

  function safeExt(file) {
    var match = (file.name || "").match(/\.([A-Za-z0-9]{1,8})$/);
    if (match) return match[1].toLowerCase();
    var map = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/gif": "gif",
      "image/webp": "webp",
      "image/avif": "avif",
      "image/heic": "heic",
      "image/heif": "heif",
      "image/svg+xml": "svg",
      "image/bmp": "bmp"
    };
    return map[file.type] || "";
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (sending) return;
    setChatStatus("");

    var text = ui.input.value;
    var hasFiles = pendingFiles.length > 0;

    if (hasFiles) {
      setSending(true);
      var uploaded = [];
      var rpcCalled = false;
      try {
        for (var i = 0; i < pendingFiles.length; i += 1) {
          var file = pendingFiles[i];
          setChatStatus("Uploading " + (i + 1) + " of " + pendingFiles.length + "…");
          var ext = safeExt(file);
          var path = me.id + "/" + uuid() + (ext ? "." + ext : "");
          var up = await client.storage.from(BUCKET).upload(path, file, {
            contentType: file.type || "application/octet-stream",
            cacheControl: "3600",
            upsert: false
          });
          if (up.error) throw new Error("Upload failed for " + file.name + ": " + up.error.message);
          uploaded.push({
            storage_path: path,
            file_name: file.name,
            mime_type: file.type || "application/octet-stream",
            size_bytes: file.size
          });
        }

        setChatStatus("Posting images…");
        rpcCalled = true;
        var res = await client.rpc("jm_post_message", {
          p_kind: "images",
          p_body: text.trim() ? text : null,
          p_attachments: uploaded
        });
        if (res.error) throw new Error(res.error.message);

        pendingFiles = [];
        ui.input.value = "";
        renderPending();
        setChatStatus("");
        await refreshNew();
        scrollToBottom();
      } catch (err) {
        if (!rpcCalled && uploaded.length) {
          try {
            await client.storage.from(BUCKET).remove(uploaded.map(function (u) { return u.storage_path; }));
          } catch (_) {}
        }
        setChatStatus("Images not sent: " + (err && err.message ? err.message : "try again"));
      } finally {
        setSending(false);
      }
      return;
    }

    if (!text.trim()) {
      setChatStatus("Write a message before you send.");
      ui.input.focus();
      return;
    }

    setSending(true);
    try {
      var res2 = await client.rpc("jm_post_message", {
        p_kind: mode,
        p_body: text,
        p_attachments: []
      });
      if (res2.error) throw new Error(res2.error.message);
      ui.input.value = "";
      setChatStatus("");
      await refreshNew();
      scrollToBottom();
    } catch (err2) {
      setChatStatus("Message not sent: " + (err2 && err2.message ? err2.message : "try again"));
    } finally {
      setSending(false);
    }
  }

  // ---------- Accounts (owner only) ----------

  function setAccountStatus(text) {
    if (ui.accountStatus) ui.accountStatus.textContent = text || "";
  }

  async function loadAccounts() {
    var res = await client
      .from("jm_accounts")
      .select("id, email, display_name, role, is_active, created_at")
      .order("created_at", { ascending: true });

    if (res.error) {
      setAccountStatus("Could not load accounts: " + res.error.message);
      return;
    }
    renderAccounts(res.data || []);
  }

  function renderAccounts(accounts) {
    ui.accountsList.innerHTML = "";
    accounts.forEach(function (acc) {
      var row = el("li", "account-row");

      var top = el("div", "account-top");
      top.appendChild(el("strong", "", acc.display_name));
      top.appendChild(el("span", "role-badge" + (acc.role === "admin" ? " role-admin" : ""), roleLabel(acc.role)));
      if (acc.id === me.id) top.appendChild(el("span", "account-you", "(you)"));
      top.appendChild(el("span", acc.is_active ? "account-state-active" : "account-state-disabled", acc.is_active ? "Active" : "Disabled"));
      row.appendChild(top);

      row.appendChild(el("div", "account-email", acc.email));

      if (acc.id !== me.id) {
        var actions = el("div", "account-actions");

        var toggle = el("button", "btn btn-sm btn-outline", acc.is_active ? "Disable" : "Enable");
        toggle.type = "button";
        toggle.addEventListener("click", function () {
          accountAction(toggle, function () {
            return client.rpc("jm_admin_set_account_active", { p_account_id: acc.id, p_active: !acc.is_active });
          }, acc.is_active ? "Account disabled." : "Account enabled.");
        });
        actions.appendChild(toggle);

        var remove = el("button", "btn btn-sm btn-outline", "Remove");
        remove.type = "button";
        remove.addEventListener("click", function () {
          if (!window.confirm("Remove " + acc.display_name + " (" + acc.email + ")? They will not be able to sign in again.")) return;
          accountAction(remove, function () {
            return client.rpc("jm_admin_delete_account", { p_account_id: acc.id });
          }, "Account removed.");
        });
        actions.appendChild(remove);

        row.appendChild(actions);
      }

      ui.accountsList.appendChild(row);
    });
  }

  async function accountAction(button, call, successMessage) {
    if (accountBusy) return;
    accountBusy = true;
    button.disabled = true;
    setAccountStatus("");
    try {
      var res = await call();
      if (res.error) throw new Error(res.error.message);
      setAccountStatus(successMessage);
      await loadAccounts();
    } catch (err) {
      setAccountStatus("Action failed: " + (err && err.message ? err.message : "try again"));
    } finally {
      accountBusy = false;
      if (button) button.disabled = false;
    }
  }

  async function addAccount(event) {
    event.preventDefault();
    if (accountBusy) return;
    var name = ui.acctName.value.trim();
    var email = ui.acctEmail.value.trim();
    var password = ui.acctPassword.value;
    var role = ui.acctRole.value;

    if (!name || !email || !password) {
      setAccountStatus("Fill in the name, email, and password.");
      return;
    }
    if (password.length < 8) {
      setAccountStatus("Password must be at least 8 characters.");
      return;
    }

    accountBusy = true;
    ui.acctSubmit.disabled = true;
    setAccountStatus("Adding account…");
    try {
      var res = await client.rpc("jm_admin_create_account", {
        p_email: email,
        p_password: password,
        p_display_name: name,
        p_role: role
      });
      if (res.error) throw new Error(res.error.message);
      ui.accountForm.reset();
      setAccountStatus("Account added for " + email + ". Share the email and password with them directly.");
      await loadAccounts();
    } catch (err) {
      setAccountStatus("Could not add account: " + (err && err.message ? err.message : "try again"));
    } finally {
      accountBusy = false;
      ui.acctSubmit.disabled = false;
    }
  }

  // ---------- Leads (admins only; enforced by Row Level Security) ----------

  function setTabHash(tab) {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    var base = window.location.pathname + window.location.search;
    var nextUrl = tab === "chat" ? base : base + "#" + tab;
    if (window.location.pathname + window.location.search + window.location.hash === nextUrl) return;
    try { window.history.replaceState(null, "", nextUrl); } catch (_) {}
  }

  function showTab(next) {
    if (!ui.layout || !ui.leadsView || !ui.toolsView) return;
    if (next === "leads" && !(me && me.role === "admin")) next = "chat";
    activeTab = next === "leads" ? "leads" : (next === "tools" ? "tools" : "chat");
    var onChat = activeTab === "chat";
    var onLeads = activeTab === "leads";
    var onTools = activeTab === "tools";
    ui.layout.hidden = !onChat;
    ui.leadsView.hidden = !onLeads;
    ui.toolsView.hidden = !onTools;
    if (ui.title) ui.title.textContent = onLeads ? "Leads" : (onTools ? "Tools" : "Team chat");
    if (ui.tabChat) {
      ui.tabChat.classList.toggle("is-active", onChat);
      ui.tabChat.setAttribute("aria-pressed", onChat ? "true" : "false");
    }
    if (ui.tabLeads) {
      ui.tabLeads.classList.toggle("is-active", onLeads);
      ui.tabLeads.setAttribute("aria-pressed", onLeads ? "true" : "false");
    }
    if (ui.tabTools) {
      ui.tabTools.classList.toggle("is-active", onTools);
      ui.tabTools.setAttribute("aria-pressed", onTools ? "true" : "false");
    }
    if (onLeads) {
      loadLeads(true);
      startLeadsPolling();
    } else {
      stopLeadsPolling();
    }
    if (onTools) openTools();
    setTabHash(activeTab);
  }

  // ---------- Tools (mounted only after sign-in) ----------

  var TOOL_SCRIPTS = [
    "/tools/invoicing/app.js?v=1",
    "/tools/payroll/calc.js?v=1",
    "/tools/payroll/pdf.js?v=1",
    "/tools/payroll/app.js?v=1"
  ];

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = function () { resolve(); };
      script.onerror = function () {
        script.remove();
        reject(new Error("Could not load " + src));
      };
      document.head.appendChild(script);
    });
  }

  function setToolsStatus(text) {
    if (ui.toolsStatus) ui.toolsStatus.textContent = text || "";
  }

  async function loadTools() {
    for (var i = 0; i < TOOL_SCRIPTS.length; i += 1) {
      await loadScript(TOOL_SCRIPTS[i]);
    }
  }

  async function openTools() {
    if (!ui.toolsView || !ui.toolsPayroll || !ui.toolsInvoicing) return;
    if (toolsLoaded) {
      selectTool(activeTool);
      return;
    }
    if (toolsLoading || !me) return;
    toolsLoading = true;
    setToolsStatus("Loading tools…");
    try {
      await loadTools();
      if (!me || !ui.toolsPayroll || !ui.toolsInvoicing) return;
      invoicingApp = window.JoegettaMobetta.mount(ui.toolsInvoicing, {
        tool: "both",
        storagePrefix: "jm_admin_",
        initialTool: "invoice",
        initialView: "edit"
      });
      payrollApp = window.SoloPaycheck.mount(ui.toolsPayroll, {
        storageKey: "jm_admin_payroll_v1",
        initialTab: "pay",
        iconBase: "/tools/payroll/icons/"
      });
      toolsLoaded = true;
      setToolsStatus("");
      selectTool(activeTool);
    } catch (err) {
      setToolsStatus("Could not open the tools: " + (err && err.message ? err.message : "try again"));
    } finally {
      toolsLoading = false;
    }
  }

  function selectTool(name) {
    activeTool = name === "invoices" || name === "estimates" || name === "payroll" ? name : "payroll";
    if (ui.toolBtns && ui.toolBtns.length) {
      ui.toolBtns.forEach(function (btn) {
        var on = btn.getAttribute("data-tool") === activeTool;
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-selected", on ? "true" : "false");
      });
    }
    if (!toolsLoaded || !ui.toolsPayroll || !ui.toolsInvoicing) return;
    var showPayroll = activeTool === "payroll";
    ui.toolsPayroll.hidden = !showPayroll;
    ui.toolsInvoicing.hidden = showPayroll;
    if (!showPayroll && invoicingApp) {
      invoicingApp.setTool(activeTool === "estimates" ? "estimate" : "invoice");
      ui.toolsInvoicing.setAttribute("aria-labelledby", activeTool === "estimates" ? "tool-btn-estimates" : "tool-btn-invoices");
    }
  }

  function destroyTools() {
    try { if (payrollApp) payrollApp.destroy(); } catch (_) {}
    try { if (invoicingApp) invoicingApp.destroy(); } catch (_) {}
    payrollApp = null;
    invoicingApp = null;
    toolsLoaded = false;
    toolsLoading = false;
    document.body.classList.remove("sp-printing", "jm-printing");
    var printArea = document.getElementById("printArea");
    if (printArea && printArea.parentNode) printArea.parentNode.removeChild(printArea);
    var printRoot = document.getElementById("jm-print-root");
    if (printRoot && printRoot.parentNode) printRoot.parentNode.removeChild(printRoot);
  }

  function startLeadsPolling() {
    stopLeadsPolling();
    leadsPollTimer = setInterval(function () {
      if (activeTab === "leads" && !document.hidden) loadLeads(false);
    }, 20000);
  }

  function stopLeadsPolling() {
    if (leadsPollTimer) {
      clearInterval(leadsPollTimer);
      leadsPollTimer = null;
    }
  }

  async function loadLeads(showBusy) {
    if (!client || leadsLoading || !ui.leadsList) return;
    if (activeTab !== "leads") return;
    leadsLoading = true;
    if (showBusy && ui.leadsStatus) ui.leadsStatus.textContent = "Loading leads…";
    try {
      var res = await client
        .from("jm_leads")
        .select("id, created_at, name, phone, email, location, services, timing, details, photo_path, photo_name, photo_mime_type, photo_size_bytes, notify_status")
        .order("created_at", { ascending: false })
        .limit(200);
      if (res.error) throw new Error(res.error.message);
      leadsRows = res.data || [];
      await renderLeads();
      if (ui.leadsStatus) ui.leadsStatus.textContent = "";
    } catch (err) {
      if (ui.leadsStatus) {
        ui.leadsStatus.textContent = "Could not load leads: " + (err && err.message ? err.message : "try again");
      }
    } finally {
      leadsLoading = false;
    }
  }

  function cacheLeadUrl(path, url) {
    if (!path || !url) return;
    leadUrls.set(path, { url: url, exp: Date.now() + 3300 * 1000 });
  }

  async function ensureLeadUrls(paths) {
    var now = Date.now();
    var need = [];
    var seen = {};
    paths.forEach(function (path) {
      if (!path || seen[path]) return;
      seen[path] = true;
      var cached = leadUrls.get(path);
      if (!cached || cached.exp < now + 60 * 1000) need.push(path);
    });
    if (!need.length) return;

    for (var i = 0; i < need.length; i += 50) {
      var chunk = need.slice(i, i + 50);
      var res = await client.storage.from(LEADS_BUCKET).createSignedUrls(chunk, 3600);
      if (res.error || !res.data) continue;
      res.data.forEach(function (item, index) {
        if (item && item.signedUrl) {
          cacheLeadUrl(chunk[index], item.signedUrl);
          if (item.path) cacheLeadUrl(item.path, item.signedUrl);
        }
      });
    }
  }

  function leadUrlFor(path) {
    var cached = leadUrls.get(path);
    return cached && cached.exp > Date.now() ? cached.url : "";
  }

  function telHref(raw) {
    var digits = String(raw || "").replace(/[^\d+]/g, "");
    if (digits.length === 10) digits = "+1" + digits;
    return "tel:" + digits;
  }

  function smsHref(raw) {
    return telHref(raw).replace(/^tel:/, "sms:");
  }

  function formatLeadTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var opts = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    return d.toLocaleString([], opts);
  }

  async function renderLeads() {
    if (!ui.leadsList) return;
    var rows = leadsRows.slice();
    await ensureLeadUrls(rows.map(function (lead) { return lead.photo_path; }).filter(Boolean));

    ui.leadsList.innerHTML = "";

    var total = rows.length;
    var dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    var today = rows.filter(function (lead) { return new Date(lead.created_at) >= dayStart; }).length;

    if (ui.leadsSummary) {
      ui.leadsSummary.textContent = total === 0
        ? "No leads yet. Requests sent from the request page show up here."
        : total + (total === 1 ? " lead" : " leads") + " · " + today + " today · newest first";
    }
    if (ui.leadsCount) {
      ui.leadsCount.textContent = total ? String(total) : "";
      ui.leadsCount.hidden = total === 0;
    }
    if (ui.leadsWarning) {
      var notConfigured = rows.some(function (lead) { return lead.notify_status === "not_configured"; });
      var failed = rows.some(function (lead) { return lead.notify_status === "failed"; });
      if (notConfigured) {
        ui.leadsWarning.textContent = "Email alerts are not switched on yet. Every lead is still saved here. To turn on email alerts, follow the email alert steps in the README.";
        ui.leadsWarning.hidden = false;
      } else if (failed) {
        ui.leadsWarning.textContent = "The last email alert did not go out. That lead is still saved here. Check the Cloudflare email settings.";
        ui.leadsWarning.hidden = false;
      } else {
        ui.leadsWarning.textContent = "";
        ui.leadsWarning.hidden = true;
      }
    }

    rows.forEach(function (lead) {
      ui.leadsList.appendChild(renderLead(lead));
    });
  }

  function renderLead(lead) {
    var card = el("article", "lead");

    var head = el("div", "lead-head");
    head.appendChild(el("strong", "lead-name", lead.name));
    var time = el("time", "lead-time", formatLeadTime(lead.created_at));
    if (lead.created_at) time.dateTime = lead.created_at;
    head.appendChild(time);
    card.appendChild(head);

    var contact = el("div", "lead-contact");
    var phoneLink = el("a", "lead-contact-link", lead.phone);
    phoneLink.href = telHref(lead.phone);
    contact.appendChild(phoneLink);
    if (lead.email) {
      var mailLink = el("a", "lead-contact-link", lead.email);
      mailLink.href = "mailto:" + lead.email;
      contact.appendChild(mailLink);
    }
    card.appendChild(contact);

    var facts = [];
    if (lead.location) facts.push(lead.location);
    if (lead.timing) facts.push("Timing: " + lead.timing);
    if (facts.length) card.appendChild(el("p", "lead-meta", facts.join(" · ")));

    if (Array.isArray(lead.services) && lead.services.length) {
      var chips = el("ul", "lead-services");
      chips.setAttribute("aria-label", "Services");
      lead.services.forEach(function (service) {
        chips.appendChild(el("li", "lead-chip", service));
      });
      card.appendChild(chips);
    }

    if (lead.details) {
      card.appendChild(el("p", "lead-details", lead.details));
    }

    var actions = el("div", "lead-actions");
    var callBtn = el("a", "btn btn-sm", "Call");
    callBtn.href = telHref(lead.phone);
    actions.appendChild(callBtn);
    var textBtn = el("a", "btn btn-sm btn-outline", "Text");
    textBtn.href = smsHref(lead.phone);
    actions.appendChild(textBtn);
    if (lead.email) {
      var emailBtn = el("a", "btn btn-sm btn-outline", "Email");
      emailBtn.href = "mailto:" + lead.email + "?subject=" + encodeURIComponent("Your JoeGetta MoBetta estimate request");
      actions.appendChild(emailBtn);
    }
    card.appendChild(actions);

    if (lead.photo_path) {
      var photoRow = el("div", "lead-photo-row");
      var att = {
        storage_path: lead.photo_path,
        file_name: lead.photo_name || "Lead photo",
        bucket: LEADS_BUCKET
      };
      var photoBtn = el("button", "lead-photo-btn");
      photoBtn.type = "button";
      photoBtn.setAttribute("aria-label", "Open photo " + att.file_name);
      var url = leadUrlFor(lead.photo_path);
      if (url) {
        var img = el("img");
        img.loading = "lazy";
        img.alt = att.file_name;
        img.src = url;
        img.addEventListener("error", function () {
          photoBtn.textContent = "Photo attached (" + att.file_name + ")";
        });
        photoBtn.appendChild(img);
      } else {
        photoBtn.textContent = "Photo attached (" + att.file_name + ")";
      }
      photoBtn.addEventListener("click", function () { openLightbox(att); });
      photoRow.appendChild(photoBtn);
      photoRow.appendChild(el("span", "lead-photo-name", att.file_name));
      card.appendChild(photoRow);
    }

    if (lead.notify_status === "failed") {
      card.appendChild(el("p", "lead-notify-warn", "Email alert did not go out for this lead."));
    }

    return card;
  }

  // ---------- Start ----------

  async function init() {
    if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
      showLogin("Sign in is not available right now.");
      return;
    }

    client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });

    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      loginError.textContent = "";
      var email = loginEmail.value.trim().toLowerCase();
      var password = loginPassword.value;
      if (!email || !password) {
        loginError.textContent = "Enter your email and password.";
        return;
      }
      setLoginBusy(true);
      var res = await client.auth.signInWithPassword({ email: email, password: password });
      if (res.error) {
        loginError.textContent = "Email or password is incorrect.";
        setLoginBusy(false);
        return;
      }
      loginPassword.value = "";
      await enterApp();
      setLoginBusy(false);
    });

    window.addEventListener("hashchange", function () {
      if (!me || !ui.app) return;
      var h = String(window.location.hash || "").replace(/^#/, "");
      var next = h === "tools" ? "tools" : (h === "leads" ? "leads" : "chat");
      if (next !== activeTab) showTab(next);
    });

    var sessionRes = await client.auth.getSession();
    if (sessionRes.data && sessionRes.data.session) {
      await enterApp();
    }
  }

  init();
})();
