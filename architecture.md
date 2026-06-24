# Quick Text Expander — Architecture

## System Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                     CHROME BROWSER                               │
│                                                                  │
│  ┌────────────┐    ┌──────────────┐    ┌──────────────────────┐  │
│  │ background │    │   popup.*    │    │    content.js         │  │
│  │  .js       │◄──►│ (UI Window) │    │  (injected in pages)  │  │
│  │ (service   │    │              │    │                       │  │
│  │  worker)   │    │ - Dashboard  │    │ - Text expansion      │  │
│  │            │    │ - CRUD       │    │ - Auto-correct         │  │
│  │ - Context  │    │ - Import/Exp │    │ - Autocomplete         │  │
│  │   menus    │    │ - Profiles   │    │ - Quick search         │  │
│  │ - Keyboard │    │ - Settings   │    │ - Form autofill        │  │
│  │   commands │    │ - Env Vars   │    │ - Undo                 │  │
│  └─────┬──────┘    └──────┬───────┘    └──────────┬───────────┘  │
│        │                  │                       │              │
│        └──────────────────┼───────────────────────┘              │
│                           │                                      │
│                    ┌──────▼───────┐                              │
│                    │ chrome.storage│                             │
│                    │ .sync / .local│                             │
│                    │ (Chrome API)  │                             │
│                    └──────────────┘                              │
└──────────────────────────────────────────────────────────────────┘
```

## Architecture Type

**Single-page Chrome Extension — Manifest V3**

- No server, no backend, no database
- 100% client-side JavaScript
- All persistence via Chrome's built-in storage API
- Communication via Chrome extension messaging API

## Three Execution Contexts

### 1. Background Service Worker (`background.js`)
- Runs persistently in the background
- Handles extension-level events (install, context menu clicks, keyboard shortcuts)
- No DOM access
- Lightweight (36 lines) — acts purely as a message router

### 2. Popup (`popup.html` + `popup.js`)
- Short-lived window shown when user clicks extension icon
- Full CRUD UI for snippets, profiles, env vars, settings
- Inline CSS design system (~700 lines of CSS custom properties)
- State management: in-memory `snippets[]` array, persisted to chrome.storage

### 3. Content Script (`content.js`)
- Injected into every page (`matches: ["<all_urls>"]`)
- Shares the page's DOM — listens for input, keydown, paste events
- Uses Shadow DOM for modals to isolate from page styles
- Maintains its own in-memory cache of snippets synced via `chrome.storage.onChanged`

## Data Flow Patterns

### Storage Read (Initial Load)
```
content.js start
    └── chrome.storage.sync.get(['snippets'])
        └── activeSnippets = normalizeData(result.snippets)
    └── chrome.storage.sync.get(['prefix', 'autoCorrectMap', 'enableAutoCorrect'])
        └── activePrefix, autoCorrectMap, enableAutoCorrect
    └── chrome.storage.local.get(['expanderCounters', 'expanderSeqs'])
        └── counters, sequences
```

### Storage Write (Usage Tracking)
```
expandSpecific() / tryExpand()
    └── updateUsage(snippet)
        └── usageBatch.add(snippet.id)
        └── setTimeout 2000ms
            └── chrome.storage.sync.get(['snippets'])
            └── increment usageCount, set lastUsedAt
            └── chrome.storage.sync.set({ snippets })
```

### Storage Write (User Edit in Popup)
```
popup.js CRUD action
    └── mutate snippets[] array
    └── chrome.storage.sync.set({ snippets })
    └── chrome.storage.onChanged in content.js
        └── activeSnippets = normalizeData(changes.snippets.newValue)
```

## Communication Architecture

### Extension Messaging

```
background.js ──chrome.tabs.sendMessage──► content.js
  (context menu click)      (action: 'save-selection' / 'quick-search')

background.js ──chrome.tabs.sendMessage──► content.js
  (keyboard shortcut)       (action: 'quick-search')

popup.js ──chrome.tabs.sendMessage──► content.js
  (autofill)                (action: 'fill-form', profile)
```

### Cross-context Data Sync

All three contexts read/write to `chrome.storage.sync` independently. The `chrome.storage.onChanged` event in content.js ensures it stays in sync with popup.js changes.

## Design Pattern

**Repository pattern (informal):**
- `normalizeData()` / `normalizeSnippets()` — data access/transformation layer
- `saveSnippets()` — write-through cache: update in-memory array + chrome.storage

**Observer pattern:**
- `chrome.storage.onChanged` — storage change notifications
- `chrome.runtime.onMessage` — cross-context command messages

**Debounce pattern:**
- `requestAnimationFrame` — debounce expansion on rapid input
- `setTimeout` 2000ms — batch usage tracking writes
