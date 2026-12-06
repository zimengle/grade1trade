/**
 * 首页 HomeView — 小小金库状态总览、今日赚币护眼进度、心愿速览、全科与专项闯关入口
 */

import { store } from '../state.js';
import { audio } from '../audio.js';
import { esc, piggyMascotSVG, showToast } from '../ui.js';
import { MATH_TOPICS } from '../data/mathBank.js';
import { CHINESE_TOPICS } from '../data/chineseBank.js';

let activeTopicTab = 'math';

export function renderHomeView(container, { onStartQuiz, onGoTab }) {
  const s = store.state;
  const cfg = s.settings;
  const rate = Math.max(1, Number(cfg.coinsPerYuan) || 100);
  const cap = Number(cfg.dailyCoinCap) || 0;
  const hasDailyCap = cap > 0;
  const dailyPct = hasDailyCap
    ? Math.min(100, Math.round((s.dailyEarnedCoins / cap) * 100))
    : Math.min(100, Math.round(((s.coins % rate) / rate) * 100));
  const capReached = hasDailyCap && s.dailyEarnedCoins >= cap;
  const penalty = Math.max(0, Number(cfg.wrongCoinPenalty) || 0);

  // 心愿速览：挑第一个未达成或最近可达成的心愿
  const topWish = s.wishes[0] || null;
  const wishNeedCoins = topWish ? Math.round(topWish.targetYuan * rate) : 0;
  const wishPct = topWish ? Math.min(100, Math.round((s.coins / Math.max(1, wishNeedCoins)) * 100)) : 0;

  const heartsHtml = Array.from({ length: s.maxEnergy }, (_, i) =>
    `<span class="${i < s.energy ? '' : 'heart-empty'}">❤️</span>`
  ).join('');

  const topics = activeTopicTab === 'math' ? MATH_TOPICS : CHINESE_TOPICS;

  container.innerHTML = `
    <div class="page-pad">
      <!-- 顶部金库英雄卡 -->
      <section class="home-hero" aria-label="我的小小金库">
        <div class="hero-top">
          <div class="brand-row">
            <div class="mascot-badge">${piggyMascotSVG()}</div>
            <div>
              <h1 class="brand-title">小小金库学习乐园</h1>
              <p class="brand-sub">对一次 +${cfg.baseCoinReward} 币 · ${penalty > 0 ? `错一次 -${penalty} 币 · ` : ''}${rate} 币 = 1 元</p>
            </div>
          </div>
          <button type="button" class="audio-quick-btn" id="btn-toggle-voice" title="${cfg.autoRead ? '自动读题已开' : '自动读题已关'}" aria-label="切换自动语音读题">
            ${cfg.autoRead ? '🔊' : '🔇'}
          </button>
        </div>

        <div class="vault-stats">
          <div class="vault-tile">
            <div class="vault-label">🪙 可用金币</div>
            <div class="vault-value">
              <span>${s.coins}</span>
              <span class="vault-yuan">≈ ¥${store.formatYuan(s.coins)}</span>
            </div>
            ${s.frozenCoins > 0 ? `<div class="vault-frozen">🔒 审核冻结中 ${s.frozenCoins} 币</div>` : ''}
          </div>
          <div class="vault-tile">
            <div class="vault-label">⚡ 闯关体力 ${s.energy}/${s.maxEnergy}</div>
            <div class="hearts-row" aria-label="体力 ${s.energy} 颗心">${heartsHtml}</div>
            <div style="font-size:11px;font-weight:700;color:var(--ink-muted);margin-top:4px;">
              ${
                s.streak > 0
                  ? `🔥 当前 ${s.streak} 连对`
                  : cfg.comboBonus > 0
                    ? `连对${cfg.comboEvery}题奖+${cfg.comboBonus}币`
                    : `对 +${cfg.baseCoinReward} 币 / 错 -${penalty} 币`
              }
            </div>
          </div>
        </div>

        <div class="daily-cap-box">
          <div class="daily-cap-head">
            <span>${
              hasDailyCap
                ? capReached
                  ? '☀️ 今日已达标，护眼休息一下哦'
                  : '☀️ 今日赚币进度'
                : '☀️ 今日净赚（每日无上限）'
            }</span>
            <span>${hasDailyCap ? `${s.dailyEarnedCoins} / ${cap} 币` : `${s.dailyEarnedCoins} 币`}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${capReached ? 'is-full' : ''}" style="width: ${dailyPct}%"></div>
          </div>
        </div>
      </section>

      <!-- 心愿单速览 -->
      ${
        topWish
          ? `
        <button type="button" class="wish-preview-bar" id="btn-home-wish">
          <div class="wish-preview-icon">${esc(topWish.icon)}</div>
          <div class="wish-preview-body">
            <div class="wish-preview-top">
              <span>心愿：${esc(topWish.name)}（¥${topWish.targetYuan}）</span>
              <span style="color:${wishPct >= 100 ? 'var(--ok-600)' : 'var(--gold-600)'}">${wishPct >= 100 ? '可兑换啦！' : `${wishPct}%`}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${wishPct >= 100 ? 'is-full' : ''}" style="width:${wishPct}%"></div>
            </div>
          </div>
        </button>`
          : ''
      }

      <!-- 快捷闯关入口 -->
      <div class="section-heading">
        <h2>🚀 开始闯关</h2>
        <span>数学范围：${cfg.mathMaxNumber} 以内</span>
      </div>

      <button type="button" class="launch-mixed" id="btn-start-mixed">
        <div>
          <span class="launch-mixed-title">🌈 语数全科混合大冒险</span>
          <span class="launch-mixed-sub">拼音手打 · 汉字手写 · 数学演算 · 告别蒙选项</span>
        </div>
        <span class="launch-play-pill">出发 →</span>
      </button>

      <div class="subject-grid">
        <button type="button" class="subject-card is-math" id="btn-start-math">
          <span class="subject-icon">🔢</span>
          <span class="subject-name">数学综合闯关</span>
          <span class="subject-desc">加减 · 比大小 · 应用题</span>
        </button>
        <button type="button" class="subject-card is-cn" id="btn-start-cn">
          <span class="subject-icon">📖</span>
          <span class="subject-name">语文综合闯关</span>
          <span class="subject-desc">拼音 · 识字 · 古诗句</span>
        </button>
      </div>

      <!-- 细分专项训练 -->
      <div class="section-heading">
        <h2>🎯 专项训练馆</h2>
        <span>精准练习薄弱点</span>
      </div>

      <div class="topic-tabs">
        <button type="button" class="topic-tab ${activeTopicTab === 'math' ? 'is-active-math' : ''}" id="tab-topic-math">
          数学专项 (${MATH_TOPICS.length})
        </button>
        <button type="button" class="topic-tab ${activeTopicTab === 'chinese' ? 'is-active-cn' : ''}" id="tab-topic-cn">
          语文专项 (${CHINESE_TOPICS.length})
        </button>
      </div>

      <div class="topic-grid">
        ${topics
          .map(
            (t) => `
          <button type="button" class="topic-chip" data-subj="${activeTopicTab}" data-topic="${t.id}">
            <span class="topic-chip-title">${t.icon} ${esc(t.label)}</span>
            <span class="topic-chip-meta">${esc(t.desc)}</span>
          </button>`
          )
          .join('')}
      </div>
    </div>
  `;

  container.querySelector('#btn-toggle-voice').onclick = () => {
    const next = !store.state.settings.autoRead;
    store.updateSettings({ autoRead: next });
    audio.playTap();
    showToast(next ? '🔊 已开启自动语音读题' : '🔇 已关闭自动读题（仍可点喇叭重读）');
    renderHomeView(container, { onStartQuiz, onGoTab });
  };

  container.querySelector('#btn-home-wish')?.addEventListener('click', () => {
    audio.playTap();
    onGoTab('wishlist');
  });

  container.querySelector('#btn-start-mixed').onclick = () => {
    audio.playTap();
    onStartQuiz({ mode: 'mixed', topic: 'all' });
  };
  container.querySelector('#btn-start-math').onclick = () => {
    audio.playTap();
    onStartQuiz({ mode: 'math', topic: 'all' });
  };
  container.querySelector('#btn-start-cn').onclick = () => {
    audio.playTap();
    onStartQuiz({ mode: 'chinese', topic: 'all' });
  };

  container.querySelector('#tab-topic-math').onclick = () => {
    audio.playTap();
    activeTopicTab = 'math';
    renderHomeView(container, { onStartQuiz, onGoTab });
  };
  container.querySelector('#tab-topic-cn').onclick = () => {
    audio.playTap();
    activeTopicTab = 'chinese';
    renderHomeView(container, { onStartQuiz, onGoTab });
  };

  container.querySelectorAll('.topic-chip').forEach((btn) => {
    btn.onclick = () => {
      audio.playTap();
      onStartQuiz({ mode: btn.dataset.subj, topic: btn.dataset.topic });
    };
  });
}
