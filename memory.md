# Quick Text Expander — Complete Project Memory

## PROJECT OVERVIEW

**Name:** Quick Text Expander v4.0
**Type:** Chrome Extension (Manifest V3)
**Author:** Trendloom Studio
**Lead Developer:** Ajit Waghare (ajit@trendloom.in)
**Website:** trendloomstudio.com

A browser extension that expands typed shortcuts into full text snippets in real-time on any web page. Users define shortcuts (e.g., `;sig`) and the extension automatically replaces them with predefined text (e.g., a full email signature) as they type.

---

## BUSINESS PURPOSE

**Problem Solved:** Users waste time repeatedly typing the same text — email signatures, code blocks, addresses, support responses, etc. This extension eliminates repetitive typing by providing instant text expansion.

**Target Users:**
- Customer support agents (canned responses)
- Developers (code snippets, comments)
- Sales/recruitment (outreach templates)
- Anyone who types frequently and wants to save keystrokes

**Primary Entities:**
- **Snippet** — A shortcut-to-expansion mapping with metadata (category, tags, domain rules, etc.)
- **Profile** — Form autofill profile (name, email, phone, address)
- **Environment Variable** — Reusable key-value store for use in expansions
- **Counter/Sequence** — Auto-incrementing state for templated numbering

---

## TECH STACK

| Layer | Technology |
|---|---|
| Extension API | Chrome Manifest V3 |
| Frontend | Vanilla JavaScript, HTML5, CSS3 |
| Styling | Apple-inspired glassmorphism design system (CSS custom properties) |
| Storage | `chrome.storage.sync` (cloud-synced, 100KB quota) + `chrome.storage.local` (counters/sequences) |
| Build System | None (raw JS, no bundler) |
| State Management | In-memory storage with chrome.storage persistence |
| Authentication | None (no accounts, no backend) |
| Backend | None (100% client-side) |
| Database | None (Chrome storage API only) |

---

## REPOSITORY STRUCTURE

```
TextExpander/
├── manifest.json              # Chrome Ext config, permissions, commands
├── background.js              # Service worker (context menus, keyboard commands)
├── content.js                 # Content script injected into all pages (~1124 lines)
├── popup.html                 # Popup UI (~1145 lines, all inline)
├── popup.js                   # Popup logic (~926 lines, all inline)
├── README.md                  # Documentation
├── skills-lock.json           # Skill lock file (opencode/commandcode)
├── icon/                      # Extension icons (16/32/48/128 px)
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── .agents/
│   └── skills/
│       └── frontend-design/
│           ├── SKILL.md       # Apple-inspired design skill
│           └── LICENSE.txt
└── .commandcode/
    └── taste/
        └── taste.md           # CommandCode taste preferences
```

---

## SYSTEM ARCHITECTURE

```
User Browser
    │
    ├── popup.html/popup.js ──── Popup UI (click extension icon)
    │       │
    │       └── chrome.storage.sync (read/write snippets, settings, profiles, env)
    │
    ├── content.js ───────────── Injected into <all_urls>
    │       │
    │       ├── document.input ── Detect typed shortcut → expand
    │       ├── document.keydown  Tab/Enter/Undo handling
    │       ├── document.paste ─── Try expand on paste
    │       ├── chrome.runtime.onMessage ← background.js
    │       │       ├── save-selection (create snippet from selected text)
    │       │       ├── expand-snippet (programmatic expansion)
    │       │       ├── quick-search (show search overlay)
    │       │       └── fill-form (autofill from profile)
    │       └── chrome.storage.sync (read snippets, settings, counters, env)
    │
    └── background.js ────────── Service worker (persistent)
            │
            ├── chrome.contextMenus (Save selection / Search snippets)
            ├── chrome.commands.onCommand (Ctrl+Shift+Space → quick search)
            └── chrome.tabs.sendMessage → content.js
```

**Architecture Type:** Single-page extension with content script injection.

**Data Flow Pattern:**
1. User types in any text field on any page
2. `content.js` listens for `document.input` events
3. On each keystroke, it checks if the text before the cursor matches a snippet shortcut
4. On match, it replaces the shortcut text with the expansion text
5. Usage count is batched and saved to `chrome.storage.sync`

---

## ROUTING MAP

This is NOT a web framework project. Navigation within the popup uses view switching:

