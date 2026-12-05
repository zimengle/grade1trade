/**
 * 心愿单与零花钱兑换 WishlistView
 * - 展示可用金币、冻结审核中金币、累计已领零花钱
 * - 支持添加心愿（图标、名称、目标元数）、查看心愿进度条、一键申请兑换（冻结金币待家长审批）
 * - 支持自由零花钱快速提现申请 & 查看兑换记录状态
 */

import { store } from '../state.js';
import { audio } from '../audio.js';
import { esc, openModal, showToast, burstFx, formatTime } from '../ui.js';

const WISH_EMOJIS = ['🍦', '📚', '🧱', '🎨', '🧸', '🚲', '🦕', '🍓', '⚽', '🎡', '✏️', '🎁'];

export function renderWishlistView(container) {
  const s = store.state;
  const rate = Math.max(1, Number(s.settings.coinsPerYuan) || 100);

  const wishesHtml =
    s.wishes.length === 0
      ? `
      <div class="card empty-state">
        <div class="empty-state-icon">🌟</div>
        <div style="font-weight:800;">还没有添加心愿哦</div>
        <div style="font-size:13px;margin-top:4px;">点上方【+ 添加心愿】，写下你想用金币换的小礼物吧！</div>
      </div>`
      : s.wishes
          .map((w) => {
            const needCoins = Math.round(w.targetYuan * rate);
            const pct = Math.min(100, Math.round((s.coins / Math.max(1, needCoins)) * 100));
            const canRedeem = s.coins >= needCoins;
            const remainCoins = Math.max(0, needCoins - s.coins);
            return `
            <article class="wish-card">
              <div class="wish-card-top">
                <div class="wish-emoji">${esc(w.icon)}</div>
                <div class="wish-info">
                  <h3 class="wish-name">${esc(w.name)}</h3>
                  <div class="wish-target">
                    目标 ¥${w.targetYuan}（需要 ${needCoins} 金币） · ${
                      canRedeem ? '<strong style="color:var(--ok-600)">已攒够！</strong>' : `还差 ${remainCoins} 币`
                    }
                  </div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" data-del-wish="${w.id}" aria-label="删除心愿">🗑️</button>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${canRedeem ? 'is-full' : ''}" style="width:${pct}%"></div>
              </div>
              <div class="wish-actions">
                <button type="button" class="btn ${canRedeem ? 'btn-ok' : 'btn-ghost'} btn-sm btn-block" data-redeem-wish="${w.id}" ${canRedeem ? '' : 'disabled'}>
                  ${canRedeem ? `🎁 申请兑换（冻结 ${needCoins} 币）` : `继续攒币中 (${pct}%)`}
                </button>
              </div>
            </article>`;
          })
          .join('');

  const recordsHtml =
    s.redemptions.length === 0
      ? `<p style="font-size:13px;color:var(--ink-muted);margin:4px 0;text-align:center;">暂无兑换记录，攒够金币就可以申请啦～</p>`
      : s.redemptions
          .slice(0, 12)
          .map((r) => {
            const statusText = r.status === 'pending' ? '冻结审核中' : r.status === 'approved' ? '家长已发放' : '已退回金币';
            return `
            <div class="record-item">
              <div>
                <div style="font-size:14px;font-weight:800;">${esc(r.icon)} ${esc(r.title)} · ¥${r.yuan}</div>
                <div style="font-size:11px;color:var(--ink-muted);margin-top:2px;">${r.coins} 金币 · ${formatTime(r.createdAt)}</div>
              </div>
              <span class="status-tag is-${r.status}">${statusText}</span>
            </div>`;
          })
          .join('');

  container.innerHTML = `
    <div class="page-pad">
      <section class="balance-banner">
        <div>
          <div style="font-size:12px;font-weight:800;color:#854d0e;">我的小小金库（${rate} 币 = 1 元）</div>
          <div style="font-family:var(--font-display);font-size:28px;font-weight:700;color:#78350f;line-height:1.2;margin-top:2px;">
            🪙 ${s.coins} <span style="font-size:14px;font-weight:700;">≈ ¥${store.formatYuan(s.coins)}</span>
          </div>
          <div style="font-size:12px;font-weight:700;color:#92400e;margin-top:4px;">
            🔒 审核冻结：${s.frozenCoins} 币 &nbsp;|&nbsp; 💵 已领：¥${s.totalPaidYuan}
          </div>
        </div>
        <button type="button" class="btn btn-gold btn-sm" id="btn-quick-cash">💵 提现</button>
      </section>

      <div class="section-heading">
        <h2>🎁 我的心愿单</h2>
        <button type="button" class="btn btn-math btn-sm" id="btn-add-wish">+ 添加心愿</button>
      </div>

      ${wishesHtml}

      <div class="card" style="display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:14px;font-weight:900;">📜 零花钱兑换记录</div>
        ${recordsHtml}
      </div>
    </div>
  `;

  // 添加心愿弹窗
  container.querySelector('#btn-add-wish').onclick = () => {
    audio.playTap();
    let pickedIcon = WISH_EMOJIS[0];
    openModal(
      `
      <h2 style="margin:0;font-size:18px;font-weight:900;">✨ 许一个新心愿</h2>
      <div class="form-group">
        <span class="form-label">选一个喜欢的图标</span>
        <div class="emoji-picker">
          ${WISH_EMOJIS.map((em, i) => `<button type="button" class="emoji-opt ${i === 0 ? 'is-active' : ''}" data-em="${em}">${em}</button>`).join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="wish-name-input">心愿名称</label>
        <input id="wish-name-input" class="form-input" type="text" maxlength="16" placeholder="比如：贴纸画册、草莓冰淇淋" />
      </div>
      <div class="form-group">
        <label class="form-label" for="wish-yuan-input">目标零花钱（元）</label>
        <input id="wish-yuan-input" class="form-input" type="number" min="1" max="500" value="5" />
      </div>
      <div style="display:flex;gap:8px;margin-top:4px;">
        <button type="button" class="btn btn-ghost" style="flex:1" id="m-cancel">取消</button>
        <button type="button" class="btn btn-gold" style="flex:2" id="m-save">保存心愿</button>
      </div>
      `,
      (card, close) => {
        card.querySelectorAll('.emoji-opt').forEach((btn) => {
          btn.onclick = () => {
            pickedIcon = btn.dataset.em;
            card.querySelectorAll('.emoji-opt').forEach((b) => b.classList.remove('is-active'));
            btn.classList.add('is-active');
          };
        });
        card.querySelector('#m-cancel').onclick = close;
        card.querySelector('#m-save').onclick = () => {
          const name = card.querySelector('#wish-name-input').value.trim();
          const yuan = Number(card.querySelector('#wish-yuan-input').value);
          if (!name) {
            showToast('请先写上心愿名字哦！');
            return;
          }
          store.addWish({ icon: pickedIcon, name, targetYuan: yuan });
          audio.playCoin();
          showToast(`心愿「${name}」已加入！`);
          close();
          renderWishlistView(container);
        };
      }
    );
  };

  // 自由零花钱快速提现弹窗
  container.querySelector('#btn-quick-cash').onclick = () => {
    audio.playTap();
    const maxYuan = Math.floor(s.coins / rate);
    openModal(
      `
      <h2 style="margin:0;font-size:18px;font-weight:900;">💵 申请零花钱提现</h2>
      <p style="margin:0;font-size:13px;color:var(--ink-secondary);line-height:1.5;">
        当前汇率 <strong>${rate} 金币 = 1 元</strong>，你最多可以申请 <strong>¥${maxYuan}</strong>。提交后金币会先进入“冻结审核中”，请爸爸妈妈在家长后台确认发放！
      </p>
      <div class="form-group">
        <label class="form-label" for="cash-yuan-input">申请提现金额（元）</label>
        <input id="cash-yuan-input" class="form-input" type="number" min="1" max="${Math.max(1, maxYuan)}" value="${Math.max(1, Math.min(1, maxYuan))}" />
      </div>
      <div style="display:flex;gap:8px;">
        <button type="button" class="btn btn-ghost" style="flex:1" id="m-cancel">取消</button>
        <button type="button" class="btn btn-ok" style="flex:2" id="m-submit" ${maxYuan < 1 ? 'disabled' : ''}>
          ${maxYuan < 1 ? `至少需要 ${rate} 金币` : '提交给家长审批'}
        </button>
      </div>
      `,
      (card, close) => {
        card.querySelector('#m-cancel').onclick = close;
        card.querySelector('#m-submit').onclick = () => {
          const yuan = Math.floor(Number(card.querySelector('#cash-yuan-input').value));
          const res = store.requestRedemption({ title: '零花钱提现', icon: '💵', yuan });
          if (!res.ok) {
            showToast(res.reason);
            return;
          }
          audio.playCoin();
          burstFx(false);
          showToast(`已申请提现 ¥${yuan}，冻结 ${res.needCoins} 币待家长确认！`);
          close();
          renderWishlistView(container);
        };
      }
    );
  };

  // 心愿兑换
  container.querySelectorAll('[data-redeem-wish]').forEach((btn) => {
    btn.onclick = () => {
      const wish = store.state.wishes.find((w) => w.id === btn.dataset.redeemWish);
      if (!wish) return;
      const res = store.requestRedemption({
        wishId: wish.id,
        title: wish.name,
        icon: wish.icon,
        yuan: wish.targetYuan,
      });
      if (!res.ok) {
        showToast(res.reason);
        return;
      }
      audio.playCombo();
      burstFx(true);
      showToast(`🎉 已申请兑换「${wish.name}」！冻结 ${res.needCoins} 币，等家长确认哦`);
      renderWishlistView(container);
    };
  });

  // 删除心愿
  container.querySelectorAll('[data-del-wish]').forEach((btn) => {
    btn.onclick = () => {
      audio.playTap();
      store.removeWish(btn.dataset.delWish);
      showToast('已移除该心愿');
      renderWishlistView(container);
    };
  });
}
