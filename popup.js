// popup.js
// Works in both Firefox (browser.*) and Chrome (chrome.*)
const browser = globalThis.browser ?? globalThis.chrome;
const STORAGE_KEY = "awsFriendlyNamesRules";

const patternInput = document.getElementById("urlPattern");
const targetTextInput = document.getElementById("targetText");
const textInput = document.getElementById("text");
const modeSelect = document.getElementById("mode");
const runOnceCheckbox = document.getElementById("runOnce");
const saveBtn = document.getElementById("saveBtn");
const runNowBtn = document.getElementById("runNowBtn");
const rulesList = document.getElementById("rulesList");
const statusEl = document.getElementById("status");

function setStatus(msg, isError) {
  statusEl.textContent = msg;
  statusEl.style.color = isError ? "#c0392b" : "#27ae60";
  setTimeout(() => {
    statusEl.textContent = "";
  }, 3000);
}

async function getActiveTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

// If the input is a bare AWS service code (e.g. "aos"), expand it to the
// wildcard console pattern: https://*.console.aws.amazon.com/<service>/*
function expandPattern(value) {
  const trimmed = value.trim();
  if (!trimmed.includes("://")) {
    return `https://*.console.aws.amazon.com/${trimmed}/*`;
  }
  return trimmed;
}

async function prefill() {
  const tab = await getActiveTab();
  if (tab && tab.url) {
    try {
      const u = new URL(tab.url);
      // If this looks like an AWS console URL, pre-fill with just the service code.
      const awsConsole = u.hostname.match(/^[\w-]+\.console\.aws\.amazon\.com$/);
      if (awsConsole) {
        // First path segment is the service code (e.g. /aos/... → "aos")
        const service = u.pathname.split("/").filter(Boolean)[0];
        patternInput.value = service || u.pathname.split("/").filter(Boolean)[0] || "";
      } else {
        patternInput.value = `${u.origin}/*`;
      }
    } catch (e) {
      // tab.url may be a non-http URL (e.g. about:), ignore
    }
  }
}

async function loadRules() {
  const result = await browser.storage.local.get(STORAGE_KEY);
  return result[STORAGE_KEY] || [];
}

async function saveRules(rules) {
  await browser.storage.local.set({ [STORAGE_KEY]: rules });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderRules(rules) {
  rulesList.innerHTML = "";
  if (!rules.length) {
    rulesList.innerHTML = '<p class="empty">No saved rules yet.</p>';
    return;
  }
  rules.forEach((rule, idx) => {
    const row = document.createElement("div");
    row.className = "rule-row";
    row.innerHTML = `
      <div class="rule-info">
        <strong>${escapeHtml(rule.targetText ?? rule.selector)}</strong> on <code>${escapeHtml(rule.urlPattern)}</code><br>
        <span class="rule-text">+ "${escapeHtml(rule.text)}"</span>
      </div>
      <button data-idx="${idx}" class="deleteBtn">Delete</button>
    `;
    rulesList.appendChild(row);
  });
  rulesList.querySelectorAll(".deleteBtn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idx = parseInt(btn.getAttribute("data-idx"), 10);
      const current = await loadRules();
      current.splice(idx, 1);
      await saveRules(current);
      renderRules(current);
      setStatus("Rule deleted.");
    });
  });
}

saveBtn.addEventListener("click", async () => {
  const rule = {
    urlPattern: expandPattern(patternInput.value),
    targetText: targetTextInput.value,
    text: textInput.value,
    mode: modeSelect.value,
    runOnce: runOnceCheckbox.checked,
    enabled: true,
  };
  if (!rule.urlPattern || !rule.targetText || !rule.text) {
    setStatus("Please fill in URL pattern or service code, target span text, and text.", true);
    return;
  }
  const rules = await loadRules();
  rules.push(rule);
  await saveRules(rules);
  renderRules(rules);
  setStatus("Rule saved. Reload the target page to apply.");
});

runNowBtn.addEventListener("click", async () => {
  const targetText = targetTextInput.value;
  const text = textInput.value;
  const mode = modeSelect.value;
  if (!targetText || !text) {
    setStatus("Please fill in target span text and text.", true);
    return;
  }
  const tab = await getActiveTab();
  try {
    await browser.scripting.executeScript({
      target: { tabId: tab.id },
      func: (target, txt, m) => {
        const matchingSpans = Array.from(document.querySelectorAll("span"))
          .filter((el) => el.textContent === target)
          .filter(
            (el) =>
              !Array.from(el.querySelectorAll("span")).some(
                (child) => child.textContent === target
              )
          );

        matchingSpans.forEach((el) => {
          const appendText = ` ${txt.replace(/^\s+/, "")}`;
          if (m === "html") {
            el.insertAdjacentHTML("beforeend", appendText);
          } else {
            el.appendChild(document.createTextNode(appendText));
          }
        });
      },
      args: [targetText, text, mode],
    });
    setStatus("Applied to current page.");
  } catch (e) {
    setStatus("Failed: " + e.message, true);
  }
});

const exportBtn = document.getElementById("exportBtn");
const importBtn = document.getElementById("importBtn");
const importArea = document.getElementById("importArea");
const importJson = document.getElementById("importJson");
const importConfirmBtn = document.getElementById("importConfirmBtn");
const importCancelBtn = document.getElementById("importCancelBtn");

exportBtn.addEventListener("click", async () => {
  const rules = await loadRules();
  const json = JSON.stringify(rules, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "aws-friendly-names.json";
  a.click();
  URL.revokeObjectURL(url);
  setStatus(`Exported ${rules.length} rule${rules.length !== 1 ? "s" : ""}.`);
});

importBtn.addEventListener("click", () => {
  importJson.value = "";
  importArea.style.display = "block";
  importJson.focus();
});

importCancelBtn.addEventListener("click", () => {
  importArea.style.display = "none";
});

importConfirmBtn.addEventListener("click", async () => {
  try {
    const imported = JSON.parse(importJson.value.trim());
    if (!Array.isArray(imported)) throw new Error("Expected a JSON array.");
    const existing = await loadRules();
    const merged = [...existing, ...imported];
    await saveRules(merged);
    renderRules(merged);
    importArea.style.display = "none";
    setStatus(`Imported ${imported.length} rule${imported.length !== 1 ? "s" : ""}.`);
  } catch (err) {
    setStatus("Import failed: " + err.message, true);
  }
});

(async function initPopup() {
  await prefill();
  renderRules(await loadRules());
})();
