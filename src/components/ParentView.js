/**
 * 家长后台 ParentView（默认密码 1234）
 * - 4 位数字密码锁
 * - 提现/心愿审批（确认发放 / 退回金币）
 * - 汇率、每日赚币上限、数学最大数字（10/20/50/100）、密码修改
 * - 学习统计与 JSON 存档导出/导入
 */

import { store } from '../state.js';
import { audio } from '../audio.js';
import { esc, showToast, openModal, formatTime } from '../ui.js';

let isUnlocked = false;
let pinBuffer = '';
let parentSubTab = 'approve'; // 'approve' | 'settings' | 'data'

export function lockParentPanel() {
  isUnlocked = false;
  pinBuffer = '';
}

export function renderParentView(container) {
  if (!isUnlocked) {
    renderPinGate(container);
    return;
  }
  renderDashboard(container);
}

function renderPinGate(container) {
  const dots = [0, 1, 2, 3]
    .map((i) => `<span class="pin-dot ${i < pinBuffer.length ? 'is-filled' : ''}"></span>`)
    .join('');

  container.innerHTML = `
    <div class="pin-gate">
      <div style="font-size:44px;">🛡️</div>
      <div>
        <h1 style="margin:0;font-size:21px;font-weight:900;">家长管理后台</h1>
        <p style="margin:6px 0 0;font-size:13px;color:var(--ink-secondary);">
          请输入 4 位家长密码（默认密码：<strong>1234</strong>）
        </p>
      </div>

      <div class="pin-dots" aria-label="已输入 ${pinBuffer.length} 位">${dots}</div>

      <div class="pin-pad">
        ${['1', '2', '3', '4', '5', '6', '7', '8', '9']
          .map((n) => `<button type="button" class="num-key" data-pin="${n}">${n}</button>`)
          .join('')}
        <button type="button" class="num-key is-action" data-pin="clear">清空</button>
        <button type="button" class="num-key" data-pin="0">0</button>
        <button type="button" class="num-key is-action" data-pin="back">⌫</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-pin]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.pin;
      audio.playTap();
      if (k === 'clear') {
        pinBuffer = '';
      } else if (k === 'back') {
        pinBuffer = pinBuffer.slice(0, -1);
      } else if (pinBuffer.length < 4) {
        pinBuffer += k;
      }

      if (pinBuffer.length === 4) {
        if (pinBuffer === String(store.state.settings.parentPin)) {
          isUnlocked = true;
          pinBuffer = '';
          audio.playCorrect();
          renderDashboard(container);
          return;
        } else {
          audio.playWrong();
          pinBuffer = '';
          showToast('密码不对哦，请再试一次（默认 1234）');
        }
      }
      renderPinGate(container);
    };
  });
}

function renderDashboard(container) {
  const s = store.state;
  const pendingCount = store.getPendingRedemptionsCount();

  let bodyHtml = '';
  if (parentSubTab === 'approve') {
    bodyHtml = renderApproveTab(s);
  } else if (parentSubTab === 'settings') {
    bodyHtml = renderSettingsTab(s);
  } else {
    bodyHtml = renderDataTab(s);
  }

  container.innerHTML = `
    <div class="page-pad">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <h1 style="margin:0;font-size:19px;font-weight:900;">🛡️ 家长管理后台</h1>
          <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">
            已发零花钱：<strong>¥${s.totalPaidYuan}</strong> · 冻结待审：<strong>${s.frozenCoins} 币</strong>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-danger btn-sm" id="btn-parent-reset">🔄 重置</button>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-parent-lock">🔒 锁定</button>
        </div>
      </div>

      <div class="parent-tabs" role="tablist">
        <button type="button" class="parent-tab ${parentSubTab === 'approve' ? 'is-active' : ''}" data-ptab="approve">
          提现审批${pendingCount > 0 ? ` (${pendingCount})` : ''}
        </button>
        <button type="button" class="parent-tab ${parentSubTab === 'settings' ? 'is-active' : ''}" data-ptab="settings">
          规则设置
        </button>
        <button type="button" class="parent-tab ${parentSubTab === 'data' ? 'is-active' : ''}" data-ptab="data">
          统计存档
        </button>
      </div>

      ${bodyHtml}
    </div>
  `;

  container.querySelector('#btn-parent-reset').onclick = () => {
    audio.playTap();
    openResetModal(container);
  };

  container.querySelector('#btn-parent-lock').onclick = () => {
    audio.playTap();
    lockParentPanel();
    renderPinGate(container);
  };

  container.querySelectorAll('[data-ptab]').forEach((btn) => {
    btn.onclick = () => {
      audio.playTap();
      parentSubTab = btn.dataset.ptab;
      renderDashboard(container);
    };
  });

  bindDashboardActions(container);
}

function renderApproveTab(s) {
  const pendings = s.redemptions.filter((r) => r.status === 'pending');
  const history = s.redemptions.filter((r) => r.status !== 'pending');

  const pendingHtml =
    pendings.length === 0
      ? `<div class="card empty-state" style="padding:20px;">
           <div style="font-size:32px;margin-bottom:4px;">✅</div>
           <div style="font-weight:800;">暂无待审批的提现申请</div>
         </div>`
      : pendings
          .map(
            (r) => `
          <div class="card" style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-size:16px;font-weight:900;">${esc(r.icon)} ${esc(r.title)}</div>
              <span class="status-tag is-pending">冻结 ${r.coins} 币</span>
            </div>
            <div style="font-size:13px;color:var(--ink-secondary);">
              申请金额：<strong>¥${r.yuan}</strong> · 申请时间：${formatTime(r.createdAt)}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button type="button" class="btn btn-danger btn-sm" data-reject="${r.id}">↩️ 退回金币</button>
              <button type="button" class="btn btn-ok btn-sm" data-approve="${r.id}">✅ 确认发放 ¥${r.yuan}</button>
            </div>
          </div>`
          )
          .join('');

  const historyHtml =
    history.length === 0
      ? `<p style="font-size:13px;color:var(--ink-muted);text-align:center;margin:4px 0;">暂无历史审批记录</p>`
      : history
          .slice(0, 15)
          .map(
            (r) => `
          <div class="record-item">
            <div>
              <div style="font-size:13px;font-weight:800;">${esc(r.icon)} ${esc(r.title)} · ¥${r.yuan}</div>
              <div style="font-size:11px;color:var(--ink-muted);">${r.coins} 币 · ${formatTime(r.createdAt)}</div>
            </div>
            <span class="status-tag is-${r.status}">${r.status === 'approved' ? '已发放' : '已退回'}</span>
          </div>`
          )
          .join('');

  return `
    ${pendingHtml}
    <div class="card" style="display:flex;flex-direction:column;gap:8px;">
      <div style="font-size:14px;font-weight:900;">历史发放记录</div>
      ${historyHtml}
    </div>
  `;
}

function renderSettingsTab(s) {
  const cfg = s.settings;
  const maxOpts = [10, 20, 50, 100];

  return `
    <div class="card" style="display:flex;flex-direction:column;gap:14px;">
      <div class="form-group">
        <span class="form-label">🔢 数学出题最大数字范围</span>
        <div class="seg-group">
          ${maxOpts
            .map(
              (n) =>
                `<button type="button" class="seg-btn ${cfg.mathMaxNumber === n ? 'is-active' : ''}" data-math-max="${n}">${n}以内</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="cfg-rate">💱 金币汇率（多少金币 = 1 元人民币）</label>
        <input id="cfg-rate" class="form-input" type="number" min="10" max="1000" step="10" value="${cfg.coinsPerYuan}" />
      </div>

      <div class="form-group">
        <label class="form-label" for="cfg-cap">☀️ 每日赚币上限（填 0 表示每日无上限）</label>
        <input id="cfg-cap" class="form-input" type="number" min="0" max="2000" step="10" value="${cfg.dailyCoinCap}" />
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label" for="cfg-base">🪙 答对一题加币</label>
          <input id="cfg-base" class="form-input" type="number" min="1" max="100" value="${cfg.baseCoinReward}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="cfg-penalty">➖ 答错一题扣币</label>
          <input id="cfg-penalty" class="form-input" type="number" min="0" max="100" value="${cfg.wrongCoinPenalty ?? 5}" />
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="cfg-combo">🔥 连对 5 题额外奖励（填 0 表示关闭）</label>
        <input id="cfg-combo" class="form-input" type="number" min="0" max="200" value="${cfg.comboBonus}" />
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="seg-btn ${cfg.autoRead ? 'is-active' : ''}" id="cfg-toggle-read">
          ${cfg.autoRead ? '🔊 自动读题：开' : '🔇 自动读题：关'}
        </button>
        <button type="button" class="seg-btn ${cfg.soundEnabled ? 'is-active' : ''}" id="cfg-toggle-sfx">
          ${cfg.soundEnabled ? '🎵 本地音效：开' : '🔕 本地音效：关'}
        </button>
      </div>

      <button type="button" class="btn btn-gold btn-block" id="btn-save-cfg">💾 保存规则设置</button>
    </div>

    <div class="card" style="display:flex;flex-direction:column;gap:10px;">
      <div style="font-size:14px;font-weight:900;">🔑 修改家长密码</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <input id="pin-new-1" class="form-input" type="password" inputmode="numeric" maxlength="4" placeholder="新 4 位数字" />
        <input id="pin-new-2" class="form-input" type="password" inputmode="numeric" maxlength="4" placeholder="再输入一次" />
      </div>
      <button type="button" class="btn btn-ghost btn-sm" id="btn-save-pin">更新家长密码</button>
    </div>
  `;
}

function renderDataTab(s) {
  const st = s.stats;
  const acc = st.totalAnswered > 0 ? Math.round((st.totalCorrect / st.totalAnswered) * 100) : 0;
  const mathAcc = st.mathAnswered > 0 ? Math.round((st.mathCorrect / st.mathAnswered) * 100) : 0;
  const cnAcc = st.cnAnswered > 0 ? Math.round((st.cnCorrect / st.cnAnswered) * 100) : 0;

  return `
    <div class="card" style="display:flex;flex-direction:column;gap:10px;">
      <div style="font-size:14px;font-weight:900;">📊 学习成长统计</div>
      <div class="stat-grid">
        <div class="stat-box">
          <div class="stat-val">${st.totalAnswered}</div>
          <div class="stat-lbl">累计答题数（正确率 ${acc}%）</div>
        </div>
        <div class="stat-box">
          <div class="stat-val">${s.bestStreak}</div>
          <div class="stat-lbl">最高连对纪录</div>
        </div>
        <div class="stat-box">
          <div class="stat-val" style="color:var(--math-600);">${mathAcc}%</div>
          <div class="stat-lbl">数学正确率（${st.mathAnswered}题）</div>
        </div>
        <div class="stat-box">
          <div class="stat-val" style="color:var(--cn-600);">${cnAcc}%</div>
          <div class="stat-lbl">语文正确率（${st.cnAnswered}题）</div>
        </div>
      </div>
    </div>

    <div class="card" style="display:flex;flex-direction:column;gap:10px;">
      <div style="font-size:14px;font-weight:900;">📦 导出 / 导入存档数据</div>
      <p style="margin:0;font-size:12px;color:var(--ink-secondary);line-height:1.5;">
        换手机或清理浏览器前，可以导出 JSON 存档备份，随时一键恢复金币、心愿与记录。
      </p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn btn-math btn-sm" id="btn-export-file">⬇️ 下载 JSON</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-copy-json">📋 复制存档</button>
      </div>

      <label class="btn btn-ghost btn-sm" style="cursor:pointer;">
        📂 从本地 JSON 文件导入
        <input type="file" id="input-import-file" accept=".json,application/json" hidden />
      </label>

      <textarea id="textarea-import" class="form-textarea" placeholder="或在此粘贴备份的 JSON 存档文本..."></textarea>
      <button type="button" class="btn btn-ok btn-sm" id="btn-import-text">📥 粘贴文本恢复存档</button>
    </div>

    <div class="card" style="display:flex;flex-direction:column;gap:10px;">
      <div>
        <div style="font-size:14px;font-weight:900;color:var(--err-600);">🔄 数据重置</div>
        <div style="font-size:12px;color:var(--ink-secondary);margin-top:2px;">测试完毕后，可一键清空答题与金币记录，或完全恢复初始状态。</div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" class="btn btn-gold btn-sm" id="btn-reset-progress">🧹 清空答题记录</button>
        <button type="button" class="btn btn-danger btn-sm" id="btn-reset-all">⚠️ 恢复出厂设置</button>
      </div>
    </div>
  `;
}

function bindDashboardActions(container) {
  // 提现审批
  container.querySelectorAll('[data-approve]').forEach((btn) => {
    btn.onclick = () => {
      if (store.resolveRedemption(btn.dataset.approve, true)) {
        audio.playCoin();
        showToast('✅ 已确认发放零花钱，冻结金币已核销！');
        renderDashboard(container);
      }
    };
  });
  container.querySelectorAll('[data-reject]').forEach((btn) => {
    btn.onclick = () => {
      if (store.resolveRedemption(btn.dataset.reject, false)) {
        audio.playTap();
        showToast('↩️ 已驳回申请，冻结金币已退回孩子余额');
        renderDashboard(container);
      }
    };
  });

  // 数学最大数字
  container.querySelectorAll('[data-math-max]').forEach((btn) => {
    btn.onclick = () => {
      const val = Number(btn.dataset.mathMax);
      store.updateSettings({ mathMaxNumber: val });
      audio.playTap();
      showToast(`已切换数学出题范围：${val} 以内`);
      renderDashboard(container);
    };
  });

  // 音频开关
  container.querySelector('#cfg-toggle-read')?.addEventListener('click', () => {
    store.updateSettings({ autoRead: !store.state.settings.autoRead });
    renderDashboard(container);
  });
  container.querySelector('#cfg-toggle-sfx')?.addEventListener('click', () => {
    store.updateSettings({ soundEnabled: !store.state.settings.soundEnabled });
    renderDashboard(container);
  });

  // 保存规则
  container.querySelector('#btn-save-cfg')?.addEventListener('click', () => {
    const numOr = (sel, fallback) => {
      const v = container.querySelector(sel)?.value;
      if (v === '' || v === undefined || v === null) return fallback;
      const n = Number(v);
      return Number.isFinite(n) ? n : fallback;
    };
    const coinsPerYuan = Math.max(10, Math.min(1000, numOr('#cfg-rate', 100)));
    const dailyCoinCap = Math.max(0, Math.min(2000, numOr('#cfg-cap', 0)));
    const baseCoinReward = Math.max(1, Math.min(100, numOr('#cfg-base', 5)));
    const wrongCoinPenalty = Math.max(0, Math.min(100, numOr('#cfg-penalty', 5)));
    const comboBonus = Math.max(0, Math.min(200, numOr('#cfg-combo', 0)));
    store.updateSettings({ coinsPerYuan, dailyCoinCap, baseCoinReward, wrongCoinPenalty, comboBonus });
    audio.playCorrect();
    showToast('💾 家长规则已保存生效！');
    renderDashboard(container);
  });

  // 修改密码
  container.querySelector('#btn-save-pin')?.addEventListener('click', () => {
    const p1 = container.querySelector('#pin-new-1').value.trim();
    const p2 = container.querySelector('#pin-new-2').value.trim();
    if (!/^\d{4}$/.test(p1)) {
      showToast('密码必须是 4 位纯数字哦！');
      return;
    }
    if (p1 !== p2) {
      showToast('两次输入的密码不一致！');
      return;
    }
    store.updateSettings({ parentPin: p1 });
    audio.playCorrect();
    showToast('🔑 家长密码修改成功！');
    renderDashboard(container);
  });

  // 导出文件
  container.querySelector('#btn-export-file')?.addEventListener('click', () => {
    const json = store.exportJSON();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiaoxiaojinku-backup-${store.state.dailyDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('⬇️ 存档 JSON 文件已开始下载');
  });

  // 复制存档
  container.querySelector('#btn-copy-json')?.addEventListener('click', async () => {
    const json = store.exportJSON();
    const ta = container.querySelector('#textarea-import');
    if (ta) ta.value = json;
    try {
      await navigator.clipboard.writeText(json);
      showToast('📋 存档已复制到剪贴板！');
    } catch {
      showToast('已填入下方文本框，可手动全选复制');
    }
  });

  // 文件导入
  container.querySelector('#input-import-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = store.importJSON(String(reader.result || ''));
      if (res.ok) {
        audio.playCoin();
        showToast('🎉 存档导入成功！');
        renderDashboard(container);
      } else {
        showToast(res.error);
      }
    };
    reader.readAsText(file);
  });

  // 文本导入
  container.querySelector('#btn-import-text')?.addEventListener('click', () => {
    const txt = container.querySelector('#textarea-import')?.value.trim();
    if (!txt) {
      showToast('请先粘贴 JSON 存档文本！');
      return;
    }
    const res = store.importJSON(txt);
    if (res.ok) {
      audio.playCoin();
      showToast('🎉 存档已成功恢复！');
      renderDashboard(container);
    } else {
      showToast(res.error);
    }
  });

  // 清空答题记录 / 恢复出厂设置
  container.querySelector('#btn-reset-progress')?.addEventListener('click', () => {
    audio.playTap();
    openResetModal(container, 'progress');
  });

  container.querySelector('#btn-reset-all')?.addEventListener('click', () => {
    audio.playTap();
    openResetModal(container, 'all');
  });
}

function openResetModal(container, focusMode = 'both') {
  const showProgressFirst = focusMode !== 'all';
  openModal(
    `
    <h2 style="margin:0;font-size:18px;font-weight:900;">🔄 选择重置方式</h2>
    <p style="margin:0;font-size:13px;color:var(--ink-secondary);line-height:1.5;">
      如果你刚刚是在试玩测试，推荐使用<strong>「清空答题与金币记录」</strong>，会归零金币、今日进度、错题本和统计，同时保留你的心愿单和规则设置。
    </p>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
      ${
        showProgressFirst
          ? `<button type="button" class="btn btn-gold btn-block" id="m-reset-progress">🧹 清空答题与金币记录（保留心愿和设置）</button>`
          : ''
      }
      <button type="button" class="btn btn-danger btn-block" id="m-reset-all">⚠️ 恢复出厂设置（全部清零，密码重置为 1234）</button>
      ${
        !showProgressFirst
          ? `<button type="button" class="btn btn-gold btn-block" id="m-reset-progress">🧹 仅清空答题与金币记录（保留心愿和设置）</button>`
          : ''
      }
      <button type="button" class="btn btn-ghost btn-block" id="m-cancel">取消</button>
    </div>
    `,
    (card, close) => {
      card.querySelector('#m-cancel').onclick = close;
      card.querySelector('#m-reset-progress').onclick = () => {
        store.resetProgressOnly();
        audio.playCoin();
        close();
        showToast('🧹 已清空所有答题、金币、错题与提现记录！');
        renderDashboard(container);
      };
      card.querySelector('#m-reset-all').onclick = () => {
        store.resetAll();
        audio.playTap();
        close();
        showToast('🔄 已完全恢复出厂初始状态！');
        renderDashboard(container);
      };
    }
  );
}