| View ID | Trigger | Description |
|---|---|---|
| `dashboard` | Default load / Nav pill click | Overview: stats, quick actions, most-used snippet |
| `snippets` | Nav pill click | Full snippet list with search, filter, sort, CRUD |
| `stats` | Nav pill click | Analytics: counts, usage, storage |
| `profiles` | Nav pill click | Form autofill profile management |
| `env` | Nav pill click | Environment variable editor |
| `settings` | Nav pill click | Prefix config, auto-correct settings |

**Modal Overlays:**
- Editor overlay (`#editor-overlay`) — Add/Edit snippet
- Command palette (`#palette-overlay`) — Ctrl+K action search
- Presets panel (`#presets-panel`) — Preset snippet packs
- Wizard panel (`#wizard-panel`) — Step-by-step snippet creation
- Quick search (dynamic, in content.js via Shadow DOM) — Ctrl+Shift+Space

---

## FRONTEND ARCHITECTURE

### Popup (`popup.html` + `popup.js`)
- Single HTML file with embedded CSS (~700 lines of CSS variables)
- No framework — vanilla JS with DOM manipulation
- Apple-inspired glassmorphism design system
- 5 views + 4 overlays, all in one HTML file
- Views toggled via `id="view-*"` and `class="active"`
- State: `snippets[]` array in memory, synced to `chrome.storage.sync`

### Content Script (`content.js`)
- Injected into all URLs via `matches: ["<all_urls>"]`
- Approximately 1124 lines of vanilla JS
- Uses Shadow DOM for modals/autocomplete to avoid CSS conflicts
- Maintains its own in-memory snippet cache synced with storage
- Handles all text expansion logic, auto-correct, undo

### Component Hierarchy (Popop)
```
popup.html
├── Header (.header) — Logo, title, theme toggle, palette toggle
├── Navigation (.nav) — Pill-style tabs for views
├── Views (.view)
│   ├── Dashboard (view-dashboard)
│   │   ├── Hero stats (total, active, uses, categories)
│   │   ├── Quick Actions grid
│   │   └── Most Used snippet
│   ├── Snippets (view-snippets)
│   │   ├── Search bar + sort dropdown
│   │   ├── Category filter pills
│   │   ├── Snippet card grid (grouped by category)
│   │   │   └── Each card: checkbox, shortcut name, badges, preview, meta
│   │   ├── Bulk action bar
│   │   └── FAB "+" button
│   ├── Analytics (view-stats)
│   ├── Profiles (view-profiles)
│   ├── Variables (view-env)
│   └── Settings (view-settings)
│       ├── Prefix input
│       └── Auto-correct toggle + editor
├── Overlays
│   ├── Editor overlay — Split-pane snippet editor with live preview
│   ├── Command palette — Searchable action list (Ctrl+K)
│   ├── Presets panel — Predefined snippet packs
│   └── Wizard panel — Guided 5-step creation form
└── Toast notification
```

---

## API INVENTORY

This project has NO HTTP APIs. All communication is via Chrome extension APIs:

### Chrome APIs Used

| API | Used By | Purpose |
|---|---|---|
| `chrome.storage.sync.get/set` | popup.js, content.js | Read/write snippets, settings, profiles, env vars |
| `chrome.storage.local.get/set` | content.js | Persist counters and sequences |
| `chrome.storage.onChanged` | content.js | Real-time sync when popup modifies data |
| `chrome.runtime.onMessage` | content.js | Receive commands from background.js |
| `chrome.runtime.sendMessage` | popup.js | Send fill-form commands to content script |
| `chrome.tabs.sendMessage` | background.js, popup.js | Send messages to content script in active tab |
| `chrome.contextMenus.create` | background.js | Right-click menu items |
| `chrome.contextMenus.onClicked` | background.js | Handle context menu clicks |
| `chrome.commands.onCommand` | background.js | Handle keyboard shortcut (Ctrl+Shift+Space) |
| `chrome.tabs.query` | background.js, popup.js | Get active tab |

### Message Protocol (runtime messaging)

| Action | Sender | Receiver | Purpose |
|---|---|---|---|
| `save-selection` | background.js | content.js | Create snippet from selected text |
| `quick-search` | background.js | content.js | Show Ctrl+Shift+Space search overlay |
| `expand-snippet` | (reserved) | content.js | Programmatic expansion |
| `fill-form` | popup.js | content.js | Autofill form fields from profile |

---

## DATABASE ARCHITECTURE

