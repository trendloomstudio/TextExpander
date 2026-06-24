# Quick Text Expander

A powerful Chrome extension that saves time by expanding typed shortcuts into full text snippets instantly.

**Version:** 4.0  
**Author:** Trendloom Studio  
**Lead Developer:** Ajit Waghare ([ajit@trendloom.in](mailto:ajit@trendloom.in))  
**Website:** [trendloomstudio.com](https://trendloomstudio.com)

---

## Features

### Core
- **Shortcut Expansion** — Type a shortcut (e.g. `;sig`) and it automatically expands to full text
- **Custom Prefix** — Restrict expansion to snippets starting with a specific character (e.g. `;`)
- **Auto-correct** — Built-in dictionary for common typos
- **Search & Filter** — Real-time search with `is:`, `domain:` filters; category pills
- **Sorting** — By usage, name, created date, or last used
- **Bulk Operations** — Multi-select to enable, disable, categorize, export, or delete

### Variables
| Variable | Description |
|---|---|
| `{{cursor}}` | Places cursor at position after expansion |
| `{{date}}` / `{{time}}` / `{{datetime}}` | Current date/time |
| `{{date:YYYY-MM-DD}}` | Custom date format |
| `{{clipboard}}` | Clipboard content |
| `{{selection}}` | Selected text |
| `{{random:a,b,c}}` | Random pick from options |
| `{{select:a\|b\|c}}` | Interactive selection modal |
| `{{uuid}}` | v4 UUID |
| `{{counter:name}}` | Auto-incrementing counter |
| `{{seq:name:start:step}}` | Auto-incrementing sequence |
| `{{env:KEY}}` | Environment variable |
| `{{fetch:url}}` | Fetch external content |
| `{{hash:text}}` | Simple hash |
| `{{base64:text}}` | Base64 encode |
| `{{=1+1}}` | Math expression |
| `{{if:day=monday}}...{{end}}` | Conditional expansion |
| `{{useragent}}` | Browser user agent |
| `{{url}}` | Current page URL |

### Advanced
- **HTML Mode** — Insert rich HTML into contenteditable elements
- **Cycle Snippets** — Rotate through multiple expansions on each use
- **Encrypted Snippets** — Toggle encryption per snippet
- **One-time Snippets** — Flag snippets that should only expand once
- **Domain Rules** — Restrict snippets to specific websites
- **Tags & Notes** — Organize and annotate snippets
- **Drag & Drop** — Reorder snippets manually
- **Category Grouping** — Auto-grouped list with collapsible headers
- **Rename Categories** — Double-click a category header to rename

### Import / Export
- **JSON** — Full export/import with merge or replace
- **CSV** — Export/import for spreadsheet editing
- **Convert** — Import from `.json`, `.csv`, `.texpander`, `.txt`
- **Presets** — One-click install built-in snippet packs

### Tools
- **Snippet Wizard** — Step-by-step guided snippet creation
- **Statistics Panel** — Total snippets, active count, usage stats, storage usage
- **Environment Variables** — Store reusable values (API keys, addresses, etc.)
- **Form Autofill Profiles** — Save and fill name, email, phone, address on any page

### UI
- **Dark / Light / Auto Theme** — Follows system preference or manual toggle
- **Compact View** — Condensed card layout
- **Quick Search** — `Ctrl+Shift+Space` to search and expand from anywhere
- **Context Menu** — Right-click selected text to save as snippet
- **Auto-complete** — Dropdown suggestion when typing prefix
- **Undo** — `Ctrl+Z` to undo last expansion

## Installation

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (toggle in top-right)
3. Click **Load unpacked**
4. Select the extension directory

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+Space` | Quick search snippets |
| `Ctrl+N` (or `Cmd+N`) | New snippet (in popup) |
| `Ctrl+F` (or `Cmd+F`) | Focus search (in popup) |
| `Tab` | Jump to next `{{cursor}}` position |
| `Escape` | Close panels / modals |

## Usage

1. Click the extension icon or press `Ctrl+Shift+Space`
2. Add snippets with a shortcut (e.g. `;sig`) and expansion text
3. Type the shortcut in any text field — it auto-expands
4. Use variables like `{{date}}` for dynamic content

## Development

The extension uses vanilla JavaScript with Chrome Manifest V3:
- `manifest.json` — Extension config
- `popup.html` / `popup.js` — Popup UI
- `content.js` — Content script for expansion in web pages
- `background.js` — Service worker for context menus & commands

---

**Technical Support** — Developed and maintained by Trendloom Studio
