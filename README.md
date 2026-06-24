<div align="center">
  <img src="icon/icon128.png" alt="Quick Text Expander Icon" width="100" />

  # ⚡ Quick Text Expander

  **A fast, unapologetically bold Neobrutalist Chrome extension that saves you hours by instantly expanding short snippets into full text.**

  [![Version](https://img.shields.io/badge/version-4.0-blue.svg?style=for-the-badge&color=e64a1f)](#)
  [![Platform](https://img.shields.io/badge/platform-Chrome-lightgrey.svg?style=for-the-badge&color=0ce47b)](#)
  [![License](https://img.shields.io/badge/license-MIT-green.svg?style=for-the-badge&color=ffe156)](#)

  <br />

  ![Screenshot](screenshot.png)

  <br />
</div>

---

## 🚀 Features

### ⚡ Core Engine
* **Instant Expansion** — Type your shortcut (e.g., `;sig`) anywhere, and it explodes into your full snippet.
* **Custom Prefix** — Ensure snippets only fire when preceded by a specific trigger key.
* **Variables & Macros** — Inject `{{date}}`, `{{clipboard}}`, dynamic `{{cursor}}` placement, conditional logic `{{if:day=monday}}`, math `{{=1+1}}`, and more!
* **Auto-correct** — A built-in, lightning-fast dictionary for common typos.

### 🎨 Neobrutalist UI
* **Bold Design** — Built using a stunning, high-contrast Neobrutalism design system (`#e64a1f` reds, `#ffe156` yellows, thick `3px` black borders).
* **Light / Dark Mode** — First-class dark mode support that flips the harsh brutalist palette flawlessly.
* **Compact View** — Density toggle for power users.

### 🛠 Power Tools
* **Search & Filter** — Instant fuzzy-search with advanced operators (`is:`, `domain:`).
* **Form Autofill Profiles** — Save and autofill names, emails, phones, and addresses.
* **Environment Variables** — Store and inject secret keys across multiple snippets.
* **Advanced Routing** — Per-domain rules, single-use snippets, encrypted text, and tag-based organization.

## 📦 Installation

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** using the toggle in the top-right corner.
4. Click **Load unpacked** and select the extension's folder.
5. *Boom.* You're ready to expand.

## ⌨️ Keyboard Shortcuts

| Action | Shortcut |
|---|---|
| **Quick Search / Open** | `Ctrl + Shift + Space` |
| **New Snippet** | `Ctrl + N` / `Cmd + N` |
| **Focus Search** | `Ctrl + F` / `Cmd + F` |
| **Jump to `{{cursor}}`** | `Tab` |
| **Undo Expansion** | `Ctrl + Z` |
| **Close Modals** | `Escape` |

## 🛠 Development & Architecture

Built with raw performance in mind. No bloat, vanilla JS, and Manifest V3.
* `manifest.json` — V3 configuration.
* `popup.html` & `popup.js` — The brutally beautiful UI.
* `content.js` — The engine that powers in-page expansions.
* `background.js` — Service worker for context menus and global hotkeys.

---

<div align="center">
  <b>Developed & Maintained by <a href="https://trendloomstudio.com">Trendloom Studio</a></b><br>
  Lead Developer: Ajit Waghare (<a href="mailto:ajit@trendloom.in">ajit@trendloom.in</a>)
</div>
