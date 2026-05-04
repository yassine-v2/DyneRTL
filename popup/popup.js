'use strict';

const api = typeof browser !== 'undefined' ? browser : chrome;

const toggle = document.getElementById('toggle');
const statusText = document.getElementById('status-text');

function setStatus(on) {
  statusText.textContent = on ? 'Detecting Arabic text' : 'Paused';
  statusText.classList.toggle('off', !on);
}

// Restore saved state
api.storage.local.get('enabled', result => {
  const on = result.enabled !== false;
  toggle.checked = on;
  setStatus(on);
});

toggle.addEventListener('change', () => {
  const on = toggle.checked;
  setStatus(on);
  api.storage.local.set({ enabled: on });

  // Notify the active tab's content script
  api.tabs.query({ active: true, currentWindow: true }, tabs => {
    if (!tabs.length) return;
    api.tabs.sendMessage(tabs[0].id, { type: 'SET_ENABLED', enabled: on }).catch(() => {
      // Tab may not have the content script (non-claude.ai page) — ignore
    });
  });
});
