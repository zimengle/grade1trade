/**
 * 小小金库学习乐园 — 单题一屏互动闯关区（覆盖全部 8 种交互模式）
 * 1. 定制大数字键盘 (numpad)
 * 2. 大卡片点选 (choice)
 * 3. 符号大小比较器 (compare: > = <)
 * 4. 图文看图数数与列式计算 (visual_count)
 * 5. 点选配对 / 拼字组合 (match)
 * 6. 填空补全 (fill_blank: numpad 或 chips)
 * 7. 顺序排列 (order: Tap-to-Order)
 * 8. 判断对错 (true_false)
 */

import { store } from '../state.js';
import { audio } from '../audio.js';
import { esc, shuffle, burstFx, showToast } from '../ui.js';
import { getMathQuestion } from '../data/mathBank.js';
import { getChineseQuestion } from '../data/chineseBank.js';

export class QuestionArena {
  /**
   * @param {HTMLElement} container
   * @param {{ mode: 'mixed'|'math'|'chinese'|'mistakes', topic?: string, onExit: Function, onGoMistakes: Function }} config
   */
  constructor(container, config) {
    this.container = container;
    this.mode = config.mode;
    this.topic = config.topic || 'all';
    this.onExit = config.onExit;
    this.onGoMistakes = config.onGoMistakes;

    this.recentIds = [];
    this.currentQ = null;
    this.answered = false;
    this.feedback = null;

    // 各交互模式局部状态
    this.numInput = '';
    this.choiceOptions = [];
    this.selectedChoice = null;

    this.matchLeft = [];
    this.matchRight = [];
    this.matchSelectedLeft = null;
    this.matchSelectedRight = null;
    this.matchedPairs = new Map(); // leftText -> colorIndex
    this.matchMistakeMade = false;

    this.orderPool = [];   // [{ id, text, used }]
    this.orderChosen = []; // [{ id, text }]

    this.keyHandler = this.handlePhysicalKey.bind(this);
    window.addEventListener('keydown', this.keyHandler);

    audio.onSpeakingChange = (speaking) => {
      const btn = this.container.querySelector('#btn-quiz-speak');
      if (btn) btn.classList.toggle('is-speaking', speaking);
    };

    this.nextQuestion();
  }

  destroy() {
    window.removeEventListener('keydown', this.keyHandler);
    audio.onSpeakingChange = null;
    audio.stopSpeech();
  }

  pickQuestion() {
    const s = store.state;
    if (this.mode === 'mistakes') {
      if (s.mistakes.length === 0) return null;
      const q = JSON.parse(JSON.stringify(s.mistakes[0]));
      return q;
    }

    const maxNum = s.settings.mathMaxNumber || 20;
    let q;
    if (this.mode === 'math') {
      q = getMathQuestion(this.topic, maxNum);
    } else if (this.mode === 'chinese') {
      q = getChineseQuestion(this.topic, this.recentIds);
    } else {
      // 混合大冒险：数学与语文交替均衡出题
      const goMath = Math.random() < 0.52;
      q = goMath ? getMathQuestion('all', maxNum) : getChineseQuestion('all', this.recentIds);
    }

    this.recentIds.push(q.id);
    if (this.recentIds.length > 12) this.recentIds.shift();
    return q;
  }

  nextQuestion() {
    audio.stopSpeech();

    // 非错题模式下，如果体力为 0，给出温柔引导去错题本恢复体力
    if (this.mode !== 'mistakes' && store.state.energy <= 0) {
      this.currentQ = null;
      this.renderNoEnergy();
      return;
    }

    const q = this.pickQuestion();
    if (!q) {
      this.currentQ = null;
      this.renderMistakesAllClear();
      return;
    }

    this.currentQ = q;
    this.answered = false;
    this.feedback = null;

    // 初始化交互状态
    this.numInput = '';
    this.selectedChoice = null;
    this.choiceOptions = q.options ? shuffle(q.options) : [];

    // 配对模式：左右分别打乱
    this.matchSelectedLeft = null;
    this.matchSelectedRight = null;
    this.matchedPairs = new Map();
    this.matchMistakeMade = false;
    if (q.type === 'match' && Array.isArray(q.pairs)) {
      this.matchLeft = shuffle(q.pairs.map((p) => p.left));
      this.matchRight = shuffle(q.pairs.map((p) => p.right));
    }

    // 顺序排列模式：保证初始顺序被打乱
    this.orderChosen = [];
    if (q.type === 'order' && Array.isArray(q.orderItems)) {
      let shuffled = shuffle(q.orderItems.map((text, idx) => ({ id: idx, text, used: false })));
      if (shuffled.length > 1 && shuffled.every((item, i) => item.text === q.orderItems[i])) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      this.orderPool = shuffled;
    }

    this.render();
    // 自动中文语音播报题目
    audio.speak(q.speechText || q.prompt);
  }

