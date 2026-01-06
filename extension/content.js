console.log("Content script loaded for", window.location.href);

// Inject or toggle a right-hand sidebar into the page
const SIDEBAR_ID = 'darija-sidebar';
const SIDEBAR_STYLE_ID = 'darija-sidebar-styles';

function ensureSidebarStyles() {
  if (document.getElementById(SIDEBAR_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = SIDEBAR_STYLE_ID;
  style.textContent = `
    #${SIDEBAR_ID} { position: fixed; top: 0; right: -420px; width: 420px; height: 100%; background: #fff; box-shadow: -8px 0 24px rgba(11,22,39,0.12); z-index: 2147483647; font-family: Inter, Arial, sans-serif; transition: right 300ms ease; border-left:4px solid #2ea44f; }
    #${SIDEBAR_ID}.open { right: 0; }
    #${SIDEBAR_ID} .ds-header { display:flex; align-items:center; justify-content:space-between; padding:14px 16px; border-bottom:1px solid #eef2f6; }
    #${SIDEBAR_ID} .ds-title { font-weight:700; color:#0b1227 }
    #${SIDEBAR_ID} .ds-sub { font-size:12px; color:#6b7280 }
    #${SIDEBAR_ID} .ds-close { background:transparent; border:none; font-size:18px; cursor:pointer; color:#6b7280 }
    #${SIDEBAR_ID} .ds-body { padding:12px 16px; overflow:auto; height: calc(100% - 120px); }
    #${SIDEBAR_ID} .ds-section { margin-bottom:12px }
    #${SIDEBAR_ID} .ds-original { font-size:13px; color:#374151; background:#f7f9fb; padding:10px; border-radius:8px }
    #${SIDEBAR_ID} .ds-translation { font-size:15px; color:#0b1227; background:#fbfffb; padding:12px; border-radius:8px; border-left:4px solid #2ea44f }
    #${SIDEBAR_ID} .ds-footer { padding:10px 16px; border-top:1px solid #f1f5f8; text-align:right; font-size:12px; color:#6b7280 }
    #${SIDEBAR_ID} .ds-actions { display:flex; gap:8px; margin-top:8px }
    #${SIDEBAR_ID} .btn { padding:8px 10px; border-radius:8px; border:none; cursor:pointer }
    #${SIDEBAR_ID} .btn.primary { background:#2ea44f; color:#fff }
    #${SIDEBAR_ID} .btn.ghost { background:transparent; border:1px solid rgba(11,18,32,0.06); color:#374151 }
    @media (max-width:480px) { #${SIDEBAR_ID} { width: 92vw; } }
  `;
  document.head.appendChild(style);
}

function createSidebarIfNeeded() {
  ensureSidebarStyles();
  let sb = document.getElementById(SIDEBAR_ID);
  if (sb) return sb;

  sb = document.createElement('aside');
  sb.id = SIDEBAR_ID;
  sb.innerHTML = `
    <div class="ds-header">
      <div>
        <div class="ds-title">Darija Translation</div>
        <div class="ds-sub">Original → Translation</div>
      </div>
      <button class="ds-close" title="Close">✕</button>
    </div>
    <div class="ds-body">
      <div class="ds-section">
        <div style="font-size:12px;color:#6b7280;margin-bottom:6px">Selected text</div>
        <div id="ds-original" class="ds-original">(selectionnez du texte)</div>
      </div>
      <div class="ds-section">
        <div style="font-size:12px;color:#6b7280;margin-bottom:6px">Translation</div>
        <div id="ds-translation" class="ds-translation">(résultat)</div>
        <div class="ds-actions">
          <button id="ds-copy" class="btn ghost">Copier</button>
          <button id="ds-refresh" class="btn primary">Re-traduire</button>
        </div>
      </div>
    </div>
    <div class="ds-footer">Translation powered by your Java backend</div>
  `;

  document.body.appendChild(sb);

  // Close button
  sb.querySelector('.ds-close').addEventListener('click', () => {
    sb.classList.remove('open');
  });

  // Copy button
  sb.querySelector('#ds-copy').addEventListener('click', async () => {
    const txt = document.getElementById('ds-translation').innerText || '';
    try {
      await navigator.clipboard.writeText(txt);
      const btn = document.getElementById('ds-copy');
      const prev = btn.innerText;
      btn.innerText = 'Copié';
      setTimeout(() => btn.innerText = prev, 1200);
    } catch (e) {
      console.warn('Clipboard failed', e);
    }
  });

  // Refresh / retranslate button: will request background to translate current original text (if any)
  sb.querySelector('#ds-refresh').addEventListener('click', () => {
    const original = document.getElementById('ds-original').innerText || '';
    if (!original) return;
    // Ask background to call API by sending a context-like message
    chrome.runtime.sendMessage({ type: 'requestTranslation', text: original }, (resp) => {
      // optional: handle immediate response
      console.log('requestTranslation response', resp);
    });
  });

  return sb;
}

function updateSidebarContent(original, translation, error) {
  const sb = createSidebarIfNeeded();
  const origEl = document.getElementById('ds-original');
  const transEl = document.getElementById('ds-translation');
  origEl.innerText = original || '';
  if (error) {
    transEl.innerText = error;
    transEl.style.borderLeft = '4px solid #f44336';
    transEl.setAttribute('dir', 'ltr');
  } else {
    transEl.innerText = translation || '';
    transEl.style.borderLeft = '4px solid #2ea44f';
    // detect Arabic characters and set direction
    const hasArabic = /[\u0600-\u06FF]/.test(transEl.innerText);
    transEl.setAttribute('dir', hasArabic ? 'rtl' : 'ltr');
  }
}

function toggleSidebar(open) {
  const sb = createSidebarIfNeeded();
  if (typeof open === 'boolean') {
    if (open) sb.classList.add('open'); else sb.classList.remove('open');
  } else {
    sb.classList.toggle('open');
  }
}

function removeSidebar() {
  const sb = document.getElementById(SIDEBAR_ID);
  if (sb) sb.remove();
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Content script received message:', message);
  if (!message || !message.type) return;

  if (message.type === 'toggleSidebar') {
    toggleSidebar();
    sendResponse({ status: 'toggled' });
    return true;
  }

  if (message.type === 'showTranslation') {
    const original = message.original || message.text || '';
    const translation = message.translation || '';
    const error = message.error || null;
    updateSidebarContent(original, translation, error);
    toggleSidebar(true);
    sendResponse({ status: 'shown' });
    return true;
  }

  // background may request that page-level translation be performed (when user clicks Refresh)
  if (message.type === 'setSidebarText') {
    const original = message.text || '';
    updateSidebarContent(original, message.translation || '', message.error || null);
    return true;
  }
});

// Also handle direct messages (from popup or other parts)
chrome.runtime.onMessageExternal && console.log('external messaging enabled');

console.log('Darija Translator content script ready!');