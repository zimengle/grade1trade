/**
 * 通用 UI 辅助函数：防 XSS 转义、Toast 轻提示、金币/彩屑动画、弹窗管理、可爱吉祥物 SVG
 */

export function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function showToast(message, duration = 2200) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, duration);
}

/**
 * 放一场金币/星星庆祝彩屑
 */
export function burstFx(isBig = false) {
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const symbols = isBig ? ['🪙', '⭐', '🎉', '✨', '🏆', '💫'] : ['🪙', '⭐', '✨'];
  const count = isBig ? 18 : 8;
  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    span.className = 'fx-particle';
    span.textContent = symbols[i % symbols.length];
    const startX = 25 + Math.random() * 50;
    const startY = 38 + Math.random() * 20;
    const dx = (Math.random() - 0.5) * (isBig ? 260 : 160);
    const dy = -80 - Math.random() * (isBig ? 190 : 110);
    const rot = (Math.random() - 0.5) * 320;
    span.style.left = `${startX}%`;
    span.style.top = `${startY}%`;
    span.style.setProperty('--dx', `${dx}px`);
    span.style.setProperty('--dy', `${dy}px`);
    span.style.setProperty('--rot', `${rot}deg`);
    layer.appendChild(span);
    setTimeout(() => span.remove(), 1000);
  }
}

export function openModal(htmlContent, onMount) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.hidden = false;
  root.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true">${htmlContent}</div>`;

  const close = () => {
    root.hidden = true;
    root.innerHTML = '';
  };

  root.onclick = (e) => {
    if (e.target === root) close();
  };

  if (onMount) onMount(root.querySelector('.modal-card'), close);
  return close;
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.hidden = true;
  root.innerHTML = '';
}

export function formatTime(ts) {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

/**
 * 原创金色小猪存钱罐 SVG 吉祥物
 */
export function piggyMascotSVG() {
  return `
    <svg width="34" height="34" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="32" cy="12" r="7" fill="#FBBF24" stroke="#D97706" stroke-width="2.5"/>
      <text x="32" y="15.5" text-anchor="middle" font-size="9" font-weight="900" fill="#92400E">¥</text>
      <path d="M16 25C16 19 20 15 24 18" fill="#FDA4AF" stroke="#E11D48" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M48 25C48 19 44 15 40 18" fill="#FDA4AF" stroke="#E11D48" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse cx="32" cy="37" rx="22" ry="18" fill="#FBCFE8" stroke="#E11D48" stroke-width="2.5"/>
      <rect x="26" y="22" width="12" height="3.5" rx="1.75" fill="#9F1239"/>
      <circle cx="23" cy="34" r="2.6" fill="#2C221B"/>
      <circle cx="41" cy="34" r="2.6" fill="#2C221B"/>
      <ellipse cx="32" cy="41" rx="7.5" ry="5.5" fill="#FDA4AF" stroke="#E11D48" stroke-width="2"/>
      <circle cx="29.5" cy="41" r="1.4" fill="#9F1239"/>
      <circle cx="34.5" cy="41" r="1.4" fill="#9F1239"/>
      <circle cx="17" cy="40" r="2.5" fill="#FB7185" opacity="0.5"/>
      <circle cx="47" cy="40" r="2.5" fill="#FB7185" opacity="0.5"/>
    </svg>
  `;
}