  submitResult(isCorrect) {
    if (this.answered) return;
    this.answered = true;

    const res = store.recordAnswer({
      question: this.currentQ,
      isCorrect,
      isMistakeMode: this.mode === 'mistakes',
    });

    this.feedback = {
      isCorrect,
      ...res,
    };

    if (isCorrect) {
      if (res.comboTriggered) {
        audio.playCombo();
        burstFx(true);
      } else {
        audio.playCorrect();
        burstFx(false);
      }
      if (res.hitDailyCap && res.earnedCoins === 0) {
        showToast('今日金币已达上限啦！护眼提示：可以休息一下哦 👀');
      } else if (res.hitDailyCap && res.earnedCoins > 0) {
        showToast('太棒了！今日赚币目标已全部达成 🎉');
      }
    } else {
      audio.playWrong();
    }

    this.render();
  }

  // ==================== 各交互事件处理 ====================
  handleNumpadKey(val) {
    if (this.answered) return;
    audio.playTap();
    if (val === 'clear') {
      this.numInput = '';
    } else if (val === 'back') {
      this.numInput = this.numInput.slice(0, -1);
    } else if (val === 'ok') {
      if (this.numInput === '') {
        showToast('请先输入数字再点确认哦！');
        return;
      }
      const isCorrect = Number(this.numInput) === Number(this.currentQ.answer);
      this.submitResult(isCorrect);
      return;
    } else if (this.numInput.length < 3) {
      this.numInput = this.numInput === '0' ? val : this.numInput + val;
    }
    this.render();
  }

  handleChoiceTap(opt) {
    if (this.answered) return;
    audio.playTap();
    this.selectedChoice = opt;
    const isCorrect = String(opt) === String(this.currentQ.answer);
    this.submitResult(isCorrect);
  }

  handleCompareTap(sym) {
    if (this.answered) return;
    audio.playTap();
    this.selectedChoice = sym;
    const isCorrect = sym === this.currentQ.answer;
    this.submitResult(isCorrect);
  }

  handleTrueFalseTap(val) {
    if (this.answered) return;
    audio.playTap();
    this.selectedChoice = val;
    const isCorrect = val === Boolean(this.currentQ.answer);
    this.submitResult(isCorrect);
  }

  handleMatchTap(side, value) {
    if (this.answered) return;
    // 已配对的忽略
    if (side === 'left' && this.matchedPairs.has(value)) return;
    if (side === 'right') {
      const pair = this.currentQ.pairs.find((p) => p.right === value);
      if (pair && this.matchedPairs.has(pair.left)) return;
    }

    audio.playTap();
    if (side === 'left') {
      this.matchSelectedLeft = this.matchSelectedLeft === value ? null : value;
    } else {
      this.matchSelectedRight = this.matchSelectedRight === value ? null : value;
    }

    if (this.matchSelectedLeft !== null && this.matchSelectedRight !== null) {
      const leftVal = this.matchSelectedLeft;
      const rightVal = this.matchSelectedRight;
      const expected = this.currentQ.pairs.find((p) => p.left === leftVal);
      if (expected && expected.right === rightVal) {
        this.matchedPairs.set(leftVal, this.matchedPairs.size % 4);
        this.matchSelectedLeft = null;
        this.matchSelectedRight = null;
        audio.playMatch();
        if (this.matchedPairs.size === this.currentQ.pairs.length) {
          this.submitResult(true);
          return;
        }
      } else {
        // 配错轻微提示并清空选中
        this.matchMistakeMade = true;
        audio.playWrong();
        const wrongL = leftVal;
        const wrongR = rightVal;
        this.matchSelectedLeft = null;
        this.matchSelectedRight = null;
        this.render();
        // 触发温和晃动视觉反馈
        this.container.querySelectorAll('.match-tile').forEach((el) => {
          if (
            (el.dataset.side === 'left' && el.dataset.val === wrongL) ||
            (el.dataset.side === 'right' && el.dataset.val === wrongR)
          ) {
            el.classList.add('is-shake');
            setTimeout(() => el.classList.remove('is-shake'), 380);
          }
        });
        showToast('这对不是好朋友哦，再想一想！', 1400);
        return;
      }
    }

    this.render();
  }

