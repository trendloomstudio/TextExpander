const DOMAINS = {
  WHATSAPP: 'web.whatsapp.com',
  WHATSAPP_ALL: '*.whatsapp.com',
  INSTAGRAM: 'instagram.com',
  INSTAGRAM_ALL: '*.instagram.com',
};

let activeSnippets = [];
let undoStack = [];
let isExpanding = false;
let isComposing = false;
let expandTimers = new WeakMap();
let usageBatch = new Set();
let usageTimer = null;
let counters = {};
let sequences = {};
let envStore = {};
let activePrefix = '';
let autoCorrectMap = {};
let enableAutoCorrect = true;
let cursorTabIndex = 0;
let cursorTabElements = [];
let cycleState = {};
let lastTypedPrefix = '';
let autoCompleteTimer = null;
let autoCompleteEl = null;

function normalizeData(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];
  return Object.entries(data).map(([shortcut, expansion]) => ({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    shortcut,
    expansion: typeof expansion === 'object' ? expansion.expansion : expansion,
    category: typeof expansion === 'object' ? expansion.category || '' : '',
    enabled: typeof expansion === 'object' ? expansion.enabled !== false : true,
    usageCount: typeof expansion === 'object' ? expansion.usageCount || 0 : 0,
    domainRules: typeof expansion === 'object' ? expansion.domainRules || '' : '',
    createdAt: typeof expansion === 'object' ? expansion.createdAt || Date.now() : Date.now(),
    pinned: typeof expansion === 'object' ? !!expansion.pinned : false,
    priority: typeof expansion === 'object' ? expansion.priority || 0 : 0,
    htmlMode: typeof expansion === 'object' ? !!expansion.htmlMode : false,
    tags: typeof expansion === 'object' && Array.isArray(expansion.tags) ? expansion.tags : [],
    cycle: typeof expansion === 'object' && Array.isArray(expansion.cycle) ? expansion.cycle : null
  }));
}

function generateSelector(el) {
  if (el.id) return '#' + CSS.escape(el.id);
  if (el === document.body) return 'body';
  let path = [];
  let current = el;
  while (current && current !== document.body && current !== document.documentElement) {
    let selector = current.tagName.toLowerCase();
    if (current.id) { path.unshift('#' + CSS.escape(current.id)); break; }
    if (current.className && typeof current.className === 'string') {
      const classes = current.className.trim().split(/\s+/).slice(0, 2).map(c => '.' + CSS.escape(c)).join('');
      if (classes) selector += classes;
    }
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(c => c.tagName === current.tagName);
      if (siblings.length > 1) {
        const idx = siblings.indexOf(current) + 1;
        selector += ':nth-of-type(' + idx + ')';
      }
    }
    path.unshift(selector);
    current = current.parentElement;
  }
  return path.join(' > ') || 'body';
}

function resolveSelector(selector) {
  try { return document.querySelector(selector); } catch { return null; }
}

