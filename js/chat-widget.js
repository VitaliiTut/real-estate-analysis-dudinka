(function () {
  'use strict';

  var script = document.currentScript || document.querySelector('script[src*="chat-widget.js"]');
  var apiBase = (script && script.getAttribute('data-api')) || '';
  apiBase = apiBase.replace(/\/+$/, '');

  var KEYS = {
    session: 'yavchat_session_id',
    token: 'yavchat_session_token',
    open: 'yavchat_open',
    lastId: 'yavchat_last_id',
    messages: 'yavchat_messages',
    started: 'yavchat_started'
  };
  var LABELS = {
    bot: 'Помощник Yav\u0027 AI',
    operator: 'Марта · ИИ-менеджер Yav\u0027 AI',
    visitor: 'Вы'
  };
  var MAX_CACHE = 150;
  var MAX_TEXT = 2000;
  var RETRY_BASE = 5000;
  var RETRY_MAX = 60000;

  var sessionId = storageGet(KEYS.session) || '';
  var token = storageGet(KEYS.token) || '';
  var lastId = parseInt(storageGet(KEYS.lastId) || '0', 10) || 0;
  var messages = [];
  var seen = {};
  var isOpen = storageGet(KEYS.open) === '1';
  var unread = 0;
  var pollGen = 0;
  var retryTimer = null;
  var retryAttempt = 0;
  var createPromise = null;
  var sending = false;
  var recovering = false;
  var started = storageGet(KEYS.started) === '1';
  var hasVisitor = false;
  var noticeEl = null;
  var renderingCache = false;

  var root, toggle, badge, panel, list, form, input, sendBtn, closeBtn;

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }
  function storageRemove(key) {
    try { window.localStorage.removeItem(key); } catch (e) {}
  }
  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function apiUrl(path) {
    return apiBase + path;
  }
  function setStarted() {
    if (started) return;
    started = true;
    storageSet(KEYS.started, '1');
  }

  function buildUi() {
    root = el('div', 'yavchat-widget');

    toggle = el('button', 'yavchat-toggle');
    toggle.type = 'button';
    toggle.setAttribute('aria-label', 'Открыть чат');
    toggle.setAttribute('aria-haspopup', 'dialog');
    toggle.appendChild(el('span', 'yavchat-toggle-text', 'Чат'));
    badge = el('span', 'yavchat-badge');
    badge.hidden = true;
    toggle.appendChild(badge);
    toggle.addEventListener('click', function () { setOpen(true, true); });

    panel = el('section', 'yavchat-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Чат с Yav\u0027 AI');

    var header = el('div', 'yavchat-header');
    header.appendChild(el('div', 'yavchat-title', 'Чат с Yav\u0027 AI'));
    closeBtn = el('button', 'yavchat-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Закрыть чат');
    closeBtn.addEventListener('click', function () { setOpen(false, false); });
    header.appendChild(closeBtn);
    panel.appendChild(header);

    list = el('div', 'yavchat-messages');
    list.setAttribute('role', 'log');
    list.setAttribute('aria-live', 'polite');
    panel.appendChild(list);

    form = el('form', 'yavchat-form');
    input = el('input', 'yavchat-input');
    input.type = 'text';
    input.maxLength = MAX_TEXT;
    input.placeholder = 'Напишите сообщение…';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Сообщение');
    form.appendChild(input);

    sendBtn = el('button', 'yavchat-send', 'Отправить');
    sendBtn.type = 'submit';
    form.appendChild(sendBtn);
    form.addEventListener('submit', onFormSubmit);
    panel.appendChild(form);

    var footer = el('div', 'yavchat-footer');
    var privacy = el('a', 'yavchat-privacy', 'Политика конфиденциальности');
    privacy.href = '/privacy/';
    privacy.target = '_blank';
    privacy.rel = 'noopener';
    footer.appendChild(privacy);
    panel.appendChild(footer);

    root.appendChild(toggle);
    root.appendChild(panel);
    document.body.appendChild(root);
  }

  function updateBadge() {
    if (unread > 0) {
      badge.hidden = false;
      badge.textContent = unread > 99 ? '99+' : String(unread);
    } else {
      badge.hidden = true;
      badge.textContent = '';
    }
  }

  function setOpen(open, focus, skipCreate) {
    isOpen = !!open;
    storageSet(KEYS.open, isOpen ? '1' : '0');
    panel.hidden = !isOpen;
    toggle.hidden = isOpen;
    root.classList.toggle('yavchat-widget--open', isOpen);
    toggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    if (isOpen) {
      setStarted();
      unread = 0;
      updateBadge();
      scrollToBottom();
      if (!skipCreate && (!sessionId || !token)) createSession();
      if (focus) {
        setTimeout(function () { try { input.focus(); } catch (e) {} }, 0);
      }
    }
  }

  function scrollToBottom() {
    if (!list) return;
    list.scrollTop = list.scrollHeight;
  }

  function disableButtons() {
    if (!list) return;
    var nodes = list.querySelectorAll('.yavchat-btn');
    for (var i = 0; i < nodes.length; i++) nodes[i].disabled = true;
  }

  function clearMessages() {
    if (!list) return;
    while (list.firstChild) list.removeChild(list.firstChild);
    noticeEl = null;
  }

  function appendMessage(msg, opts) {
    if (!msg || typeof msg !== 'object') return;
    var idKey = null;
    if (msg.id !== undefined && msg.id !== null) {
      idKey = String(msg.id);
      if (seen[idKey]) return;
      seen[idKey] = true;
      var numericId = typeof msg.id === 'number' ? msg.id : parseInt(msg.id, 10);
      if (!isNaN(numericId) && numericId > lastId) lastId = numericId;
    }

    var from = msg.from === 'operator' ? 'operator' : (msg.from === 'visitor' ? 'visitor' : 'bot');
    var text = typeof msg.text === 'string' ? msg.text : '';
    var buttons = [];
    if (Array.isArray(msg.buttons)) {
      for (var i = 0; i < msg.buttons.length; i++) {
        var b = msg.buttons[i];
        if (b && typeof b.id === 'string' && typeof b.title === 'string') {
          buttons.push({ id: b.id, title: b.title });
        }
      }
    }

    if (from === 'visitor') {
      hasVisitor = true;
      setStarted();
    }

    disableButtons();

    var node = el('div', 'yavchat-msg yavchat-msg--' + from);
    node.appendChild(el('div', 'yavchat-author', LABELS[from] || LABELS.bot));
    node.appendChild(el('div', 'yavchat-text', text));

    if (buttons.length) {
      var wrap = el('div', 'yavchat-buttons');
      buttons.forEach(function (b) {
        var btn = el('button', 'yavchat-btn', b.title);
        btn.type = 'button';
        btn.addEventListener('click', function () { sendButton(b.id, btn); });
        wrap.appendChild(btn);
      });
      node.appendChild(wrap);
    }

    list.appendChild(node);

    if (!opts || !opts.cache) {
      messages.push({
        id: msg.id,
        from: from,
        text: text,
        buttons: buttons.length ? buttons : undefined,
        ts: msg.ts
      });
      if (messages.length > MAX_CACHE) messages = messages.slice(-MAX_CACHE);
      saveCache();
      storageSet(KEYS.lastId, String(lastId));
    }

    if (!renderingCache && !isOpen && started &&
        (from === 'operator' || (from === 'bot' && hasVisitor))) {
      unread += 1;
      updateBadge();
    }
    if (isOpen) scrollToBottom();
  }

  function saveCache() {
    try {
      storageSet(KEYS.messages, JSON.stringify(messages));
    } catch (e) {}
  }

  function loadCache() {
    var raw = storageGet(KEYS.messages);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      var result = [];
      for (var i = 0; i < parsed.length; i++) {
        var m = parsed[i];
        if (!m || typeof m !== 'object') continue;
        if (typeof m.text !== 'string') continue;
        if (m.from !== 'bot' && m.from !== 'operator' && m.from !== 'visitor') continue;
        result.push(m);
      }
      return result.slice(-MAX_CACHE);
    } catch (e) {
      return [];
    }
  }

  function showNotice(text, withEmail) {
    if (!list) return;
    if (noticeEl && noticeEl.parentNode) noticeEl.parentNode.removeChild(noticeEl);
    noticeEl = el('div', 'yavchat-notice');
    noticeEl.appendChild(document.createTextNode(text));
    if (withEmail) {
      var link = el('a', null, 'hello@yavai.ru');
      link.href = 'mailto:hello@yavai.ru';
      noticeEl.appendChild(link);
    }
    list.appendChild(noticeEl);
    if (isOpen) scrollToBottom();
  }

  function showUnavailable() {
    showNotice('Чат временно недоступен, напишите на ', true);
  }

  function showRateLimit() {
    showNotice('Слишком много обращений, попробуйте через минуту или напишите на ', true);
  }

  function hideUnavailable() {
    if (noticeEl && noticeEl.parentNode) noticeEl.parentNode.removeChild(noticeEl);
    noticeEl = null;
  }

  function appendDivider(text) {
    if (!list) return;
    var node = el('div', 'yavchat-notice yavchat-divider', text);
    list.appendChild(node);
    if (isOpen) scrollToBottom();
  }

  function flashNotice(text) {
    if (!list) return;
    var node = el('div', 'yavchat-notice', text);
    list.appendChild(node);
    if (isOpen) scrollToBottom();
    setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 4000);
  }

  function startPolling() {
    var gen = ++pollGen;
    (async function loop() {
      while (gen === pollGen) {
        if (!sessionId || !token) {
          await sleep(1000);
          continue;
        }
        try {
          var url = apiUrl(
            '/api/poll?session=' + encodeURIComponent(sessionId) +
            '&after=' + encodeURIComponent(String(lastId)) +
            '&wait=25'
          );
          var res = await fetch(url, {
            method: 'GET',
            headers: { 'Authorization': 'Bearer ' + token },
            cache: 'no-store'
          });
          if (gen !== pollGen) return;
          if (res.status === 401 || res.status === 404) {
            handleSessionInvalid();
            return;
          }
          if (!res.ok) throw new Error('poll ' + res.status);
          var data = await res.json();
          if (gen !== pollGen) return;
          if (Array.isArray(data)) {
            data.forEach(function (m) { appendMessage(m); });
          }
          hideUnavailable();
        } catch (e) {
          if (gen !== pollGen) return;
          showUnavailable();
          await sleep(3000);
        }
      }
    })();
  }

  function createSession() {
    if (sessionId && token) return Promise.resolve(true);
    if (createPromise) return createPromise;
    if (retryTimer) return Promise.resolve(false);

    createPromise = (async function () {
      try {
        var res = await fetch(apiUrl('/api/session'), { method: 'POST' });
        if (res.status === 429) {
          var rate = new Error('rate limit');
          rate.rateLimit = true;
          throw rate;
        }
        if (!res.ok) throw new Error('session ' + res.status);
        var data = await res.json();
        if (!data || typeof data.session !== 'string' || typeof data.token !== 'string') {
          throw new Error('bad session response');
        }
        sessionId = data.session;
        token = data.token;
        storageSet(KEYS.session, sessionId);
        storageSet(KEYS.token, token);
        lastId = 0;
        storageSet(KEYS.lastId, '0');
        messages = [];
        seen = {};
        hasVisitor = false;
        saveCache();
        hideUnavailable();
        retryAttempt = 0;
        recovering = false;
        createPromise = null;
        startPolling();
        return true;
      } catch (e) {
        createPromise = null;
        if (e && e.rateLimit) {
          showRateLimit();
          retryTimer = setTimeout(function () {
            retryTimer = null;
            createSession();
          }, RETRY_MAX);
        } else {
          showUnavailable();
          var delay = Math.min(RETRY_BASE * Math.pow(2, retryAttempt), RETRY_MAX);
          retryAttempt += 1;
          retryTimer = setTimeout(function () {
            retryTimer = null;
            createSession();
          }, delay);
        }
        return false;
      }
    })();

    return createPromise;
  }

  function handleSessionInvalid() {
    if (recovering) return;
    recovering = true;
    pollGen += 1;
    sessionId = '';
    token = '';
    lastId = 0;
    messages = [];
    seen = {};
    hasVisitor = false;
    storageRemove(KEYS.session);
    storageRemove(KEYS.token);
    storageRemove(KEYS.lastId);
    storageRemove(KEYS.messages);
    hideUnavailable();
    appendDivider('Предыдущий разговор завершён, начинаем новый.');
    createSession();
  }

  async function postSend(payload) {
    if (!sessionId || !token) {
      var noSession = new Error('no session');
      noSession.network = true;
      throw noSession;
    }
    var body = { session: sessionId };
    if (payload.text !== undefined) body.text = payload.text;
    if (payload.button !== undefined) body.button = payload.button;

    var res = await fetch(apiUrl('/api/send'), {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (res.status === 401 || res.status === 404) {
      var invalid = new Error('session invalid');
      invalid.sessionInvalid = true;
      throw invalid;
    }
    if (res.status === 429) {
      var rate = new Error('rate limit');
      rate.rateLimit = true;
      throw rate;
    }
    if (!res.ok) {
      var net = new Error('send ' + res.status);
      net.network = true;
      throw net;
    }
    return true;
  }

  function handleSendError(err) {
    if (err && err.sessionInvalid) {
      handleSessionInvalid();
      return;
    }
    if (err && err.rateLimit) {
      flashNotice('Слишком много сообщений подряд. Подождите немного.');
      return;
    }
    showUnavailable();
  }

  async function onFormSubmit(event) {
    event.preventDefault();
    if (sending) return;
    var text = (input.value || '').trim();
    if (!text) return;
    if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT);
    sending = true;
    sendBtn.disabled = true;
    setStarted();
    try {
      if (!sessionId || !token) {
        var ok = await createSession();
        if (!ok) return;
      }
      hasVisitor = true;
      await postSend({ text: text });
      input.value = '';
      hideUnavailable();
    } catch (err) {
      handleSendError(err);
    } finally {
      sending = false;
      sendBtn.disabled = false;
      if (isOpen) {
        try { input.focus(); } catch (e) {}
      }
    }
  }

  async function sendButton(buttonId, btn) {
    if (sending) return;
    sending = true;
    if (btn) btn.disabled = true;
    sendBtn.disabled = true;
    setStarted();
    try {
      if (!sessionId || !token) {
        var ok = await createSession();
        if (!ok) {
          if (btn) btn.disabled = false;
          return;
        }
      }
      hasVisitor = true;
      await postSend({ button: buttonId });
      hideUnavailable();
    } catch (err) {
      if (btn) btn.disabled = false;
      handleSendError(err);
    } finally {
      sending = false;
      sendBtn.disabled = false;
    }
  }

  function init() {
    buildUi();

    var cache = loadCache();
    if (cache.length) {
      var maxCached = 0;
      cache.forEach(function (m) {
        var n = typeof m.id === 'number' ? m.id : parseInt(m.id, 10);
        if (!isNaN(n) && n > maxCached) maxCached = n;
        if (m.from === 'visitor') hasVisitor = true;
      });
      if (maxCached > lastId) lastId = maxCached;
      renderingCache = true;
      messages = cache.slice(-MAX_CACHE);
      cache.forEach(function (m) { appendMessage(m, { cache: true }); });
      renderingCache = false;
      storageSet(KEYS.lastId, String(lastId));
    } else {
      lastId = 0;
      storageSet(KEYS.lastId, '0');
    }

    if (hasVisitor) setStarted();

    setOpen(isOpen, false, true);

    if (sessionId && token) {
      setStarted();
      startPolling();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