  handleOrderPick(itemId) {
    if (this.answered) return;
    const item = this.orderPool.find((x) => x.id === itemId);
    if (!item || item.used) return;
    audio.playTap();
    item.used = true;
    this.orderChosen.push({ id: item.id, text: item.text });
    this.render();
  }

  handleOrderUndo(chosenIndex) {
    if (this.answered) return;
    const removed = this.orderChosen.splice(chosenIndex, 1)[0];
    if (removed) {
      audio.playTap();
      const poolItem = this.orderPool.find((x) => x.id === removed.id);
      if (poolItem) poolItem.used = false;
      this.render();
    }
  }

  handleOrderReset() {
    if (this.answered) return;
    audio.playTap();
    this.orderChosen = [];
    this.orderPool.forEach((x) => {
      x.used = false;
    });
    this.render();
  }

  handleOrderSubmit() {
    if (this.answered) return;
    if (this.orderChosen.length < this.currentQ.orderItems.length) {
      showToast('还没排完所有卡片哦！');
      return;
    }
    const userOrder = this.orderChosen.map((x) => x.text).join('|');
    const targetOrder = this.currentQ.orderItems.join('|');
    this.submitResult(userOrder === targetOrder);
  }

  handlePhysicalKey(e) {
    if (!this.currentQ) return;
    if (this.answered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      this.nextQuestion();
      return;
    }
    const usesNumpad =
      this.currentQ.type === 'numpad' ||
      this.currentQ.type === 'visual_count' ||
      (this.currentQ.type === 'fill_blank' && this.currentQ.blankMode === 'numpad');
    if (usesNumpad && !this.answered) {
      if (/^[0-9]$/.test(e.key)) this.handleNumpadKey(e.key);
      else if (e.key === 'Backspace') this.handleNumpadKey('back');
      else if (e.key === 'Enter') this.handleNumpadKey('ok');
      else if (e.key === 'Escape') this.handleNumpadKey('clear');
    }
  }

  // ==================== 渲染各模块 ====================
  renderNoEnergy() {
    const mistakesCount = store.state.mistakes.length;
    this.container.innerHTML = `
      <div class="quiz-screen">
        <div class="quiz-topbar">
          <button type="button" class="quiz-back-btn" id="btn-quiz-exit" aria-label="返回首页">←</button>
          <div class="quiz-status-pills"><span class="pill pill-hearts">❤️ 体力 0/${store.state.maxEnergy}</span></div>
          <div style="width:38px"></div>
        </div>
        <div class="question-stage">
          <div class="question-card" style="padding: 24px 18px;">
            <div style="font-size: 52px;">💤</div>
            <h2 class="q-prompt">小小能量用完啦！</h2>
            <p class="q-sub" style="line-height:1.6;">
              ${
                mistakesCount > 0
                  ? `错题本里还有 <strong>${mistakesCount}</strong> 道错题，去消灭 1 道错题就能立刻恢复 <strong>+1 ❤️ 体力</strong> 哦！`
                  : '休息一下眼睛，喝口水吧～ 也可以立刻补满体力继续闯关！'
              }
            </p>
            <div style="display:flex;flex-direction:column;gap:10px;width:100%;margin-top:8px;">
              ${
                mistakesCount > 0
                  ? `<button type="button" class="btn btn-ok btn-block" id="btn-go-cure">🩹 去错题本消灭错题恢复体力</button>`
                  : `<button type="button" class="btn btn-gold btn-block" id="btn-free-refill">✨ 休息好了，免费补满体力</button>`
              }
              <button type="button" class="btn btn-ghost btn-block" id="btn-back-home">🏠 返回主页</button>
            </div>
          </div>
        </div>
      </div>
    `;
    this.container.querySelector('#btn-quiz-exit').onclick = () => this.onExit();
    this.container.querySelector('#btn-back-home').onclick = () => this.onExit();
    const goCure = this.container.querySelector('#btn-go-cure');
    if (goCure) goCure.onclick = () => this.onGoMistakes();
    const refill = this.container.querySelector('#btn-free-refill');
    if (refill) {
      refill.onclick = () => {
        store.refillEnergyFree();
        audio.playCoin();
        this.nextQuestion();
      };
    }
  }

