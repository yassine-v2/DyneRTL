'use strict';

// Unicode ranges covering all Arabic script blocks
const ARABIC_RANGES = [
  [0x0600, 0x06FF], // Arabic
  [0x0750, 0x077F], // Arabic Supplement
  [0x08A0, 0x08FF], // Arabic Extended-A
  [0xFB50, 0xFDFF], // Arabic Presentation Forms-A
  [0xFE70, 0xFEFF], // Arabic Presentation Forms-B
];

// Minimum ratio of Arabic letters to total letters to trigger RTL
const ARABIC_THRESHOLD = 0.3;

// Elements that can receive dir="rtl"
const TEXT_SELECTORS = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, dt, dd, td, th';

// Elements that must never be touched (user input areas)
const INPUT_SELECTORS = 'textarea, input, [contenteditable], [role="textbox"]';

let enabled = true;

// Pending elements queued by the MutationObserver batch
const pendingElements = new Set();
let debounceTimer = null;

function isArabicCodePoint(cp) {
  return ARABIC_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi);
}

// Ratio of Arabic letters vs all Unicode letters in a string
function arabicRatio(text) {
  let arabic = 0;
  let letters = 0;
  for (const ch of text) {
    if (/\p{L}/u.test(ch)) {
      letters++;
      if (isArabicCodePoint(ch.codePointAt(0))) arabic++;
    }
  }
  return letters > 0 ? arabic / letters : 0;
}

// Collect raw text while skipping subtrees rooted at <pre>/<code>
function textExcludingCode(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.parentElement && node.parentElement.closest('pre, code')) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let text = '';
  let node;
  while ((node = walker.nextNode())) text += node.textContent;
  return text;
}

function processElement(el) {
  if (!enabled) return;

  // Never touch code blocks or any input/editable area
  if (el.closest('pre, code')) return;
  if (el.matches(INPUT_SELECTORS) || el.closest(INPUT_SELECTORS)) return;

  const text = textExcludingCode(el);
  if (arabicRatio(text) >= ARABIC_THRESHOLD) {
    el.setAttribute('dir', 'rtl');
  } else if (el.getAttribute('dir') === 'rtl') {
    el.removeAttribute('dir');
  }
}

function processAll() {
  document.querySelectorAll(TEXT_SELECTORS).forEach(processElement);
}

function resetAll() {
  document.querySelectorAll(`${TEXT_SELECTORS}[dir="rtl"]`).forEach(el => {
    el.removeAttribute('dir');
  });
}

// Flush pending elements collected from MutationObserver
function flushPending() {
  pendingElements.forEach(processElement);
  pendingElements.clear();
}

function scheduleFlush(el) {
  pendingElements.add(el);
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(flushPending, 60);
}

// Resolve a node to the nearest relevant text element(s) and run fn on each
function resolveAndRun(node, fn) {
  const anchor = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  if (!anchor) return;

  // Bail out early if the mutation originates inside a user input area
  if (anchor.nodeType === Node.ELEMENT_NODE &&
      (anchor.matches(INPUT_SELECTORS) || anchor.closest(INPUT_SELECTORS))) return;

  const target = anchor.closest(TEXT_SELECTORS);
  if (target) {
    fn(target);
    return;
  }
  if (anchor.nodeType === Node.ELEMENT_NODE) {
    anchor.querySelectorAll(TEXT_SELECTORS).forEach(fn);
    if (anchor.matches && anchor.matches(TEXT_SELECTORS)) fn(anchor);
  }
}

const observer = new MutationObserver(mutations => {
  if (!enabled) return;
  for (const mut of mutations) {
    if (mut.type === 'characterData') {
      // Existing element is being updated (streaming token) — debounce to avoid
      // re-running on every single character as the model streams.
      resolveAndRun(mut.target, scheduleFlush);
    } else {
      // New element inserted — process immediately so RTL is visible right away.
      mut.addedNodes.forEach(node => resolveAndRun(node, processElement));
    }
  }
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true,
});

// Cross-browser storage/runtime shim
const api = typeof browser !== 'undefined' ? browser : chrome;

api.storage.local.get('enabled', result => {
  enabled = result.enabled !== false; // default on
  if (enabled) processAll();
});

api.runtime.onMessage.addListener(msg => {
  if (msg.type !== 'SET_ENABLED') return;
  enabled = msg.enabled;
  enabled ? processAll() : resetAll();
});