function isEditable(el) {
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

function getText(el) {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return el.value;
  return el.innerText || '';
}

function setText(el, text, dispatchInput = true) {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    el.value = text;
    if (dispatchInput) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  } else {
    const sel = window.getSelection();
    const range = sel.getRangeAt(0);
    if (range) {
      range.deleteContents();
      range.insertNode(document.createTextNode(text));
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      el.innerText = text;
    }
    if (dispatchInput) {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}

function insertHtml(el, html) {
  const sel = window.getSelection();
  if (sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    range.deleteContents();
    const frag = range.createContextualFragment(html);
    range.insertNode(frag);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else {
    el.innerHTML = html;
  }
}

function getCursor(el) {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return el.selectionStart;
  const sel = window.getSelection();
  if (sel.rangeCount === 0) return 0;
  const range = sel.getRangeAt(0);
  const textNode = range.startContainer;
  if (textNode.nodeType === 3) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let charCount = 0;
    let node;
    while (node = walker.nextNode()) {
      if (node === textNode) return charCount + range.startOffset;
      charCount += (node.textContent || '').length;
    }
  }
  return range.startOffset;
}

function setCursor(el, pos) {
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
    el.setSelectionRange(pos, pos);
    el.focus();
    return;
  }
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  let charCount = 0;
  let node, lastNode;
  while (node = walker.nextNode()) {
    const len = (node.textContent || '').length;
    if (charCount + len >= pos) {
      const range = document.createRange();
      range.setStart(node, Math.min(Math.max(0, pos - charCount), len));
      range.collapse(true);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      el.focus();
      el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    charCount += len;
    lastNode = node;
  }
  if (lastNode) {
    const len = (lastNode.textContent || '').length;
    const range = document.createRange();
    range.setStart(lastNode, len);
    range.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    el.focus();
  }
  el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
}

function isWordBoundary(text, endIdx) {
  if (endIdx <= 0) return true;
  return /[\s\n\r\t.,!?;:()\[\]{}"'\-–—·… \u00A0\u2000-\u200A\u2028\u2029]/.test(text[endIdx - 1]);
}

function uuidv4() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return (hash >>> 0).toString(36);
}

function formatDate(now, fmt) {
  if (!fmt) return now.toLocaleDateString();
  const pad = (n) => String(n).padStart(2, '0');
  const map = {
    YYYY: now.getFullYear(), YY: String(now.getFullYear()).slice(-2),
    MM: pad(now.getMonth() + 1), M: now.getMonth() + 1,
    DD: pad(now.getDate()), D: now.getDate(),
    HH: pad(now.getHours()), H: now.getHours(),
    hh: pad(now.getHours() % 12 || 12), h: now.getHours() % 12 || 12,
    mm: pad(now.getMinutes()), ss: pad(now.getSeconds()),
    A: now.getHours() >= 12 ? 'PM' : 'AM', a: now.getHours() >= 12 ? 'pm' : 'am'
  };
  let result = fmt;
  for (const [key, val] of Object.entries(map)) result = result.replace(key, String(val));
  return result;
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return 'never';
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours + 'h ago';
  const days = Math.floor(hours / 24);
  if (days < 30) return days + 'd ago';
  return new Date(timestamp).toLocaleDateString();
}

function evaluateCondition(condition) {
  const trimmed = condition.trim().toLowerCase();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  const dayMatch = trimmed.match(/^day=([a-z]+)$/i);
  if (dayMatch) {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[new Date().getDay()] === dayMatch[1].toLowerCase();
  }
  const timeMatch = trimmed.match(/^time([<>=]+)(\d{1,2})(?::(\d{2}))?$/);
  if (timeMatch) {
    const now = new Date();
    const currentMin = now.getHours() * 60 + now.getMinutes();
    const op = timeMatch[1];
    const targetMin = parseInt(timeMatch[2]) * 60 + (parseInt(timeMatch[3]) || 0);
    if (op === '>') return currentMin > targetMin;
    if (op === '<') return currentMin < targetMin;
    if (op === '>=') return currentMin >= targetMin;
    if (op === '<=') return currentMin <= targetMin;
    if (op === '==') return currentMin === targetMin;
  }
  const domainMatch = trimmed.match(/^domain=([a-z0-9.*-]+)$/i);
  if (domainMatch) {
    const pattern = domainMatch[1].toLowerCase();
    const host = location.hostname.toLowerCase();
    if (pattern.startsWith('*.')) return host.endsWith(pattern.slice(1));
    return host === pattern || host.endsWith('.' + pattern);
  }
  return true;
}

async function expandVars(text, target) {
  const now = new Date();
  let result = text
    .replace(/\{\{date\}\}/gi, now.toLocaleDateString())
    .replace(/\{\{time\}\}/gi, now.toLocaleTimeString())
    .replace(/\{\{datetime\}\}/gi, now.toLocaleString())
    .replace(/\{\{day\}\}/gi, now.toLocaleDateString(undefined, { weekday: 'long' }));

  result = result.replace(/\{\{date:([^}]+)\}\}/gi, (_, fmt) => formatDate(now, fmt.trim()));
  result = result.replace(/\{\{random:([^}]+)\}\}/gi, (_, opts) => {
    const parts = opts.split(',').map(s => s.trim());
    return parts[Math.floor(Math.random() * parts.length)];
  });
  result = result.replace(/\{\{url\}\}/gi, location.href);
  result = result.replace(/\{\{selection\}\}/gi, () => {
    const sel = window.getSelection();
    return sel ? sel.toString().trim() : '';
  });
  result = result.replace(/\{\{useragent\}\}/gi, navigator.userAgent);
  result = result.replace(/\{\{uuid\}\}/gi, () => uuidv4());

  result = result.replace(/\{\{=([^}]+)\}\}/gi, (_, expr) => {
    try {
      const sanitized = expr.replace(/[^0-9+\-*/.()%\s]/g, '');
      return String(Function('"use strict"; return (' + sanitized + ')')() ?? '');
    } catch { return '{{error:expr}}'; }
  });

  result = result.replace(/\{\{counter:([^}]+)\}\}/gi, (_, name) => {
    const key = name.trim();
    if (!counters[key]) counters[key] = 1; else counters[key]++;
    saveCounters();
    return String(counters[key]);
  });

  result = result.replace(/\{\{reset_counter:([^}]+)\}\}/gi, (_, name) => {
    counters[name.trim()] = 0; saveCounters(); return '';
  });

  result = result.replace(/\{\{seq:([^}]+)\}\}/gi, (_, def) => {
    const parts = def.split(':').map(s => s.trim());
    const name = parts[0] || 'default';
    if (!sequences[name]) sequences[name] = parseInt(parts[1]) || 1;
    const step = parseInt(parts[2]) || 1;
    const val = sequences[name];
    sequences[name] += step;
    saveSequences();
    return String(val);
  });

  result = result.replace(/\{\{reset_seq:([^}]+)\}\}/gi, (_, def) => {
    const parts = def.split(':').map(s => s.trim());
    sequences[parts[0] || 'default'] = parseInt(parts[1]) || 1; saveSequences(); return '';
  });

  result = result.replace(/\{\{hash:([^}]+)\}\}/gi, (_, content) => {
    return simpleHash(content.trim());
  });

  result = result.replace(/\{\{base64:(.+?)\}\}/gi, (_, content) => {
    try { return btoa(content.trim()); } catch { return '{{error:base64}}'; }
  });

  result = result.replace(/\{\{base64decode:(.+?)\}\}/gi, (_, content) => {
    try { return atob(content.trim()); } catch { return '{{error:base64decode}}'; }
  });

  result = result.replace(/\{\{env:([^}]+)\}\}/gi, (_, name) => {
    return envStore[name.trim()] || '';
  });

  result = result.replace(/\{\{lang:([^}]+)\}\}/gi, (_, fmt) => {
    const parts = fmt.trim().split(':');
    const locale = parts[0] || navigator.language;
    const type = (parts[1] || 'date').toLowerCase();
    try {
      if (type === 'date') return now.toLocaleDateString(locale);
      if (type === 'time') return now.toLocaleTimeString(locale);
      if (type === 'datetime') return now.toLocaleString(locale);
      return now.toLocaleString(locale);
    } catch { return now.toLocaleDateString(); }
  });

  result = result.replace(/\{\{if:([^}]+)\}\}([\s\S]*?)\{\{else\}\}([\s\S]*?)\{\{end\}\}/gi, (_, cond, ifVal, elseVal) => {
    return evaluateCondition(cond) ? ifVal : elseVal;
  });

  result = result.replace(/\{\{if:([^}]+)\}\}([\s\S]*?)\{\{end\}\}/gi, (_, cond, ifVal) => {
    return evaluateCondition(cond) ? ifVal : '';
  });

  return result;
}