  renderMistakesAllClear() {
    this.container.innerHTML = `
      <div class="quiz-screen">
        <div class="quiz-topbar">
          <button type="button" class="quiz-back-btn" id="btn-quiz-exit" aria-label="返回">←</button>
          <div class="quiz-status-pills"><span class="pill pill-gold">🎉 错题全清</span></div>
          <div style="width:38px"></div>
        </div>
        <div class="question-stage">
          <div class="question-card" style="padding: 26px 18px;">
            <div style="font-size: 56px;">🏆</div>
            <h2 class="q-prompt">所有错题全部消灭啦！</h2>
            <p class="q-sub">你真是个爱思考的小学霸，体力满满去继续赚金币吧！</p>
            <button type="button" class="btn btn-gold btn-block" id="btn-back-home" style="margin-top:10px;">🏠 返回主页继续闯关</button>
          </div>
        </div>
      </div>
    `;
    this.container.querySelector('#btn-quiz-exit').onclick = () => this.onExit();
    this.container.querySelector('#btn-back-home').onclick = () => this.onExit();
  }

  renderQuestionCardBody(q) {
    let body = '';

    // 1. 题干标题
    const promptClass = q.isBigMath ? 'q-prompt is-big-math' : q.isPoem ? 'q-prompt is-poem' : 'q-prompt';
    body += `<h1 class="${promptClass}">${esc(q.prompt)}</h1>`;
    if (q.subPrompt) {
      body += `<p class="q-sub">${esc(q.subPrompt)}</p>`;
    }

    // 2. 按题型补充中间展示区域
    if (q.type === 'numpad') {
      body += `
        <div class="numpad-display ${this.numInput === '' ? 'is-empty' : ''}" id="numpad-display">
          ${this.numInput === '' ? '?' : esc(this.numInput)}
        </div>
      `;
    } else if (q.type === 'visual_count' && q.visual) {
      const groupsHtml = q.visual.groups
        .map((g, idx) => {
          const items = Array.from({ length: g.count }, () => `<span class="visual-item ${g.away ? 'is-crossed' : ''}">${g.icon}</span>`).join('');
          const opHtml = idx > 0 && q.visual.operator ? `<span class="visual-op">${esc(q.visual.operator)}</span>` : '';
          return `
            ${opHtml}
            <div class="visual-group ${g.away ? 'is-away' : ''}" aria-label="${esc(g.label || '')}">
              ${items}
            </div>
          `;
        })
        .join('');
      body += `
        <div class="visual-box">
          <div class="visual-groups">${groupsHtml}</div>
          ${q.visual.caption ? `<div class="visual-caption">${esc(q.visual.caption)}</div>` : ''}
        </div>
        <div class="numpad-display ${this.numInput === '' ? 'is-empty' : ''}" id="numpad-display">
          ${this.numInput === '' ? '?' : esc(this.numInput)}
        </div>
      `;
    } else if (q.type === 'compare') {
      const symShow = this.selectedChoice || '○';
      body += `
        <div class="compare-stage">
          <div class="compare-side">${esc(q.leftExpr)}</div>
          <div class="compare-circle">${esc(symShow)}</div>
          <div class="compare-side">${esc(q.rightExpr)}</div>
        </div>
      `;
    } else if (q.type === 'fill_blank' && Array.isArray(q.blankParts)) {
      const currentVal = q.blankMode === 'numpad' ? this.numInput : this.selectedChoice || '';
      const exprHtml = q.blankParts
        .map((part) => {
          if (part === '__') {
            return `<span class="blank-slot ${currentVal !== '' ? 'is-filled' : ''}">${currentVal !== '' ? esc(currentVal) : '？'}</span>`;
          }
          return `<span>${esc(part)}</span>`;
        })
        .join('');
      body += `<div class="blank-expression">${exprHtml}</div>`;
    } else if (q.type === 'order') {
      const slotsHtml =
        this.orderChosen.length > 0
          ? this.orderChosen
              .map(
                (item, idx) =>
                  `<button type="button" class="order-slot-pill" data-undo-idx="${idx}">${esc(item.text)}</button>`
              )
              .join('')
          : `<span class="order-placeholder">👇 点击下方卡片按顺序排在这里</span>`;
      body += `<div class="order-slots" id="order-slots">${slotsHtml}</div>`;
    }

    return body;
  }

