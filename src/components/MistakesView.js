/**
 * 错题消灭站 MistakesView
 * - 展示当前体力与收录的错题列表
 * - 每答对消灭 1 道错题，移出错题本并立刻恢复 +1 ❤️ 体力（且可获少量复习金币）
 */

import { store } from '../state.js';
import { audio } from '../audio.js';
import { esc, showToast } from '../ui.js';

export function renderMistakesView(container, { onStartMistakes }) {
  const s = store.state;
  const count = s.mistakes.length;
  const heartsHtml = Array.from({ length: s.maxEnergy }, (_, i) =>
    `<span class="${i < s.energy ? '' : 'heart-empty'}">❤️</span>`
  ).join('');

  const listHtml =
    count === 0
      ? `
      <div class="card empty-state">
        <div class="empty-state-icon">🌟</div>
        <div style="font-size:16px;font-weight:900;color:var(--ink-primary);">错题本空空如也！</div>
        <div style="font-size:13px;margin-top:6px;line-height:1.5;">
          你已经累计消灭了 <strong>${s.stats.mistakesCured}</strong> 道错题。<br />
          如果在闯关时不小心答错，题目会自动来这里等你复习哦！
        </div>
        ${
          s.energy < s.maxEnergy
            ? `<button type="button" class="btn btn-gold" id="btn-empty-refill" style="margin-top:14px;">✨ 补满体力继续闯关</button>`
            : ''
        }
      </div>`
      : s.mistakes
          .map((q) => {
            const tagCls = q.subject === 'math' ? 'is-math' : 'is-cn';
            return `
            <div class="mistake-row">
              <div style="min-width:0;flex:1;">
                <span class="q-tag ${tagCls}">${esc(q.categoryLabel)}</span>
                <span style="font-size:11px;font-weight:700;color:var(--ink-muted);margin-left:6px;">错过 ${q.wrongCount || 1} 次</span>
                <p class="mistake-prompt">${esc(q.prompt)}</p>
              </div>
              <button type="button" class="btn btn-ok btn-sm" data-cure-one="${esc(q.id)}">消灭</button>
            </div>`;
          })
          .join('');

  container.innerHTML = `
    <div class="page-pad">
      <section class="mistakes-banner">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div>
            <h1 style="margin:0;font-size:20px;font-weight:900;color:#14532d;">🩹 错题消灭站</h1>
            <p style="margin:3px 0 0;font-size:12px;font-weight:700;color:#166534;">
              每消灭 1 道错题，立刻恢复 <strong>+1 ❤️ 体力</strong>！
            </p>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;font-weight:800;color:#166534;">当前体力</div>
            <div class="hearts-row" style="margin-top:2px;">${heartsHtml}</div>
          </div>
        </div>

        ${
          count > 0
            ? `<button type="button" class="btn btn-ok btn-block" id="btn-cure-all">⚔️ 开始消灭错题（共 ${count} 道）</button>`
            : ''
        }
      </section>

      <div class="section-heading">
        <h2>📋 待消灭错题</h2>
        <span>累计已消灭 ${s.stats.mistakesCured} 道</span>
      </div>

      ${listHtml}
    </div>
  `;

  container.querySelector('#btn-cure-all')?.addEventListener('click', () => {
    audio.playTap();
    onStartMistakes();
  });

  container.querySelector('#btn-empty-refill')?.addEventListener('click', () => {
    store.refillEnergyFree();
    audio.playCoin();
    showToast('❤️ 体力已补满！');
    renderMistakesView(container, { onStartMistakes });
  });

  container.querySelectorAll('[data-cure-one]').forEach((btn) => {
    btn.onclick = () => {
      // 把选中的错题置顶并进入消灭模式
      const id = btn.dataset.cureOne;
      const idx = store.state.mistakes.findIndex((m) => m.id === id);
      if (idx > 0) {
        const [item] = store.state.mistakes.splice(idx, 1);
        store.state.mistakes.unshift(item);
        store.save();
      }
      audio.playTap();
      onStartMistakes();
    };
  });
}
