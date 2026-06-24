# Quick Text Expander — Routes / Views Map

This project does NOT use web framework routing. Navigation within the popup is managed via view switching.

## Popup Navigation

| View ID | Nav Label | Tab Pill | Description |
|---|---|---|---|
| `dashboard` | Dashboard | Active by default | Stats hero, quick actions, most-used snippet |
| `snippets` | Snippets | ✓ | Full CRUD list, search, filter, sort, bulk ops |
| `stats` | Analytics | ✓ | Usage statistics, storage info |
| `profiles` | Profiles | ✓ | Form autofill profiles CRUD |
| `env` | Variables | ✓ | Environment variable editor |
| `settings` | Settings | ✓ | Prefix config, auto-correct dictionary |

## View Switching Logic

**File:** `popup.js:174-184`
```javascript
function switchView(view) {
  // Removes .active from all .view elements
  // Adds .active to target #view-{view}
  // Toggles .active on nav pills matching data-view={view}
  // Triggers: renderList(), renderStats(), loadProfiles(), loadEnvEditor()
}
```

## Modal Overlays (not views, overlaid on top)

| Overlay ID | Trigger | Content |
|---|---|---|
| `editor-overlay` | "+" FAB, Edit button, Dashboard "New Snippet" | Split-pane snippet editor with live preview |
| `palette-overlay` | Ctrl+K, Palette button | Searchable action palette |
| `presets-panel` | Presets buttons | Preset snippet packs |
| `wizard-panel` | Wizard buttons | Step-by-step snippet creation form |

## Content Script Injected UI (not views, runtime overlays)

| UI | Trigger | File |
|---|---|---|
| Quick Search overlay | Ctrl+Shift+Space (global), context menu | `content.js:996-1091` |
| Autocomplete dropdown | Typing prefix character | `content.js:603-660` |
| Selection modal | `{{select:...}}` variable expansion | `content.js:351-409` |

## Keyboard Shortcut Routing

| Shortcut | Handler | Action |
|---|---|---|
| `Ctrl+Shift+Space` | `background.js:28-36` | Quick search (content.js) |
| `Ctrl/Cmd+K` | `popup.js:847` | Open command palette |
| `Ctrl/Cmd+N` | `popup.js:848` | New snippet (popup) |
| `Ctrl/Cmd+F` | `popup.js:849` | Focus search (popup) |
| `Tab` | `content.js:931-942` | Jump to next `{{cursor}}` |
| `Escape` | `popup.js:839-846`, content.js:925-927 | Close overlays |
| `Ctrl/Cmd+Z` | `content.js:944-960` | Undo last expansion |

## Context Menu Routes

| Menu Item | Context | File | Action |
|---|---|---|---|
| "Save selection as snippet" | Text selection | `background.js:15-19` | Prompts shortcut, saves snippet |
| "Search snippets..." | Editable fields | `background.js:21-25` | Opens quick search overlay |