  renderInteractionDock(q) {
    // 1 & 4 & 6(numpad): 定制大数字键盘
    if (q.type === 'numpad' || q.type === 'visual_count' || (q.type === 'fill_blank' && q.blankMode === 'numpad')) {
      return `
        <div class="numpad-grid" id="numpad-grid">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9']
            .map((n) => `<button type="button" class="num-key" data-key="${n}">${n}</button>`)
            .join('')}
          <button type="button" class="num-key is-action" data-key="clear">清空</button>
          <button type="button" class="num-key" data-key="0">0</button>
          <button type="button" class="num-key is-action" data-key="back">⌫ 退格</button>
        </div>
        <button type="button" class="num-key is-submit btn-block" data-key="ok" id="btn-numpad-ok">确认答案 ✓</button>
      `;
    }

    // 2: 大卡片点选（2x2 或单列大卡）
    if (q.type === 'choice') {
      const isLongText = this.choiceOptions.some((o) => String(o).length >= 7);
      return `
        <div class="choice-grid ${isLongText ? 'is-single-col' : ''}">
          ${this.choiceOptions
            .map((opt, idx) => {
              let cls = 'choice-card';
              if (this.answered) {
                if (String(opt) === String(q.answer)) cls += ' is-correct';
                else if (String(opt) === String(this.selectedChoice)) cls += ' is-wrong';
              }
              return `<button type="button" class="${cls}" data-choice-idx="${idx}" ${this.answered ? 'disabled' : ''}>${esc(opt)}</button>`;
            })
            .join('')}
        </div>
      `;
    }

    // 3: 符号大小比较器 (> = <)
    if (q.type === 'compare') {
      const items = [
        { sym: '>', txt: '大于' },
        { sym: '=', txt: '等于' },
        { sym: '<', txt: '小于' },
      ];
      return `
        <div class="compare-btns">
          ${items
            .map(
              (it) => `
              <button type="button" class="compare-btn" data-cmp="${it.sym}" ${this.answered ? 'disabled' : ''}>
                <span class="compare-sym">${it.sym}</span>
                <span class="compare-txt">${it.txt}</span>
              </button>`
            )
            .join('')}
        </div>
      `;
    }

    // 5: 点选配对 / 拼字组合
    if (q.type === 'match') {
      const rightMatchedColor = (rightVal) => {
        const pair = q.pairs.find((p) => p.right === rightVal);
        return pair && this.matchedPairs.has(pair.left) ? this.matchedPairs.get(pair.left) : -1;
      };
      return `
        <div class="match-board">
          <div class="match-col">
            ${this.matchLeft
              .map((val) => {
                const matchedIdx = this.matchedPairs.has(val) ? this.matchedPairs.get(val) : -1;
                const sel = this.matchSelectedLeft === val;
                const cls = `match-tile ${sel ? 'is-selected' : ''} ${matchedIdx >= 0 ? `is-matched is-matched-${matchedIdx}` : ''}`;
                return `<button type="button" class="${cls}" data-side="left" data-val="${esc(val)}">${matchedIdx >= 0 ? '✓ ' : ''}${esc(val)}</button>`;
              })
              .join('')}
          </div>
          <div class="match-col">
            ${this.matchRight
              .map((val) => {
                const matchedIdx = rightMatchedColor(val);
                const sel = this.matchSelectedRight === val;
                const cls = `match-tile ${sel ? 'is-selected' : ''} ${matchedIdx >= 0 ? `is-matched is-matched-${matchedIdx}` : ''}`;
                return `<button type="button" class="${cls}" data-side="right" data-val="${esc(val)}">${matchedIdx >= 0 ? '✓ ' : ''}${esc(val)}</button>`;
              })
              .join('')}
          </div>
        </div>
      `;
    }

    // 6(chips): 填空补全候选项芯片
    if (q.type === 'fill_blank' && q.blankMode === 'chips') {
      return `
        <div class="choice-grid ${this.choiceOptions.some((o) => o.length >= 5) ? 'is-single-col' : ''}">
          ${this.choiceOptions
            .map((opt, idx) => {
              let cls = 'choice-card';
              if (this.answered) {
                if (String(opt) === String(q.answer)) cls += ' is-correct';
                else if (String(opt) === String(this.selectedChoice)) cls += ' is-wrong';
              }
              return `<button type="button" class="${cls}" data-choice-idx="${idx}" ${this.answered ? 'disabled' : ''}>${esc(opt)}</button>`;
            })
            .join('')}
        </div>
      `;
    }

    // 7: 顺序排列
    if (q.type === 'order') {
      const allPlaced = this.orderChosen.length === q.orderItems.length;
      return `
        <div class="chip-choices">
          ${this.orderPool
            .map(
              (item) =>
                `<button type="button" class="chip-btn ${item.used ? 'is-used' : ''}" data-order-id="${item.id}">${esc(item.text)}</button>`
            )
            .join('')}
        </div>
        <div class="order-actions">
          <button type="button" class="btn btn-ghost" id="btn-order-reset">↺ 重排</button>
          <button type="button" class="btn btn-ok" id="btn-order-ok" ${allPlaced ? '' : 'disabled'}>确认顺序 ✓</button>
        </div>
      `;
    }

    // 8: 判断对错
    if (q.type === 'true_false') {
      return `
        <div class="tf-grid">
          <button type="button" class="tf-btn is-true" data-tf="true" ${this.answered ? 'disabled' : ''}>✅ 对</button>
          <button type="button" class="tf-btn is-false" data-tf="false" ${this.answered ? 'disabled' : ''}>❌ 错</button>
        </div>
      `;
    }

    return '';
  }

