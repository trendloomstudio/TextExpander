# Quick Text Expander — Database Map

This project uses NO traditional database. All data persistence is through Chrome's built-in storage APIs.

---

## Storage Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                 USER'S CHROME BROWSER                │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │         chrome.storage.sync (100KB)           │   │
│  │  Synced to user's Google account              │   │
│  │                                              │   │
│  │  snippets  : Snippet[]    (key data)          │   │
│  │  prefix    : string       (settings)          │   │
│  │  theme     : string       (settings)          │   │
│  │  profiles  : Profile[]    (autofill)          │   │
│  │  envStore  : Record       (env vars)          │   │
│  │  ...other settings                            │   │
│  └──────────────────────────────────────────────┘   │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │        chrome.storage.local (unlimited)        │   │
│  │  Not synced - device only                     │   │
│  │                                              │   │
│  │  expanderCounters : Record<string, number>    │   │
│  │  expanderSeqs     : Record<string, number>    │   │
│  └──────────────────────────────────────────────┘   │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │              In-Memory (runtime)              │   │
│  │  Not persisted across browser restarts        │   │
│  │                                              │   │
│  │  undoStack   : Array (capped at 50)          │   │
│  │  cycleState  : Record<string, number>        │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

---

## Entity: Snippet

### Schema (normalized shape)

```typescript
{
  id:          string      // base36 timestamp + random (e.g., "m8k3x9f2a1b4")
  shortcut:    string      // Trigger text (e.g., ";sig")
  expansion:   string      // Replacement text with {{variable}} support
  category:    string      // Grouping label (e.g., "Email")
  enabled:     boolean     // true = active, false = disabled
  usageCount:  number      // Times this snippet has been expanded
  domainRules: string      // Domain restrictions (comma-sep, *-wildcard, /regex/)
  createdAt:   number      // Unix timestamp (Date.now())
  lastUsedAt:  number      // Unix timestamp or 0
  pinned:      boolean     // Pinned to top of list
  priority:    number      // Sort weight (0 or 1)
  oneTime:     boolean     // Flag only — NOT actually enforced
  conditions:  string      // Conditional expansion rules (e.g., "day=monday")
  htmlMode:    boolean     // Insert as HTML (contenteditable only)
  tags:        string[]    // Organizational tags
  notes:       string      // Free-text notes
  cycle:       string[] | null  // Rotating expansion values
  encrypted:   boolean     // Flag only — NOT actually encrypted
}
```

### Creation
- Popup: `popup.js:326`
- Content script (context menu save): `content.js:974-978`
- Presets load: `popup.js:678`
- Wizard: `popup.js:701`
- CSV Import: `popup.js:625`
- Convert Import: `popup.js:653`

### Storage Key
`chrome.storage.sync` → key: `"snippets"`

---

## Entity: Profile

### Schema

```typescript
{
  id:       string     // base36 timestamp + random
  name:     string     // Profile display name
  email:    string     // Email address
  phone:    string     // Phone number
  address:  string     // Street address
}
```

### Storage Key
`chrome.storage.sync` → key: `"profiles"`

---

## Entity: Environment Variable

### Schema
```typescript
Record<string, string>  // e.g., { "API_KEY": "abc123", "MY_ADDRESS": "123 Main St" }
```

### Storage Key
`chrome.storage.sync` → key: `"envStore"`

---

## Entity: Counter

### Schema
```typescript
Record<string, number>  // e.g., { "invoice": 42 }
```

### Storage Key
`chrome.storage.local` → key: `"expanderCounters"`

---

## Entity: Sequence

### Schema
```typescript
Record<string, number>  // e.g., { "default": 5 }
```

### Storage Key
`chrome.storage.local` → key: `"expanderSeqs"`

---

## Entity: Undo Stack (In-Memory Only)

```typescript
{
  selector:   string   // CSS selector of the target element
  oldText:    string   // Text content before expansion
  oldCursor:  number   // Cursor position before expansion
  timestamp:  number   // When the undo was saved
}
```

Capped at 50 entries. Stored in `undoStack[]` array. Lost on page refresh.

---

## Entity: Cycle State (In-Memory Only)

```typescript
Record<string, number>  // snippetId → current cycle index
```

Lost on page refresh.

---

## Storage Limits & Constraints

| Storage | Quota | Per Item Limit | Sync Behavior |
|---|---|---|---|
| chrome.storage.sync | 100KB total per extension | 8KB per item | Synced across Chrome instances via Google account |
| chrome.storage.local | Extension's unlimited storage | None | Device-local only |

### Quota Estimate
- Average snippet: ~200 bytes (JSON)
- 100KB / 200 bytes = ~500 snippets max before hitting quota
- Additional storage used by: profiles, envStore, autoCorrectMap
