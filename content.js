// content.js
// Works in both Firefox (browser.*) and Chrome (chrome.*)
const browser = globalThis.browser ?? globalThis.chrome;

// Runs on every page. Reads saved rules from storage and, for any rule whose
// URL pattern matches the current page, appends text to matching elements.

(function () {
  const STORAGE_KEY = "awsFriendlyNamesRules";
  const PROCESSED_ATTR = "data-aws-friendly-names-applied";

  // Convert a simple wildcard pattern (e.g. "https://example.com/*") into a RegExp.
  // "*" matches any sequence of characters. Everything else is matched literally.
  function patternToRegex(pattern) {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    const withWildcard = escaped.replace(/\*/g, ".*");
    return new RegExp("^" + withWildcard + "$");
  }

  function urlMatches(pattern, url) {
    try {
      return patternToRegex(pattern).test(url);
    } catch (e) {
      console.warn("[AWS Friendly Names] Bad URL pattern:", pattern, e);
      return false;
    }
  }

  function applyRule(rule) {
    if (!rule.enabled) return;
    if (!urlMatches(rule.urlPattern, window.location.href)) return;

    const targetText = rule.targetText ?? rule.selector;
    if (!targetText) return;

    const elements = Array.from(document.querySelectorAll("span, div"))
      .filter((el) => el.textContent === targetText)
      .filter(
        (el) =>
          !Array.from(el.querySelectorAll("span, div")).some(
            (child) => child.textContent === targetText
          )
      );

    elements.forEach((el) => {
      if (rule.runOnce && el.hasAttribute(PROCESSED_ATTR)) return;

      const appendText = ` ${rule.text.replace(/^\s+/, "")}`;
      if (rule.mode === "html") {
        el.insertAdjacentHTML("beforeend", appendText);
      } else {
        el.appendChild(document.createTextNode(appendText));
      }
      el.setAttribute(PROCESSED_ATTR, "1");
    });
  }

  function applyAllRules(rules) {
    rules.forEach(applyRule);
  }

  function init() {
    browser.storage.local
      .get(STORAGE_KEY)
      .then((result) => {
        const rules = result[STORAGE_KEY] || [];
        if (!rules.length) return;

        applyAllRules(rules);

        // Re-apply when the page adds new matching elements later (SPA / lazy content).
        const observer = new MutationObserver(() => applyAllRules(rules));
        observer.observe(document.documentElement, {
          childList: true,
          subtree: true,
        });
      })
      .catch((e) => console.warn("[AWS Friendly Names] storage error:", e));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
