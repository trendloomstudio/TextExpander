# Quick Text Expander — Dependency Graph

## No External Dependencies

This project has **zero external dependencies**:
- No NPM packages
- No CDN scripts
- No libraries
- No frameworks
- No build tools

---

## File-Level Dependency Map

```
manifest.json
  │
  ├── declares → background.js (service worker)
  ├── declares → popup.html (default popup)
  │     └── loads → popup.js (via <script> tag)
  └── declares → content.js (content_scripts, all_urls)
```

### Runtime Interactions (not file imports, but runtime dependencies)

```
background.js
  │
  ├── chrome.runtime.onInstalled    → self-contained
  ├── chrome.contextMenus.onClicked → sends message to content.js (via tabs.sendMessage)
  ├── chrome.commands.onCommand     → sends message to content.js (via tabs.sendMessage)
  │
  └── Depends on: content.js (to receive and handle messages)
```

```
popup.html + popup.js
  │
  ├── chrome.storage.sync.get/set → reads/writes snippet data
  ├── chrome.tabs.sendMessage     → sends fill-form to content.js
  │
  └── Depends on: chrome.storage API (no file dependency on content.js)
```

```
content.js
  │
  ├── chrome.storage.sync.get/set       → reads/writes snippets, settings
  ├── chrome.storage.local.get/set      → reads/writes counters, sequences
  ├── chrome.storage.onChanged          → listens for popup edits
  ├── chrome.runtime.onMessage          → receives commands from background.js, popup.js
  │
  └── Depends on: document DOM (input/keydown/paste events)
```

---

## Data Dependency Flow

```
User saves snippet via popup
  │
  ▼
popup.js modifies snippets[] array
  │
  ▼
chrome.storage.sync.set({ snippets })
  │
  ▼
chrome.storage.onChanged (in content.js)
  │
  ▼
activeSnippets = normalizeData(newValue)
  │
  ▼
User types in page → content.js uses activeSnippets for expansion
```

```
User types prefix character
  │
  ▼
content.js document.input handler
  │
  ├── Uses activePrefix (from storage)
  ├── Uses activeSnippets (from storage)
  ├── Uses autoCorrectMap (from storage)
  │
  ▼
Expansion → updateUsage() → chrome.storage.sync.set({ snippets })
```

---

## Shared Logic — Duplicated Across Files

| Function | content.js | popup.js | Recommendation |
|---|---|---|---|
| normalizeData/normalizeSnippets | ✅ lines 20-38 | ✅ lines 8-30 | Extract to shared module |
| escHtml | ✅ lines 1093-1097 | ✅ line 566 | Extract to shared module |
| formatDate | ✅ lines 168-183 | ✅ lines 363-370 | Extract to shared module |
| uuidv4 | ✅ lines 151-156 | ✅ lines 357-362 | Extract to shared module |
| formatRelativeTime | ✅ lines 185-196 | ✅ lines 246-256 | Extract to shared module |

---

## Criticality Ratings

| File | Rating | Reason |
|---|---|---|
| `content.js` | **CRITICAL** | Core expansion engine, all runtime logic, 1124 lines, no modularization |
| `popup.js` | **CRITICAL** | All UI logic, CRUD, state management, 926 lines |
| `popup.html` | **HIGH** | UI structure and complete design system via CSS custom properties |
| `background.js` | **MEDIUM** | Entry point only, 36 lines, simple message routing |
| `manifest.json` | **MEDIUM** | Extension configuration, permissions, commands |

---

## Change Impact Analysis

| Change | Impact |
|---|---|
| Modify snippet normalization in content.js | Expansion logic breaks, auto-correct unaffected |
| Modify snippet normalization in popup.js | UI CRUD breaks, expansion unaffected |
| Add new variable type (e.g., `{{newvar}}`) | Must add parser in content.js `expandVars()`, add button in popup.html |
| Add new storage key | Must add read in all 3 contexts, handle onChanged in content.js |
| Remove storage permission from manifest | Entire extension breaks |
| Add new nav view | Add HTML section, add JS switchView case, add nav pill |