  renderFeedbackSheet() {
    if (!this.answered || !this.feedback) return '';
    const fb = this.feedback;
    const isOk = fb.isCorrect;

    let badge = '';
    if (isOk) {
      if (fb.energyRestored) {
        badge = `❤️ 体力+1${fb.earnedCoins > 0 ? ` · 🪙+${fb.earnedCoins}` : ''}`;
      } else if (fb.comboTriggered) {
        badge = `🔥 ${fb.streak}连击！🪙+${fb.earnedCoins}`;
      } else if (fb.earnedCoins > 0) {
        badge = `🪙 +${fb.earnedCoins} 金币`;
      } else {
        badge = `👀 今日赚币已满`;
      }
    } else {
      badge = this.mode === 'mistakes' ? '📝 留在错题本' : '🩹 已收进错题本';
    }

    const titleText = isOk
      ? fb.mistakeCured
        ? '🎉 错题消灭成功！'
        : fb.comboTriggered
          ? '🌟 连击大奖励！'
          : '✅ 答对啦！真棒！'
      : '💡 差一点点，看看解析';

    return `
      <div class="feedback-sheet ${isOk ? 'is-correct' : 'is-wrong'}" role="status">
        <div class="feedback-head">
          <div class="feedback-title">${titleText}</div>
          <span class="feedback-reward">${badge}</span>
        </div>
        <p class="feedback-explain">${esc(this.currentQ.explanation)}</p>
        <button type="button" class="btn ${isOk ? 'btn-ok' : 'btn-gold'} btn-block" id="btn-next-q">
          ${this.mode === 'mistakes' && store.state.mistakes.length === 0 ? '🏆 完成错题消灭' : '下一题 →'}
        </button>
      </div>
    `;
  }

