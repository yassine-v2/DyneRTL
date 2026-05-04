# DyneRTL

A lightweight browser extension that auto-detects Arabic text in AI chat platforms and applies RTL (right-to-left) direction per element — no configuration required.

## Features

- **Automatic detection** — identifies Arabic text using Unicode block ranges, no regex heuristics
- **Per-element granularity** — each `<p>`, `<li>`, `<h1>`–`<h6>`, `<blockquote>`, and table cell is evaluated independently
- **Mixed content safe** — elements with predominantly Latin text stay LTR; only elements above 30% Arabic characters are switched
- **Code blocks always LTR** — `<pre>` and `<code>` are never touched
- **Input box safe** — `<textarea>`, `<input>`, `[contenteditable]`, and `[role="textbox"]` are fully excluded
- **Streaming-aware** — a `MutationObserver` applies RTL to new elements immediately as the model streams; `characterData` mutations are debounced to avoid per-token thrashing
- **Enable / disable toggle** — popup switch persists across tabs via `chrome.storage.local`
- **Zero network requests** — everything runs locally inside the page

## Supported Platforms

| Platform | Status |
|---|---|
| [claude.ai](https://claude.ai) | ✅ Supported |
| Others | Extensible — add a `matches` entry in `manifest.json` |

## Installation

### Chrome / Chromium / Edge

1. Download or clone this repository
2. Open `chrome://extensions`
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the `DyneRTL/` folder
5. The extension icon appears in the toolbar

### Firefox

1. Open `about:debugging`
2. Click **This Firefox**
3. Click **Load Temporary Add-on**
4. Select `manifest.json` inside the `DyneRTL/` folder

> For a permanent Firefox install, the extension must be signed via [addons.mozilla.org](https://addons.mozilla.org).

## File Structure

```
DyneRTL/
├── manifest.json        # MV3 manifest (Chrome + Firefox compatible)
├── content.js           # Arabic detection, RTL injection, MutationObserver
├── icons/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
└── popup/
    ├── popup.html       # Extension popup UI
    ├── popup.js         # Toggle logic + storage sync
    └── popup.css        # Dark-themed popup styles
```

## How It Works

`content.js` runs at `document_idle` on matching pages. For every qualifying text element:

1. A `TreeWalker` collects all text nodes, skipping anything inside `<pre>` or `<code>`
2. The ratio of Arabic code points (across five Unicode blocks) to total Unicode letters is calculated
3. If the ratio exceeds **30%**, `dir="rtl"` is set on the element; otherwise any previously set `dir` is removed

A `MutationObserver` watches the entire document subtree:
- `childList` mutations (new elements) → processed **synchronously**
- `characterData` mutations (streaming tokens) → debounced **60 ms** to batch rapid updates

## Arabic Unicode Blocks Detected

| Block | Range |
|---|---|
| Arabic | U+0600 – U+06FF |
| Arabic Supplement | U+0750 – U+077F |
| Arabic Extended-A | U+08A0 – U+08FF |
| Arabic Presentation Forms-A | U+FB50 – U+FDFF |
| Arabic Presentation Forms-B | U+FE70 – U+FEFF |

## Extending to Other Platforms

Open `manifest.json` and add a URL pattern to `content_scripts[].matches`:

```json
"matches": [
  "*://claude.ai/*",
  "*://chatgpt.com/*",
  "*://gemini.google.com/*"
]
```

## License

MIT — see [LICENSE](LICENSE)
