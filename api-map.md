# Quick Text Expander — API Map

This project has ZERO HTTP APIs. All inter-component communication uses Chrome Extension APIs.

## Chrome Extension Messaging API

### Messages Sent to Content Script

| Action | Sender | When | Payload | Handler (content.js) |
|---|---|---|---|---|
| `save-selection` | background.js | Context menu: "Save selection as snippet" | `{ text: selectionText }` | Line 969: Prompts shortcut, writes to storage |
| `quick-search` | background.js | Context menu or Ctrl+Shift+Space | `{ action: 'quick-search' }` | Line 992: Shows quick search overlay |
| `expand-snippet` | (reserved) | Programmatic expansion | `{ shortcut: string }` | Line 986: Finds snippet by shortcut, expands |
| `fill-form` | popup.js | Profile "Fill" button click | `{ profile: Profile }` | Line 993: Autofills form fields |

### Messages Sent to Background Script

| Action | Sender | When | Payload | Handler |
|---|---|---|---|---|
| N/A | — | — | — | Background is fire-and-forget only |

### Messages Sent to Popup

| Action | Sender | When | Payload | Handler |
|---|---|---|---|---|
| N/A | — | — | — | No runtime messaging to popup |

## Chrome Storage API

### chrome.storage.sync (cloud-synced, 100KB quota)

| Key | Type | Read By | Written By | Purpose |
|---|---|---|---|---|
| `snippets` | Array | popup.js:154, content.js:868 | popup.js:157, content.js:509 | Snippet data |
| `prefix` | string | content.js:855, popup.js:159 | popup.js:559 | Activation prefix |
| `enableAutoCorrect` | boolean | content.js:855, popup.js:159 | popup.js:560 | Auto-correct master toggle |
| `autoCorrectMap` | object | content.js:855, popup.js:159 | popup.js:561-565 | Typo→correction map |
| `theme` | string | popup.js:139 | popup.js:147 | UI theme preference |
| `sortMode` | string | popup.js:159 | popup.js:558 | Snippet sort preference |
| `profiles` | Array | popup.js:713, 744, 753 | popup.js:748, 755 | Form autofill profiles |
| `envStore` | object | content.js:863, popup.js:768 | popup.js:807 | Environment variables |

### chrome.storage.local (extension-specific, no quota limit)

| Key | Type | Read By | Written By | Purpose |
|---|---|---|---|---|
| `expanderCounters` | object | content.js:336-338 | content.js:332 | Auto-increment counters |
| `expanderSeqs` | object | content.js:345-348 | content.js:342 | Sequential counters |

## Chrome Context Menus API

| Menu ID | Title | Contexts | Created At |
|---|---|---|---|
| `save-snippet` | Save selection as snippet | `selection` | runtime.onInstalled |
| `search-snippets` | Search snippets... | `editable` | runtime.onInstalled |

## Chrome Commands API

| Command | Default Key | Description |
|---|---|---|
| `quick-search` | Ctrl+Shift+Space | Quick search snippets |

## Chrome Tabs API

| Usage | Context | Purpose |
|---|---|---|
| `chrome.tabs.query({ active: true, currentWindow: true })` | background.js:30, popup.js:759 | Get active tab for messaging |

## Security & Permissions

**Declared permissions (`manifest.json`):**
- `storage` — Read/write snippets and settings
- `contextMenus` — Right-click menu integration

**Host permissions:**
- `<all_urls>` — Content script injection into all pages