function findShortcutAtEnd(text, shortcut) {
  const clean = text.replace(/[\s\u200B-\u200D\uFEFF\u00A0]+$/g, '');
  if (clean.endsWith(shortcut)) return clean.length - shortcut.length;
  const ci = clean.toLowerCase().lastIndexOf(shortcut.toLowerCase());
  if (ci >= 0 && ci + shortcut.length === clean.length) return ci;
  return -1;
}

function saveCounters() {
  chrome.storage.local.set({ expanderCounters: counters }).catch(() => {});
}

function loadCounters() {
  chrome.storage.local.get('expanderCounters', (r) => {
    if (r.expanderCounters) counters = r.expanderCounters;
  });
}

function saveSequences() {
  chrome.storage.local.set({ expanderSeqs: sequences }).catch(() => {});
}

function loadSequences() {
  chrome.storage.local.get('expanderSeqs', (r) => {
    if (r.expanderSeqs) sequences = r.expanderSeqs;
  });
}

function showModal(options, title) {
  return new Promise((resolve) => {
    const existing = document.getElementById('te-modal-shadow');
    if (existing) existing.remove();

    const shadowHost = document.createElement('div');
    shadowHost.id = 'te-modal-shadow';
    shadowHost.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;';
    const shadow = shadowHost.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      .overlay{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}
      .box{background:#fff;border-radius:8px;padding:16px;min-width:220px;box-shadow:0 8px 32px rgba(0,0,0,0.2);max-height:80vh;overflow-y:auto;}
      @media(prefers-color-scheme:dark){.overlay{background:rgba(0,0,0,0.5)}.box{background:#1e293b;color:#f1f5f9}}
      .title{font-size:13px;font-weight:600;margin-bottom:10px;color:inherit;}
      .btn{display:block;width:100%;padding:6px 12px;margin:2px 0;border:1px solid #e2e8f0;border-radius:4px;background:#f8fafc;cursor:pointer;font-size:12px;text-align:left;color:#1e293b;transition:background 0.15s;}
      .btn:hover{background:#e0e7ff;}
      .cancel{display:block;width:100%;padding:6px 12px;margin-top:4px;border:1px solid transparent;border-radius:4px;background:transparent;cursor:pointer;font-size:11px;color:#64748b;}
      .cancel:hover{background:#f1f5f9;}
    `;

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    const box = document.createElement('div');
    box.className = 'box';

    if (title) {
      const h = document.createElement('div');
      h.className = 'title';
      h.textContent = title;
      box.appendChild(h);
    }

    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = opt;
      btn.addEventListener('click', () => { shadowHost.remove(); resolve(opt); });
      box.appendChild(btn);
    });

    const cancel = document.createElement('button');
    cancel.className = 'cancel';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => { shadowHost.remove(); resolve(''); });
    box.appendChild(cancel);

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { shadowHost.remove(); resolve(''); }
    });

    overlay.appendChild(box);
    shadow.appendChild(style);
    shadow.appendChild(overlay);
    document.body.appendChild(shadowHost);
    shadow.querySelector('.btn')?.focus();
  });
}

async function expandClipboard(text) {
  if (!/\{\{clipboard\}\}/i.test(text)) return text;
  try {
    const clip = await navigator.clipboard.readText();
    return text.replace(/\{\{clipboard\}\}/gi, clip || '');
  } catch {
    return text.replace(/\{\{clipboard\}\}/gi, '');
  }
}

async function expandFetch(text) {
  const matches = text.match(/\{\{fetch:([^}]+)\}\}/gi);
  if (!matches) return text;
  let result = text;
  for (const match of matches) {
    const url = match.slice(8, -2).trim();
    try {
      const response = await fetch(url);
      const body = await response.text();
      result = result.replace(match, body.substring(0, 10000));
    } catch {
      result = result.replace(match, '{{error:fetch}}');
    }
  }
  return result;
}

function findCustomPlaceholders(text) {
  const reserved = new Set(['date', 'time', 'datetime', 'day', 'cursor', 'random', 'clipboard', 'url', 'selection', 'select', 'uuid', 'useragent', 'env', 'fetch', 'hash', 'base64', 'base64decode', 'counter', 'reset_counter', 'seq', 'reset_seq', 'if', 'else', 'end', 'lang', 'html']);
  const matches = text.match(/\{\{([a-zA-Z]\w*)\}\}/g);
  if (!matches) return [];
  return [...new Set(matches.map(m => m.slice(2, -2)).filter(n => !reserved.has(n.toLowerCase())))];
}

async function expandNested(text, depth = 0) {
  if (depth > 3) return text;
  let result = await expandVars(text);
  for (const s of activeSnippets) {
    if (!s.enabled) continue;
    if (result.includes(s.shortcut)) {
      const nested = await expandNested(s.expansion, depth + 1);
      result = result.replace(s.shortcut, nested);
    }
  }
  return result;
}

async function expandSelectVars(text) {
  let result = text;
  const selectRegex = /\{\{select:([^}]+)\}\}/gi;
  let match;
  while ((match = selectRegex.exec(result)) !== null) {
    const options = match[1].split('|').map(s => s.trim()).filter(Boolean);
    if (options.length > 0) {
      const chosen = await showModal(options, 'Choose an option:');
      result = result.replace(match[0], chosen);
      selectRegex.lastIndex = 0;
    }
  }
  return result;
}

function matchesDomain(rule) {
  if (!rule) return true;
  const patterns = rule.split(',').map(p => p.trim().toLowerCase());
  const host = location.hostname.toLowerCase();
  return patterns.some(p => {
    if (p.startsWith('*.')) return host.endsWith(p.slice(1));
    if (p.startsWith('/') && p.endsWith('/')) { try { return new RegExp(p.slice(1, -1), 'i').test(host); } catch { return false; } }
    return host === p || host.endsWith('.' + p);
  });
}

function saveUndo(el, oldText, oldCursor) {
  const selector = generateSelector(el);
  undoStack.push({ selector, oldText, oldCursor, timestamp: Date.now() });
  if (undoStack.length > 50) undoStack.shift();
}

function updateUsage(snippet) {
  if (!snippet.id) return;
  usageBatch.add(snippet.id);
  if (usageTimer) clearTimeout(usageTimer);
  usageTimer = setTimeout(() => {
    const ids = [...usageBatch];
    usageBatch.clear();
    usageTimer = null;
    chrome.storage.sync.get(['snippets'], (r) => {
      const list = normalizeData(r.snippets);
      let changed = false;
      for (const id of ids) {
        const found = list.find(x => x.id === id);
        if (found) {
          found.usageCount = (found.usageCount || 0) + 1;
          found.lastUsedAt = Date.now();
          changed = true;
        }
      }
      if (changed) chrome.storage.sync.set({ snippets: list });
    });
  }, 2000);
}

function applyCase(text, typedShortcut, originalShortcut) {
  if (typedShortcut === originalShortcut.toUpperCase()) return text.toUpperCase();
  if (typedShortcut === originalShortcut.charAt(0).toUpperCase() + originalShortcut.slice(1)) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  const words = text.split(' ');
  const typedWords = typedShortcut.split(' ');
  const origWords = originalShortcut.split(' ');
  if (words.length === typedWords.length && typedWords.length === origWords.length) {
    return words.map((w, i) => {
      if (typedWords[i] === origWords[i].toUpperCase()) return w.toUpperCase();
      if (typedWords[i] === origWords[i].charAt(0).toUpperCase() + origWords[i].slice(1)) {
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      }
      return w;
    }).join(' ');
  }
  return text;
}

const defaultAutoCorrect = {
  'teh': 'the', 'adn': 'and', 'thier': 'their', 'recieve': 'receive',
  'wierd': 'weird', 'acheive': 'achieve', 'beleive': 'believe',
  'seperate': 'separate', 'definately': 'definitely', 'occured': 'occurred',
  'occuring': 'occurring', 'occurance': 'occurrence', 'alot': 'a lot',
  'cant': "can't", 'dont': "don't", 'wont': "won't",
  'didnt': "didn't", 'couldnt': "couldn't", 'wouldnt': "wouldn't",
  'shouldnt': "shouldn't", 'isnt': "isn't", 'arent': "aren't",
  'wasnt': "wasn't", 'werent': "weren't", 'hasnt': "hasn't",
  'havent': "haven't", 'hadnt': "hadn't", 'doesnt': "doesn't",
  'neednt': "needn't", 'ive': "I've", 'im': "I'm", 'ill': "I'll",
  'id': "I'd", 'youre': "you're", 'theyre': "they're", 'theyll': "they'll",
  'weve': "we've", 'weare': "we are", 'its': "it's",
};

function tryAutoCorrect(target) {
  if (!enableAutoCorrect) return false;
  const text = getText(target);
  const cursor = getCursor(target);
  const before = text.substring(0, cursor);
  const words = before.split(/\s+/);
  const lastWord = words[words.length - 1];
  if (!lastWord) return false;
  const lower = lastWord.toLowerCase();
  if (autoCorrectMap[lower] && lower !== autoCorrectMap[lower]) {
    const correction = autoCorrectMap[lower];
    const prefix = text.substring(0, cursor - lastWord.length);
    const after = text.substring(cursor);
    const newText = prefix + correction + after;
    setText(target, newText);
    setCursor(target, prefix.length + correction.length);
    return true;
  }
  return false;
}

function tryRegexShortcut(target, text, cursor, before) {
  const match = before.match(/(\s|^)(\/[^/]+\/[a-z]*)$/);
  if (!match) return null;
  const fullMatch = match[2];
  try {
    const slashIdx = fullMatch.lastIndexOf('/');
    const pattern = fullMatch.slice(1, slashIdx);
    const flags = fullMatch.slice(slashIdx + 1);
    const regex = new RegExp(pattern, flags);
    const matchesRegex = [];
    for (const s of activeSnippets) {
      if (!s.enabled) continue;
      if (!s.shortcut.startsWith('/') || !s.shortcut.endsWith('/')) continue;
      const innerSlashIdx = s.shortcut.lastIndexOf('/');
      const sPattern = s.shortcut.slice(1, innerSlashIdx);
      const sFlags = s.shortcut.slice(innerSlashIdx + 1);
      try {
        const sRegex = new RegExp(sPattern, sFlags);
        if (sRegex.source === regex.source && sRegex.flags === regex.flags) matchesRegex.push(s);
      } catch {}
    }
    return matchesRegex.length > 0 ? matchesRegex : null;
  } catch { return null; }
}

function getCycleExpansion(snippet) {
  if (!snippet.cycle || !Array.isArray(snippet.cycle) || snippet.cycle.length === 0) return snippet.expansion;
  if (!cycleState[snippet.id]) cycleState[snippet.id] = 0;
  const idx = cycleState[snippet.id];
  cycleState[snippet.id] = (idx + 1) % snippet.cycle.length;
  return snippet.cycle[idx];
}

function showAutoComplete(target, before) {
  hideAutoComplete();
  if (!activePrefix || !before.endsWith(activePrefix)) return;
  const typed = before.split(/\s+/).pop() || '';
  if (!typed || typed.length < 1) return;

  const matches = activeSnippets.filter(s => {
    if (!s.enabled) return false;
    if (!matchesDomain(s.domainRules)) return false;
    return s.shortcut.toLowerCase().startsWith(typed.toLowerCase());
  }).sort((a, b) => (b.priority || 0) - (a.priority || 0)).slice(0, 8);

  if (matches.length === 0) return;

  const shadowHost = document.createElement('div');
  shadowHost.id = 'te-autocomplete';
  shadowHost.style.cssText = 'position:fixed;z-index:2147483646;';
  const shadow = shadowHost.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    .box{background:#fff;border:1px solid #e2e8f0;border-radius:6px;box-shadow:0 4px 16px rgba(0,0,0,0.15);overflow:hidden;min-width:180px;max-width:320px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}
    @media(prefers-color-scheme:dark){.box{background:#1e293b;border-color:#334155;color:#f1f5f9}}
    .item{padding:6px 10px;cursor:pointer;display:flex;align-items:center;gap:6px;font-size:11px;border-bottom:1px solid #f1f5f9;transition:background 0.1s;}
    .item:hover,.item.selected{background:#e0e7ff;}
    .shortcut{font-family:monospace;font-weight:600;color:#4f46e5;background:#e0e7ff;padding:1px 4px;border-radius:2px;font-size:10px;}
    .preview{color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;}
  `;

  const box = document.createElement('div');
  box.className = 'box';

  let selectedIdx = 0;

  matches.forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'item' + (i === 0 ? ' selected' : '');
    item.innerHTML = `<span class="shortcut">${s.shortcut}</span><span class="preview">${s.expansion.substring(0, 40)}</span>`;
    item.addEventListener('click', () => {
      hideAutoComplete();
      expandSpecific(target, s);
    });
    item.addEventListener('mouseenter', () => {
      box.querySelectorAll('.item').forEach((el, j) => el.classList.toggle('selected', j === i));
    });
    box.appendChild(item);
  });

  const rect = target.getBoundingClientRect();
  const cursor = getCursor(target);
  shadowHost.style.left = (rect.left + 10) + 'px';
  shadowHost.style.top = (rect.top + 24) + 'px';

  autoCompleteEl = { host: shadowHost, matches, box, selectedIdx };
  shadow.appendChild(style);
  shadow.appendChild(box);
  document.body.appendChild(shadowHost);
}

function hideAutoComplete() {
  if (autoCompleteEl) {
    autoCompleteEl.host.remove();
    autoCompleteEl = null;
  }
}

function selectRangeInText(el, start, end) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  let charCount = 0, startNode, startOffset, endNode, endOffset;
  let node;
  while (node = walker.nextNode()) {
    const len = (node.textContent || '').length;
    if (startNode === undefined && charCount + len >= start) {
      startNode = node; startOffset = Math.min(Math.max(0, start - charCount), len);
    }
    if (endNode === undefined && charCount + len >= end) {
      endNode = node; endOffset = Math.min(Math.max(0, end - charCount), len);
      break;
    }
    charCount += len;
  }
  if (startNode === undefined) return false;
  if (endNode === undefined) { endNode = startNode; endOffset = (startNode.textContent || '').length; }
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
  return true;
}

function replaceContentEditable(target, text, shortcutLen) {
  const cursorPos = getCursor(target);
  const startPos = Math.max(0, cursorPos - shortcutLen);
  if (selectRangeInText(target, startPos, cursorPos)) {
    try {
      document.execCommand('insertText', false, text);
      target.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    } catch {}
  }
  const sel = window.getSelection();
  if (sel.rangeCount === 0) { target.textContent = text; target.dispatchEvent(new Event('input', { bubbles: true })); return; }
  const range = sel.getRangeAt(0);
  range.deleteContents();
  range.insertNode(document.createTextNode(text));
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
  target.dispatchEvent(new Event('input', { bubbles: true }));
}

async function expandSpecific(target, s, customText) {
  const text = getText(target);
  const cursor = getCursor(target);
  const before = text.substring(0, cursor);

  let idx = findShortcutAtEnd(before, s.shortcut);
  if (idx < 0) idx = before.length;

  saveUndo(target, text, cursor);

  let expansion = customText || s.expansion;
  if (s.cycle) expansion = getCycleExpansion(s);

  expansion = await expandNested(expansion);
  expansion = await expandClipboard(expansion);
  expansion = await expandSelectVars(expansion);
  expansion = await expandFetch(expansion);

  const placeholders = findCustomPlaceholders(expansion);
  for (const ph of placeholders) {
    const val = prompt(`Enter value for "${ph}":`);
    if (val !== null) expansion = expansion.replace(new RegExp(`\\{\\{${ph}\\}\\}`, 'gi'), val);
    else expansion = expansion.replace(new RegExp(`\\{\\{${ph}\\}\\}`, 'gi'), '');
  }

  if (s.htmlMode && target.isContentEditable) {
    insertHtml(target, expansion);
    isExpanding = false;
    updateUsage(s);
    return true;
  }

  const cursorPositions = [];
  let cursorIdx = expansion.indexOf('{{cursor}}');
  while (cursorIdx >= 0 && cursorPositions.length < 10) {
    cursorPositions.push(cursorIdx);
    cursorIdx = expansion.indexOf('{{cursor}}', cursorIdx + 1);
  }
  expansion = expansion.replace(/\{\{cursor\}\}/g, '');

  isExpanding = true;
  const newText = text.substring(0, idx) + expansion + text.substring(idx + s.shortcut.length);

  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
    target.value = newText;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (s.htmlMode) {
    insertHtml(target, expansion);
  } else {
    replaceContentEditable(target, expansion, s.shortcut.length);
  }

  if (cursorPositions.length > 0) {
    setCursor(target, idx + cursorPositions[0]);
    cursorTabIndex = 0;
    cursorTabElements = cursorPositions.map(p => idx + p).slice(1);
  } else {
    setCursor(target, idx + expansion.length);
    cursorTabElements = [];
  }

  isExpanding = false;
  updateUsage(s);
  return true;
}

async function tryExpand(target) {
  const text = getText(target);
  const cursor = getCursor(target);
  const before = text.substring(0, cursor);

  const snippetsByPriority = [...activeSnippets].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const regexSnippets = tryRegexShortcut(target, text, cursor, before);
  const snippetsToCheck = regexSnippets || snippetsByPriority;

  for (const s of snippetsToCheck) {
    if (!s.enabled) continue;
    if (!matchesDomain(s.domainRules)) continue;

    let shortcut = s.shortcut;
    let idx;

    if (regexSnippets) {
      const regexMatch = before.match(/(\s|^)(\/[^/]+\/[a-z]*)$/);
      if (regexMatch) { idx = cursor - regexMatch[2].length; shortcut = regexMatch[2]; }
      else continue;
    } else {
      idx = findShortcutAtEnd(before, shortcut);
    }

    if (idx < 0) continue;
    if (!isWordBoundary(before, idx)) continue;

    const afterShortcut = text.substring(idx + shortcut.length).replace(/[\s\u200B-\u200D\uFEFF\u00A0]+$/, '');
    if (afterShortcut.length > 0 && !/[\s\n\r\t.,!?;:()\[\]{}"'\-–—]/.test(afterShortcut[0]) && afterShortcut[0] !== undefined) continue;

    if (activePrefix && !shortcut.startsWith(activePrefix)) continue;

    saveUndo(target, text, cursor);

    const typedShortcut = before.substring(idx, idx + shortcut.length);
    let expansion = s.cycle ? getCycleExpansion(s) : s.expansion;

    expansion = await expandNested(expansion);
    expansion = await expandClipboard(expansion);
    expansion = await expandSelectVars(expansion);
    expansion = await expandFetch(expansion);

    expansion = expansion.replace(/\{\{expand:([^}]+)\}\}/gi, (_, short) => {
      const nested = activeSnippets.find(x => x.shortcut.trim() === short.trim());
      if (nested) return nested.expansion;
      return '';
    });

    const placeholders = findCustomPlaceholders(expansion);
    for (const ph of placeholders) {
      const val = prompt(`Enter value for "${ph}":`);
      if (val !== null) expansion = expansion.replace(new RegExp(`\\{\\{${ph}\\}\\}`, 'gi'), val);
      else expansion = expansion.replace(new RegExp(`\\{\\{${ph}\\}\\}`, 'gi'), '');
    }

    expansion = applyCase(expansion, typedShortcut, shortcut);

    if (s.htmlMode && target.isContentEditable) {
      insertHtml(target, expansion);
      isExpanding = false;
      updateUsage(s);
      return true;
    }

    const cursorPositions = [];
    let cursorIdx = expansion.indexOf('{{cursor}}');
    while (cursorIdx >= 0 && cursorPositions.length < 10) {
      cursorPositions.push(cursorIdx);
      cursorIdx = expansion.indexOf('{{cursor}}', cursorIdx + 1);
    }
    expansion = expansion.replace(/\{\{cursor\}\}/g, '');

    isExpanding = true;
    const newText = text.substring(0, idx) + expansion + text.substring(idx + shortcut.length);

    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      target.value = newText;
      target.dispatchEvent(new Event('input', { bubbles: true }));
      target.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (s.htmlMode) {
      insertHtml(target, expansion);
    } else {
      replaceContentEditable(target, expansion, shortcut.length);
    }

    if (cursorPositions.length > 0) {
      setCursor(target, idx + cursorPositions[0]);
      cursorTabIndex = 0;
      cursorTabElements = cursorPositions.map(p => idx + p).slice(1);
    } else {
      setCursor(target, idx + expansion.length);
      cursorTabElements = [];
    }

    isExpanding = false;
    updateUsage(s);
    return true;
  }

  if (!regexSnippets && tryAutoCorrect(target)) return true;
  return false;
}

function loadSettings() {
  chrome.storage.sync.get(['prefix', 'autoCorrectMap', 'enableAutoCorrect'], (r) => {
    activePrefix = r.prefix || '';
    autoCorrectMap = r.autoCorrectMap || defaultAutoCorrect;
    enableAutoCorrect = r.enableAutoCorrect !== false;
  });
}

function loadEnv() {
  chrome.storage.sync.get('envStore', (r) => {
    if (r.envStore) envStore = r.envStore;
  });
}

chrome.storage.sync.get(['snippets'], (result) => {
  activeSnippets = normalizeData(result.snippets);
  loadSettings();
  loadCounters();
  loadSequences();
  loadEnv();
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.snippets) activeSnippets = normalizeData(changes.snippets.newValue);
  if (changes.prefix) activePrefix = changes.prefix.newValue || '';
  if (changes.autoCorrectMap) autoCorrectMap = changes.autoCorrectMap.newValue || defaultAutoCorrect;
  if (changes.enableAutoCorrect !== undefined) enableAutoCorrect = changes.enableAutoCorrect.newValue !== false;
  if (changes.envStore) envStore = changes.envStore.newValue || {};
});

document.addEventListener('input', (e) => {
  if (!isEditable(e.target) || isExpanding || isComposing) return;
  const existing = expandTimers.get(e.target);
  if (existing) cancelAnimationFrame(existing);
  const timer = requestAnimationFrame(() => {
    expandTimers.delete(e.target);
    const target = e.target;
    const text = getText(target);
    const cursor = getCursor(target);
    const before = text.substring(0, cursor);
    const lastChar = before.slice(-1);
    if (activePrefix && lastChar === activePrefix && before.length > 1) {
      showAutoComplete(target, before);
    } else {
      hideAutoComplete();
    }
    tryExpand(target);
  });
  expandTimers.set(e.target, timer);
});

document.addEventListener('keydown', (e) => {
  const target = e.target;
  if (!isEditable(target) || isComposing) return;

  if (autoCompleteEl && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === 'Escape')) {
    const items = autoCompleteEl.box.querySelectorAll('.item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      autoCompleteEl.selectedIdx = Math.min(autoCompleteEl.selectedIdx + 1, items.length - 1);
      items.forEach((el, i) => el.classList.toggle('selected', i === autoCompleteEl.selectedIdx));
      if (items[autoCompleteEl.selectedIdx]) items[autoCompleteEl.selectedIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      autoCompleteEl.selectedIdx = Math.max(autoCompleteEl.selectedIdx - 1, 0);
      items.forEach((el, i) => el.classList.toggle('selected', i === autoCompleteEl.selectedIdx));
    } else if (e.key === 'Enter' && items[autoCompleteEl.selectedIdx]) {
      e.preventDefault();
      const s = autoCompleteEl.matches[autoCompleteEl.selectedIdx];
      hideAutoComplete();
      if (s) expandSpecific(target, s);
    } else if (e.key === 'Escape') {
      hideAutoComplete();
    }
    return;
  }

  if (e.key === 'Tab' || e.key === 'Enter') {
    if (cursorTabElements.length > 0 && e.key === 'Tab') {
      cursorTabIndex = Math.min(cursorTabIndex + 1, cursorTabElements.length);
      if (cursorTabIndex < cursorTabElements.length) {
        setCursor(target, cursorTabElements[cursorTabIndex]);
        e.preventDefault();
        return;
      }
      cursorTabElements = [];
    }
    if (tryExpand(target)) e.preventDefault();
  }

  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && undoStack.length > 0) {
    const last = undoStack[undoStack.length - 1];
    let resolved = resolveSelector(last.selector);
    if (!resolved) {
      for (let i = undoStack.length - 2; i >= 0; i--) {
        resolved = resolveSelector(undoStack[i].selector);
        if (resolved) break;
      }
    }
    if (resolved && (resolved === target || (target.isContentEditable && resolved === target))) {
      undoStack.pop();
      setText(resolved, last.oldText);
      setCursor(resolved, last.oldCursor);
      e.preventDefault();
    }
  }
});

document.addEventListener('paste', () => {
  const target = document.activeElement;
  if (!isEditable(target) || isExpanding) return;
  setTimeout(() => tryExpand(target), 10);
});

document.addEventListener('compositionstart', () => { isComposing = true; });
document.addEventListener('compositionend', (e) => {
  isComposing = false;
  const target = e.target;
  if (!isEditable(target) || isExpanding) return;
  setTimeout(() => tryExpand(target), 50);
});

document.addEventListener('focusin', (e) => {
  if (isEditable(e.target)) {
    const existing = expandTimers.get(e.target);
    if (existing) cancelAnimationFrame(existing);
  }
});

let editorObserver = null;
function observeContenteditables() {
  if (editorObserver) editorObserver.disconnect();
  editorObserver = new MutationObserver(() => {
    const editor = document.activeElement;
    if (editor && isEditable(editor) && !expandTimers.has(editor)) {
      expandTimers.set(editor, null);
    }
  });
  editorObserver.observe(document.body, { childList: true, subtree: true, attributes: false });
}
if (document.body) observeContenteditables();
else document.addEventListener('DOMContentLoaded', observeContenteditables);

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'save-selection') {
    const shortcut = prompt('Shortcut for: "' + msg.text.substring(0, 40) + (msg.text.length > 40 ? '...' : '') + '"');
    if (shortcut && shortcut.trim()) {
      chrome.storage.sync.get(['snippets'], (r) => {
        const list = normalizeData(r.snippets);
        list.push({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), shortcut: shortcut.trim(),
          expansion: msg.text, category: '', enabled: true, usageCount: 0, domainRules: '',
          createdAt: Date.now(), pinned: false, priority: 0, htmlMode: false, tags: [], cycle: null
        });
        chrome.storage.sync.set({ snippets: list });
        activeSnippets = list;
      });
    }
    sendResponse({});
    return true;
  }
  if (msg.action === 'expand-snippet') {
    const target = document.activeElement;
    if (!isEditable(target)) return;
    const s = activeSnippets.find(x => x.shortcut === msg.shortcut);
    if (s) tryExpand(target);
  }
  if (msg.action === 'quick-search') showQuickSearch();
  if (msg.action === 'fill-form') autoFillForm(msg.profile);
});

function showQuickSearch() {
  const existing = document.getElementById('te-quick-search');
  if (existing) existing.remove();

  const shadowHost = document.createElement('div');
  shadowHost.id = 'te-quick-search';
  shadowHost.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;';
  const shadow = shadowHost.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    .overlay{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.3);display:flex;align-items:flex-start;justify-content:center;padding-top:60px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}
    .box{background:#fff;border-radius:10px;width:400px;max-width:90vw;box-shadow:0 12px 48px rgba(0,0,0,0.25);overflow:hidden;}
    @media(prefers-color-scheme:dark){.overlay{background:rgba(0,0,0,0.5)}.box{background:#1e293b}}
    .input{width:100%;padding:10px 14px;border:none;border-bottom:1px solid #e2e8f0;font-size:14px;outline:none;color:#1e293b;background:#fff;}
    @media(prefers-color-scheme:dark){.input{background:#1e293b;color:#f1f5f9;border-color:#334155}}
    .results{max-height:300px;overflow-y:auto;}
    .item{padding:8px 14px;cursor:pointer;display:flex;align-items:center;gap:8px;border-bottom:1px solid #f1f5f9;transition:background 0.1s;}
    .item:hover,.item.selected{background:#e0e7ff;}
    .short{font-family:monospace;font-size:11px;font-weight:600;color:#4f46e5;background:#e0e7ff;padding:1px 5px;border-radius:3px;white-space:nowrap;}
    .preview{font-size:12px;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;}
    .count{font-size:9px;color:#94a3b8;}
    .empty{padding:20px;text-align:center;color:#94a3b8;font-size:12px;}
  `;

  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  const box = document.createElement('div');
  box.className = 'box';
  const input = document.createElement('input');
  input.className = 'input';
  input.placeholder = 'Search snippets...';
  const results = document.createElement('div');
  results.className = 'results';
  let currentIndex = -1;

  function filterResults() {
    const q = input.value.toLowerCase().trim();
    results.innerHTML = '';
    currentIndex = -1;
    const filtered = q
      ? activeSnippets.filter(s => s.enabled && (s.shortcut.toLowerCase().includes(q) || s.expansion.toLowerCase().includes(q) || (s.category || '').toLowerCase().includes(q) || (s.tags || []).some(t => t.toLowerCase().includes(q))))
      : activeSnippets.filter(s => s.enabled);
    filtered.sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0)).slice(0, 20).forEach((s, i) => {
      const item = document.createElement('div');
      item.className = 'item' + (i === currentIndex ? ' selected' : '');
      item.dataset.shortcut = s.shortcut;
      item.innerHTML = `<span class="short">${escHtml(s.shortcut)}</span><span class="preview">${escHtml(s.expansion.substring(0, 60))}</span><span class="count">${s.usageCount || 0}</span>`;
      item.addEventListener('mouseenter', () => {
        results.querySelectorAll('.item').forEach((el, j) => el.classList.toggle('selected', j === i));
        currentIndex = i;
      });
      item.addEventListener('click', () => expandFromQuickSearch(s.shortcut));
      results.appendChild(item);
    });
    if (filtered.length === 0) results.innerHTML = '<div class="empty">No matching snippets</div>';
  }

  function expandFromQuickSearch(shortcut) {
    const target = document.activeElement;
    if (target && isEditable(target)) {
      const s = activeSnippets.find(x => x.shortcut === shortcut);
      if (s) expandSpecific(target, s);
    }
    shadowHost.remove();
  }

  input.addEventListener('input', filterResults);
  input.addEventListener('keydown', (e) => {
    const items = results.querySelectorAll('.item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      currentIndex = Math.min(currentIndex + 1, items.length - 1);
      items.forEach((el, i) => el.classList.toggle('selected', i === currentIndex));
      if (items[currentIndex]) items[currentIndex].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      currentIndex = Math.max(currentIndex - 1, 0);
      items.forEach((el, i) => el.classList.toggle('selected', i === currentIndex));
    } else if (e.key === 'Enter' && currentIndex >= 0 && items[currentIndex]) {
      e.preventDefault();
      expandFromQuickSearch(items[currentIndex].dataset.shortcut);
    } else if (e.key === 'Escape') {
      shadowHost.remove();
    }
  });

  overlay.addEventListener('click', (e) => { if (e.target === overlay) shadowHost.remove(); });
  box.appendChild(input);
  box.appendChild(results);
  overlay.appendChild(box);
  shadow.appendChild(style);
  shadow.appendChild(overlay);
  document.body.appendChild(shadowHost);
  setTimeout(() => { input.focus(); filterResults(); }, 50);
}

function escHtml(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

function autoFillForm(profile) {
  if (!profile) return;
  const fields = document.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), textarea');
  const emailFields = ['email', 'e-mail', 'mail'];
  const nameFields = ['name', 'fullname', 'full_name'];
  const phoneFields = ['phone', 'tel', 'telephone', 'mobile'];
  const addressFields = ['address', 'street', 'addr'];

  fields.forEach(field => {
    const id = (field.id || '').toLowerCase();
    const name = (field.name || '').toLowerCase();
    const placeholder = (field.placeholder || '').toLowerCase();
    const cls = (field.className || '').toLowerCase();
    const combined = id + ' ' + name + ' ' + placeholder + ' ' + cls;

    if (emailFields.some(k => combined.includes(k)) && profile.email) {
      field.value = profile.email; field.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (nameFields.some(k => combined.includes(k)) && profile.name) {
      field.value = profile.name; field.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (phoneFields.some(k => combined.includes(k)) && profile.phone) {
      field.value = profile.phone; field.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (addressFields.some(k => combined.includes(k)) && profile.address) {
      field.value = profile.address; field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}