No traditional database. Data stored in Chrome's built-in storage:

### `chrome.storage.sync` (cloud-synced, 100KB quota per extension)

| Key | Type | Purpose |
|---|---|---|
| `snippets` | Array<Snippet> | All user snippets |
| `prefix` | string | Activation prefix (e.g., `;`) |
| `enableAutoCorrect` | boolean | Master auto-correct toggle |
| `autoCorrectMap` | Record<string, string> | Typo→correction dictionary |
| `theme` | "auto" \| "light" \| "dark" | UI theme preference |
| `sortMode` | "usage" \| "name" \| "date" \| "lastUsed" | Snippet sort preference |
| `profiles` | Array<Profile> | Form autofill profiles |
| `envStore` | Record<string, string> | Environment variables |

### `chrome.storage.local` (extension-specific, unbounded)

| Key | Type | Purpose |
|---|---|---|
| `expanderCounters` | Record<string, number> | Auto-increment counters |
| `expanderSeqs` | Record<string, number> | Sequential counters |

### Snippet Entity Schema

```typescript
interface Snippet {
  id: string                    // Random ID (base36 timestamp + random)
  shortcut: string              // Trigger text (e.g., ";sig")
  expansion: string             // Replacement text (with {{variable}} support)
  category: string              // Grouping category (optional)
  enabled: boolean              // Whether expansion is active
  usageCount: number            // Times expanded
  domainRules: string           // Domain restriction pattern
  createdAt: number             // Unix timestamp
  lastUsedAt: number            // Unix timestamp
  pinned: boolean               // Priority pinned state
  priority: number              // Sort priority (0 or 1)
  oneTime: boolean              // One-time use flag
  conditions: string            // Conditional expansion rules
  htmlMode: boolean             // Insert as HTML (contenteditable only)
  tags: string[]                // Organizational tags
  notes: string                 // User notes
  cycle: string[] | null        // Rotating expansion values
  encrypted: boolean            // Encryption flag (UI only, no actual encryption)
}
```

---

## DATA FLOW DIAGRAMS

### Snippet Expansion Flow
```
User types "hello ;sig" in textarea
    │
    ▼
document.input event fires on target element
    │
    ▼
requestAnimationFrame debounce → expandTimers
    │
    ▼
content.js getText(target) → getCursor(target) → before = text before cursor
    │
    ▼
Check activePrefix: if set, trigger autocomplete if prefix typed
    │
    ▼
tryExpand(target) called
    │
    ├── Sort activeSnippets by priority (descending)
    ├── Check regex snippets (pattern /regex/)
    ├── For each snippet:
    │   ├── matchesDomain(domainRules)? — skip if domain-restricted
    │   ├── findShortcutAtEnd(before, shortcut) — find match at cursor
    │   ├── isWordBoundary check — ensure word boundary before shortcut
    │   └── afterShortcut check — ensure word boundary after
    │
    ▼
Match found — expansion begins
    │
    ├── saveUndo(target, oldText, oldCursor) → push to undoStack
    ├── getCycleExpansion (if cycle mode) → rotation
    ├── expandNested (recursive, max 3 levels) → replace {{shortcut}} with expansion
    ├── expandClipboard → replace {{clipboard}} with navigator.clipboard.readText()
    ├── expandSelectVars → show modal for {{select:option1|option2}}
    ├── expandFetch → HTTP fetch for {{fetch:url}}
    ├── expandVars → replace date/time/random/uuid/counter/env/etc.
    ├── findCustomPlaceholders → prompt user for {{customVar}}
    ├── applyCase → preserve user's casing pattern
    │
    ▼
    ├── HTML mode? insertHtml(target, expansion)
    └── Text mode? replace text in field, handle {{cursor}} positions
    │
    ▼
setCursor(target, position) → position cursor after expansion or at {{cursor}}
    │
    ▼
updateUsage(snippet) → batch increment + 2s debounce → chrome.storage.sync.set
```

### Background Initialization Flow
```
Extension install/update
    │
    ▼
chrome.runtime.onInstalled fired
    │
    ▼
Create 2 context menu items:
├── "Save selection as snippet" (selection context)
└── "Search snippets..." (editable context)
```

