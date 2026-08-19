# AWS Friendly Names

A browser extension (Firefox and Chrome) that appends friendly labels to `<span>` and `<div>` elements on AWS Console pages, making it easy to identify resources by name at a glance.

## What it does

- **One-off mode**: open the popup on any tab, enter the exact existing span or div
  text and text to append, then click "Append now" — it appends immediately to
  that tab only, nothing is saved.
- **Auto mode**: save a rule (URL pattern + target span text + text). From then
  on, every time you load a matching page, the content script appends the text
  automatically. Rules persist in local extension storage.

## Install (temporary, for testing)

### Firefox

1. Open Firefox and go to `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select the `manifest.json` file in this folder.
4. The extension icon appears in the toolbar. Temporary add-ons are removed
   when Firefox restarts — reload the same way if needed.

### Chrome

1. Open Chrome and go to `chrome://extensions`.
2. Enable **Developer mode** (toggle in the top-right).
3. Click **Load unpacked**.
4. Select this folder.
5. The extension icon appears in the toolbar. It persists across restarts until
   you remove it.

## Install permanently

### Firefox

Firefox requires extensions to be signed to install permanently (outside of
Developer Edition / Nightly with signing disabled). Options:

- Submit to [addons.mozilla.org](https://addons.mozilla.org/developers/) for
  signing (can be self-distributed and unlisted, doesn't need to go public).
- Or use Firefox Developer Edition/Nightly with
  `xpinstall.signatures.required` set to `false` in `about:config`.

To package for signing, zip the contents of this folder (not the folder
itself) into a `.zip`, then use `web-ext sign` or the AMO upload form.

### Chrome

Submit to the [Chrome Web Store](https://chrome.google.com/webstore/devconsole)
or distribute as a `.crx` for managed enterprise installs. To package, zip the
folder contents and upload via the developer console.

## Usage notes

- **URL pattern** supports a simple `*` wildcard, e.g.
  `https://example.com/*` or `https://*.example.com/dashboard*`. It's matched
  against the full page URL.
- **Target text** is matched exactly against each `<span>` or `<div>`'s `textContent`,
  but only when that element has no nested `<span>` or `<div>` children containing
  the same text (to avoid double-matching a parent and child).
  For example, entering `abcdef` matches `<span>abcdef</span>` or `<div>abcdef</div>`
  and does not match elements containing additional text.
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

## AWS Console shortcodes

When the URL pattern field contains no `://`, the extension treats it as an AWS
console service shortcode and automatically expands it to a wildcard pattern
that matches any account's console URL for that service.

For example, entering `aos` in the URL pattern field is saved as:

```
https://*.console.aws.amazon.com/aos/*
```

This means a single rule works across all AWS accounts, since the account-specific
subdomain (e.g. `939903693104-jmhucswb.ap-southeast-2`) is covered by the `*`.

When you open the popup while on an AWS console page, the URL pattern field
pre-fills with just the service shortcode rather than the full origin URL.

Common service shortcodes:

| Service | Shortcode |
|---|---|
| OpenSearch | `aos` |
| ElastiCache | `elasticache` |
| RDS | `rds` |
| EC2 | `ec2` |
| S3 | `s3` |
| Lambda | `lambda` |

## Import / Export

Saved rules can be exported to a JSON file and imported back — useful for
sharing a rule set between machines or keeping a backup.

### Export

Click **Export rules** in the popup. The browser downloads a file called
`aws-friendly-names.json` containing all current rules.

### Import

Importing uses a paste-based approach (both Firefox and Chrome close extension
popups when a file dialog opens):

1. Open `aws-friendly-names.json` in any text editor and copy all the content.
2. Click **Import rules** in the popup — a textarea appears.
3. Paste the JSON into the textarea.
4. Click **Confirm import**.

Imported rules are merged with any existing rules (nothing is overwritten).

The import format is a JSON array of rule objects:

```json
[
  {
    "urlPattern": "https://*.console.aws.amazon.com/aos/*",
    "targetText": "my-cluster-name",
    "text": "(Production)",
    "mode": "text",
    "runOnce": true,
    "enabled": true
  }
]
```

## Files

- `manifest.json` — extension manifest (Manifest V3, Firefox and Chrome)
- `content.js` — runs on every page, applies saved rules, watches for
  dynamic DOM changes
- `popup.html` / `popup.js` — toolbar popup for one-off runs and rule
  management
- `icons/` — toolbar and extension manager icons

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
document.querySelectorAll("span, div").forEach((el) => {
  if (el.textContent === "abcdef" && !el.querySelector("span, div")) {
    el.appendChild(document.createTextNode(" - 123"));
  }
});
```

That's the whole extension at that point — no popup or storage needed.
