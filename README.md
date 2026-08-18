# Firefox Span Appender

A small Firefox extension that appends text to `<span>` elements whose contents
match an exact value on chosen pages.

## What it does

- **One-off mode**: open the popup on any tab, enter the exact existing span
  text and text to append, then click "Append now" — it appends immediately to
  that tab only, nothing is saved.
- **Auto mode**: save a rule (URL pattern + target span text + text). From then
  on, every time you load a matching page, the content script appends the text
  automatically. Rules persist in local extension storage.

## Install (temporary, for testing)

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file in this folder.
4. The extension icon appears in the toolbar. Temporary add-ons are removed
   when Firefox restarts — reload the same way if needed.

## Install permanently

Firefox requires extensions to be signed to install permanently (outside of
Developer Edition / Nightly with signing disabled). Options:

- Submit to [addons.mozilla.org](https://addons.mozilla.org/developers/) for
  signing (can be self-distributed and unlisted, doesn't need to go public).
- Or use Firefox Developer Edition/Nightly with
  `xpinstall.signatures.required` set to `false` in `about:config`.

To package for signing, zip the contents of this folder (not the folder
itself) into a `.zip`, then use `web-ext sign` or the AMO upload form.

## Usage notes

- **URL pattern** supports a simple `*` wildcard, e.g.
  `https://example.com/*` or `https://*.example.com/dashboard*`. It's matched
  against the full page URL.
- **Target span text** is matched exactly against each span's `textContent`.
  For example, entering `abcdef` matches `<span>abcdef</span>`
  and does not match spans containing additional text.
- **Append spacing**: the extension inserts exactly one space between the
  existing span text and the appended text. Leading whitespace in the append
  input is removed to prevent double spaces.
- **Insert as**: "Plain text" is always safe. "HTML" lets you insert markup
  (e.g. `<b>New</b>`) but only use this on pages you trust, since it's inserted
  via `insertAdjacentHTML`.
- **Only append once per element**: when checked, the extension marks each
  element it touches so repeated page mutations (e.g. single-page apps)
  don't keep re-appending. Uncheck if you actually want it to reapply every
  time the element reappears.
- Multiple rules can be saved and will all run independently.

## Files

- `manifest.json` — extension manifest (Manifest V3, Firefox)
- `content.js` — runs on every page, applies saved rules, watches for
  dynamic DOM changes
- `popup.html` / `popup.js` — toolbar popup for one-off runs and rule
  management

## Customizing for a hard-coded use case

If you don't need the popup at all and just want it to always target one
specific site/target-text pair, you can skip storage entirely: replace the body
of `content.js` with a fixed target text and append value, and a `matches` entry in
`manifest.json` scoped to just that site, e.g.:

```json
"content_scripts": [
  {
    "matches": ["https://your-site.example/*"],
    "js": ["content.js"],
    "run_at": "document_idle"
  }
]
```

and in `content.js`:

```js
document.querySelectorAll("span").forEach((el) => {
  if (el.textContent === "abcdef") {
    el.appendChild(document.createTextNode(" - 123"));
  }
});
```

That's the whole extension at that point — no popup or storage needed.