### Context Menu → Content Script Flow
```
User selects text → right-click → "Save selection as snippet"
    │
    ▼
chrome.contextMenus.onClicked → menuItemId === 'save-snippet'
    │
    ▼
chrome.tabs.sendMessage(tab.id, { action: 'save-selection', text: ... })
    │
    ▼
content.js chrome.runtime.onMessage receives message
    │
    ▼
prompt() for shortcut name → chrome.storage.sync.get(['snippets'])
    │
    ▼
Push new snippet → chrome.storage.sync.set({ snippets }) → update activeSnippets
```

### Settings Changed → Content Script Sync
```
User edits snippet in popup → chrome.storage.sync.set({ snippets })
    │
    ▼
content.js chrome.storage.onChanged listener fires
    │
    ▼
activeSnippets = normalizeData(changes.snippets.newValue)
(Also syncs prefix, autoCorrectMap, enableAutoCorrect, envStore)
```

---

## AUTHENTICATION & AUTHORIZATION

**NONE.** This extension has:
- No user accounts
- No backend
- No authentication
- No authorization
- No login/signup
- All data is stored in the user's Chrome browser and synced to their Google account via `chrome.storage.sync`

---

## ENVIRONMENT VARIABLES

**No environment variables.** The project has no build step, no deployment pipeline, and no .env files.

The "Environment Variables" feature within the extension (`{{env:KEY}}`) is a user-facing feature — users can define key-value pairs in the Variables view that are referenced in snippet expansions. These are stored in `chrome.storage.sync` under the `envStore` key.

---

## THIRD-PARTY INTEGRATIONS

**NONE.** The extension:
- Makes no HTTP requests (except `{{fetch:url}}` expansions which are user-triggered)
- Uses no third-party APIs
- Uses no analytics
- Uses no CDNs
- Not even Google Fonts (the `<link rel="preconnect" href="https://fonts.googleapis.com">` in popup.html is inert — fonts are system fonts)

---

## FEATURE INVENTORY

| Feature | Files | Storage | Dependencies |
|---|---|---|---|
| Shortcut Expansion | content.js | chrome.storage.sync (snippets) | None |
| Auto-correct | content.js | chrome.storage.sync (autoCorrectMap) | None |
| Autocomplete Dropdown | content.js | chrome.storage.sync (prefix) | None |
| Quick Search (Ctrl+Shift+Space) | content.js, background.js | activeSnippets | None |
| Context Menu Save | background.js, content.js | chrome.storage.sync (snippets) | None |
| CRUD Snippets | popup.js, popup.html | chrome.storage.sync (snippets) | None |
| Search/Filter/Sort | popup.js | In-memory | None |
| Bulk Operations | popup.js | chrome.storage.sync (snippets) | None |
| Import/Export (JSON/CSV) | popup.js | File I/O | None |
| Preset Packs | popup.js | Hardcoded in PRESETS[] | None |
| Snippet Wizard | popup.js, popup.html | chrome.storage.sync (snippets) | None |
| Command Palette | popup.js, popup.html | None | None |
| Auto-fill Profiles | popup.js, content.js | chrome.storage.sync (profiles) | None |
| Environment Variables | popup.js, content.js | chrome.storage.sync (envStore) | None |
| Theme (light/dark/auto) | popup.js, popup.html | chrome.storage.sync (theme) | None |
| Dynamic Variables | content.js | chrome.storage.local (counters, seqs) | None |
| Undo | content.js | In-memory undoStack | None |
| Drag & Drop Reorder | popup.js | chrome.storage.sync (snippets) | None |

---

## DEPENDENCY GRAPH

```
manifest.json
    ├── background.js (service worker, no deps)
    ├── content.js (no deps, pure vanilla)
    └── popup.html
            ├── popup.js (no deps, pure vanilla)
            └── popup.css (inline in popup.html)

No external libraries, no frameworks, no NPM packages.
```

---

## CRITICAL FILES (High Impact — Modify with Care)

| File | Lines | Impact | Reason |
|---|---|---|---|
| `content.js` | 1124 | ★★★★★ | Core expansion engine — all runtime logic |
| `popup.js` | 926 | ★★★★☆ | All UI logic, CRUD, import/export, state management |
| `popup.html` | 1145 | ★★★☆☆ | UI structure, design system (CSS variables) |
| `background.js` | 36 | ★★☆☆☆ | Entry point for context menus and keyboard commands |
| `manifest.json` | 44 | ★★☆☆☆ | Extension config, permissions, commands |

---

## PERFORMANCE NOTES