  render() {
    const q = this.currentQ;
    if (!q) return;
    const s = store.state;
    const tagClass = this.mode === 'mistakes' ? 'is-mistake' : q.subject === 'math' ? 'is-math' : 'is-cn';
    const tagText = this.mode === 'mistakes' ? `🩹 错题消灭 · ${q.categoryLabel}` : q.categoryLabel;

    this.container.innerHTML = `
      <div class="quiz-screen">
        <header class="quiz-topbar">
          <button type="button" class="quiz-back-btn" id="btn-quiz-exit" aria-label="返回主页">←</button>
          <div class="quiz-status-pills">
            <span class="pill pill-hearts" title="当前体力">❤️ ${s.energy}/${s.maxEnergy}</span>
            <span class="pill pill-gold" title="当前可用金币">🪙 ${s.coins}</span>
            ${s.streak >= 2 ? `<span class="pill pill-combo">🔥 ${s.streak}连对</span>` : ''}
          </div>
          <button type="button" class="quiz-audio-btn" id="btn-quiz-speak" aria-label="语音朗读题目" title="点击重读题目">🔊</button>
        </header>

        <section class="question-stage">
          <article class="question-card">
            <div class="q-meta-row">
              <span class="q-tag ${tagClass}">${esc(tagText)}</span>
              <button type="button" class="q-read-chip" id="btn-card-speak">🔈 点我读题</button>
            </div>
            ${this.renderQuestionCardBody(q)}
          </article>
        </section>

        <section class="interaction-dock">
          ${this.renderInteractionDock(q)}
        </section>

        ${this.renderFeedbackSheet()}
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    const q = this.currentQ;
    this.container.querySelector('#btn-quiz-exit')?.addEventListener('click', () => {
      audio.playTap();
      this.onExit();
    });

    const speakNow = () => {
      audio.playTap();
      audio.speak(q.speechText || q.prompt, { force: true });
    };
    this.container.querySelector('#btn-quiz-speak')?.addEventListener('click', speakNow);
    this.container.querySelector('#btn-card-speak')?.addEventListener('click', speakNow);

    // 数字键盘
    this.container.querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleNumpadKey(btn.dataset.key));
    });

    // 大卡片点选 & 填空选项芯片
    this.container.querySelectorAll('[data-choice-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const opt = this.choiceOptions[Number(btn.dataset.choiceIdx)];
        this.handleChoiceTap(opt);
      });
    });

    // 大小比较器
    this.container.querySelectorAll('[data-cmp]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleCompareTap(btn.dataset.cmp));
    });

    // 点选配对
    this.container.querySelectorAll('.match-tile').forEach((btn) => {
      btn.addEventListener('click', () => this.handleMatchTap(btn.dataset.side, btn.dataset.val));
    });

    // 顺序排列
    this.container.querySelectorAll('[data-order-id]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleOrderPick(Number(btn.dataset.orderId)));
    });
    this.container.querySelectorAll('[data-undo-idx]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleOrderUndo(Number(btn.dataset.undoIdx)));
    });
    this.container.querySelector('#btn-order-reset')?.addEventListener('click', () => this.handleOrderReset());
    this.container.querySelector('#btn-order-ok')?.addEventListener('click', () => this.handleOrderSubmit());

    // 判断对错
    this.container.querySelectorAll('[data-tf]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleTrueFalseTap(btn.dataset.tf === 'true'));
    });

    // 下一题
    this.container.querySelector('#btn-next-q')?.addEventListener('click', () => {
      audio.playTap();
      this.nextQuestion();
    });
  }
}
