/**
 * 小小金库学习乐园 — 应用入口与路由协调器
 */

import { store } from './state.js';
import { audio } from './audio.js';
import { renderHomeView } from './components/HomeView.js';
import { renderWishlistView } from './components/WishlistView.js';
import { renderMistakesView } from './components/MistakesView.js';
import { renderParentView, lockParentPanel } from './components/ParentView.js';
import { QuestionArena } from './components/QuestionArena.js';

const viewRoot = document.getElementById('view-root');
const bottomNav = document.getElementById('bottom-nav');

let currentTab = 'home';
let activeArena = null;

function updateNavBadges() {
  const s = store.state;

  // 错题本角标
  const mBadge = document.getElementById('nav-badge-mistakes');
  if (mBadge) {
    if (s.mistakes.length > 0) {
      mBadge.hidden = false;
      mBadge.textContent = s.mistakes.length > 99 ? '99+' : String(s.mistakes.length);
    } else {
      mBadge.hidden = true;
    }
  }

  // 家长待审批角标
  const pBadge = document.getElementById('nav-badge-parent');
  if (pBadge) {
    const pending = store.getPendingRedemptionsCount();
    if (pending > 0) {
      pBadge.hidden = false;
      pBadge.textContent = String(pending);
    } else {
      pBadge.hidden = true;
    }
  }

  // 心愿可兑换角标
  const wBadge = document.getElementById('nav-badge-wishlist');
  if (wBadge) {
    const rate = Math.max(1, Number(s.settings.coinsPerYuan) || 100);
    const affordable = s.wishes.filter((w) => s.coins >= Math.round(w.targetYuan * rate)).length;
    if (affordable > 0) {
      wBadge.hidden = false;
      wBadge.textContent = String(affordable);
    } else {
      wBadge.hidden = true;
    }
  }
}

function exitArenaIfActive() {
  if (activeArena) {
    activeArena.destroy();
    activeArena = null;
  }
  viewRoot.classList.remove('is-locked-scroll');
  bottomNav.hidden = false;
}

function startQuiz({ mode, topic = 'all' }) {
  exitArenaIfActive();
  bottomNav.hidden = true;
  viewRoot.classList.add('is-locked-scroll');
  viewRoot.scrollTop = 0;

  activeArena = new QuestionArena(viewRoot, {
    mode,
    topic,
    onExit: () => {
      exitArenaIfActive();
      goTab(mode === 'mistakes' ? 'mistakes' : 'home');
    },
    onGoMistakes: () => {
      exitArenaIfActive();
      goTab('mistakes');
    },
  });
}

function goTab(tab) {
  exitArenaIfActive();
  if (currentTab === 'parent' && tab !== 'parent') {
    // 离开家长页后自动上锁，防止孩子误进
    lockParentPanel();
  }
  currentTab = tab;
  viewRoot.scrollTop = 0;

  bottomNav.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === tab);
  });

  if (tab === 'home') {
    renderHomeView(viewRoot, {
      onStartQuiz: startQuiz,
      onGoTab: goTab,
    });
  } else if (tab === 'wishlist') {
    renderWishlistView(viewRoot);
  } else if (tab === 'mistakes') {
    renderMistakesView(viewRoot, {
      onStartMistakes: () => startQuiz({ mode: 'mistakes' }),
    });
  } else if (tab === 'parent') {
    renderParentView(viewRoot);
  }
  updateNavBadges();
}

// 绑定底部导航
bottomNav.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playTap();
    goTab(btn.dataset.tab);
  });
});

// 状态变化时实时刷新角标
store.subscribe(() => {
  updateNavBadges();
});

// 启动应用
goTab('home');