### Strengths
- No bundle/bloat — raw JS, minimal overhead
- requestAnimationFrame debounce for expansion — avoids layout thrashing
- Usage batching with 2s debounce — limits storage writes
- WeakMap for expand timers — avoids memory leaks on removed elements
- undoStack capped at 50 entries

### Potential Concerns
- `content.js` is a single 1124-line file with no modularization — hard to maintain
- `popup.js` is 926 lines — same issue
- `chrome.storage.sync` has a 100KB quota — with many snippets+env vars, could hit limit (though unlikely)
- Dragging triggers full storage re-save on every drag end
- Every keystroke prompts full snippet scan — could lag on pages with 100+ snippets
- No TypeScript — no type safety on the Snippet object shape (normalizeData handles migration)
- `normalizeData` in content.js and `normalizeSnippets` in popup.js are duplicated logic

---

## TECHNICAL DEBT

### Duplicated Code
- `normalizeData()` in content.js and `normalizeSnippets()` in popup.js are nearly identical (lines 20-38 vs 8-30) — should be shared
- `escHtml()` in both files (content.js:1093-1097, popup.js:566)
- `formatDate()` and `uuidv4()` duplicated in both files
- `formatRelativeTime()` duplicated in both files

### Missing/Incomplete
- `checkStorage()` in popup.js:171 is a no-op function
- "Encrypted" snippets — the UI shows `encrypted` and `oneTime` badges, but there's **no actual encryption logic**. The `encrypted` flag is stored and displayed but never used for encryption/decryption. The `oneTime` flag is stored but never enforced (snippet can be used multiple times).
- HTML Mode snippets: validated as `htmlMode: true` but the content script supports HTML insertion only for contenteditable elements, not regular inputs
- `expandClipboard()` silently fails — if clipboard read fails, it replaces `{{clipboard}}` with empty string without user feedback

### Edge Cases
- No handling for very fast typing where multiple concurrent expansions could conflict
- `prompt()` calls for custom placeholders could be blocked by browser settings
- `{{fetch:url}}` could be used to exfiltrate data (server-side request forgery risk, though user-initiated)
- Regex snippets (`/pattern/flags`) could cause ReDoS if malicious patterns are created

### Code Quality
- No error boundaries or try/catch around most expansion logic
- No loading/saving indicators for storage operations (silent `.catch(() => {})`)
- `activeSnippets` is a global mutable array — concurrent modifications could cause race conditions
- `isExpanding` flag is a simple boolean — could leave expansion state inconsistent if an error occurs mid-expansion

---

## DEPLOYMENT PROCESS

**Current state:** Development/unpacked extension

**To deploy to Chrome Web Store:**
1. Zip all files (manifest.json, background.js, content.js, popup.html, popup.js, icon/*)
2. Upload to Chrome Web Store Developer Dashboard
3. Submit for review
4. No build step required — raw JS is production-ready

---

## KNOWN RISKS

1. **Storage Quota:** chrome.storage.sync has a 100KB limit for the entire extension. Large snippets or many env vars could hit this limit
2. **No Build System:** No minification, no transpilation, no bundling — raw JS works for extensions but there's no quality enforcement
3. **No Testing:** Zero test files, no test framework, no CI
4. **Content Script Conflicts:** Shadow DOM mitigates CSS conflicts but the expansion logic could still conflict with page JS that intercepts `input` events
5. **Security:** Dynamic variable expansion via `{{=...}}` uses `Function()` constructor — a snippet could execute arbitrary JS

---

## DEVELOPMENT WORKFLOW

1. Edit raw JS files directly
2. Load unpacked extension in `chrome://extensions`
3. Changes to content.js/background.js require extension reload
4. Changes to popup.html/popup.js require popup close/reopen
5. No build, no test, no lint, no CI

---

## FUTURE RECOMMENDATIONS

1. Extract `normalizeData()` into a shared module — or use extension service worker to deduplicate
2. Implement actual encryption for "encrypted" snippets
3. Add actual one-time enforcement for "one-time" snippets
4. Replace `Function()` constructor in `{{=expr}}` with a safe math evaluator
5. Add TypeScript for type safety
6. Add unit tests (Jest with webextension-polyfill)
7. Add ESLint
8. Consider IndexedDB for storage if 100KB quota becomes limiting
9. Modularize content.js — it's too large for a single file
10. Add i18n beyond the stub `i18n` object (only `en` locale defined)
