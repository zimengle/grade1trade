/**
 * 小小金库学习乐园 — 单题一屏互动闯关区（全面升级为输入法/手写优先，告别选择题）
 * 支持交互模式：
 *  1. 拼音手打 + 声调标调 (pinyin_input) — 键盘直打拼音 + 1/2/3/4 声调按钮
 *  2. 汉字/词语手写与输入法作答 (text_input) — 田字格大输入框（支持手机手写输入法/拼音输入法）+ 屏幕手写练字板
 *  3. 填空补全 (fill_blank: text 或 numpad) — 直接手写/输入法填空或数字填空
 *  4. 数学手写/数字作答 (numpad / visual_count) — 支持随手写演算草稿板 + 手机手写输入法/大数字键盘自由切换
 *  5. 符号大小比较器 (compare: > = <)
 *  6. 点选配对 / 拼字组合 (match)
 *  7. 顺序排列 (order: Tap-to-Order)
 *  8. 判断对错 (true_false)
 *  (同时保留 choice 兼容旧错题本快照)
 */

import { store } from '../state.js';
import { audio } from '../audio.js';
import { esc, shuffle, burstFx, showToast } from '../ui.js';
import { getMathQuestion } from '../data/mathBank.js';
import { getChineseQuestion } from '../data/chineseBank.js';
import { applyPinyinTone, checkPinyinAnswer, parsePinyin } from '../data/pinyinUtils.js';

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

    // 数值题状态（支持大数字键盘 / 系统手写输入法切换 + 演算草稿板）
    this.numInput = '';
    this.mathUseNativeInput = false;
    this.showSketchPad = false;

    // 拼音输入状态
    this.pinyinText = '';
    this.pinyinTone = 0;

    // 汉字/词语输入状态
    this.textAnswer = '';
    this.isImeComposing = false;

    // 兼容旧 choice / chips
    this.choiceOptions = [];
    this.selectedChoice = null;

    // 配对状态
    this.matchLeft = [];
    this.matchRight = [];
    this.matchSelectedLeft = null;
    this.matchSelectedRight = null;
    this.matchedPairs = new Map();

    // 排序状态
    this.orderPool = [];
    this.orderChosen = [];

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

  isTextQuestion(q) {
    return (
      q.type === 'pinyin_input' ||
      q.type === 'text_input' ||
      (q.type === 'fill_blank' && q.blankMode === 'text')
    );
  }

  isNumericQuestion(q) {
    return (
      q.type === 'numpad' ||
      q.type === 'visual_count' ||
      (q.type === 'fill_blank' && q.blankMode === 'numpad')
    );
  }

  pickQuestion() {
    const s = store.state;
    if (this.mode === 'mistakes') {
      if (s.mistakes.length === 0) return null;
      return JSON.parse(JSON.stringify(s.mistakes[0]));
    }

    const maxNum = s.settings.mathMaxNumber || 20;
    let q;
    if (this.mode === 'math') {
      q = getMathQuestion(this.topic, maxNum);
    } else if (this.mode === 'chinese') {
      q = getChineseQuestion(this.topic, this.recentIds);
    } else {
      const goMath = Math.random() < 0.5;
      q = goMath ? getMathQuestion('all', maxNum) : getChineseQuestion('all', this.recentIds);
    }

    this.recentIds.push(q.id);
    if (this.recentIds.length > 14) this.recentIds.shift();
    return q;
  }

  nextQuestion() {
    audio.stopSpeech();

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

    // 重置局部交互状态
    this.numInput = '';
    this.showSketchPad = false;
    this.pinyinText = '';
    this.pinyinTone = 0;
    this.textAnswer = '';
    this.isImeComposing = false;

    this.selectedChoice = null;
    this.choiceOptions = q.options ? shuffle(q.options) : [];

    this.matchSelectedLeft = null;
    this.matchSelectedRight = null;
    this.matchedPairs = new Map();
    if (q.type === 'match' && Array.isArray(q.pairs)) {
      this.matchLeft = shuffle(q.pairs.map((p) => p.left));
      this.matchRight = shuffle(q.pairs.map((p) => p.right));
    }

    this.orderChosen = [];
    if (q.type === 'order' && Array.isArray(q.orderItems)) {
      let shuffled = shuffle(q.orderItems.map((text, idx) => ({ id: idx, text, used: false })));
      if (shuffled.length > 1 && shuffled.every((item, i) => item.text === q.orderItems[i])) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      this.orderPool = shuffled;
    }

    this.render();
    audio.speak(q.speechText || q.prompt);
  }

  submitResult(isCorrect) {
    if (this.answered) return;
    this.answered = true;

    // 答题后收起软键盘，方便小朋友看清解析
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }

    const res = store.recordAnswer({
      question: this.currentQ,
      isCorrect,
      isMistakeMode: this.mode === 'mistakes',
    });

    this.feedback = { isCorrect, ...res };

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

  // ==================== 拼音输入校验 ====================
  handlePinyinSubmit() {
    if (this.answered) return;
    const raw = this.pinyinText.trim();
    if (!raw) {
      showToast('请先用键盘打出拼音哦！');
      this.container.querySelector('#pinyin-input')?.focus();
      return;
    }
    const res = checkPinyinAnswer(raw, this.pinyinTone, this.currentQ.answer);
    if (res.baseMatchedOnly) {
      audio.playTap();
      showToast('字母拼对啦！别忘了点选上面的声调（1/2/3/4声）哦 🎵', 2200);
      return;
    }
    this.submitResult(res.exact);
  }

  // ==================== 汉字/词语输入校验 ====================
  normalizeTextAnswer(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[\s，。、！？,.;!?'"“”‘’（）()]/g, '');
  }

  handleTextSubmit() {
    if (this.answered) return;
    const cleaned = this.normalizeTextAnswer(this.textAnswer);
    if (!cleaned) {
      showToast('请先用手写或输入法写出答案哦！');
      this.container.querySelector('#text-answer-input')?.focus();
      return;
    }
    const accepted = Array.isArray(this.currentQ.acceptAnswers) && this.currentQ.acceptAnswers.length > 0
      ? this.currentQ.acceptAnswers
      : [this.currentQ.answer];
    const isCorrect = accepted.some((ans) => this.normalizeTextAnswer(ans) === cleaned);
    this.submitResult(isCorrect);
  }

  // ==================== 数值题处理 ====================
  handleNumpadKey(val) {
    if (this.answered) return;
    audio.playTap();
    if (val === 'clear') {
      this.numInput = '';
    } else if (val === 'back') {
      this.numInput = this.numInput.slice(0, -1);
    } else if (val === 'ok') {
      this.handleNumericSubmit();
      return;
    } else if (this.numInput.length < 3) {
      this.numInput = this.numInput === '0' ? val : this.numInput + val;
    }
    this.updateNumericDisplaysInPlace();
  }

  handleNumericSubmit() {
    if (this.answered) return;
    const trimmed = String(this.numInput || '').trim();
    if (trimmed === '' || Number.isNaN(Number(trimmed))) {
      showToast('请先写出数字答案哦！');
      return;
    }
    this.submitResult(Number(trimmed) === Number(this.currentQ.answer));
  }

  updateNumericDisplaysInPlace() {
    const disp = this.container.querySelector('#numpad-display');
    if (disp) {
      disp.textContent = this.numInput === '' ? '?' : this.numInput;
      disp.classList.toggle('is-empty', this.numInput === '');
    }
    const blankSlot = this.container.querySelector('#blank-live-slot');
    if (blankSlot) {
      blankSlot.textContent = this.numInput === '' ? '？' : this.numInput;
      blankSlot.classList.toggle('is-filled', this.numInput !== '');
    }
  }

  // ==================== 其他交互处理 ====================
  handleChoiceTap(opt) {
    if (this.answered) return;
    audio.playTap();
    this.selectedChoice = opt;
    this.submitResult(String(opt) === String(this.currentQ.answer));
  }

  handleCompareTap(sym) {
    if (this.answered) return;
    audio.playTap();
    this.selectedChoice = sym;
    this.submitResult(sym === this.currentQ.answer);
  }

  handleTrueFalseTap(val) {
    if (this.answered) return;
    audio.playTap();
    this.selectedChoice = val;
    this.submitResult(val === Boolean(this.currentQ.answer));
  }

  handleMatchTap(side, value) {
    if (this.answered) return;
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
        audio.playWrong();
        const wrongL = leftVal;
        const wrongR = rightVal;
        this.matchSelectedLeft = null;
        this.matchSelectedRight = null;
        this.render();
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
    // 如果焦点在真实输入框内，不拦截数字/退格，交由输入框自身处理
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (this.answered && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      this.nextQuestion();
      return;
    }
    if (this.isNumericQuestion(this.currentQ) && !this.mathUseNativeInput && !this.answered) {
      if (/^[0-9]$/.test(e.key)) this.handleNumpadKey(e.key);
      else if (e.key === 'Backspace') this.handleNumpadKey('back');
      else if (e.key === 'Enter') this.handleNumpadKey('ok');
      else if (e.key === 'Escape') this.handleNumpadKey('clear');
    }
  }

  // ==================== 屏幕手写草稿/田字格画板初始化 ====================
  initSketchCanvas() {
    const canvas = this.container.querySelector('#sketch-canvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(240, Math.round(rect.width || 300));
    const h = Math.max(120, Math.round(rect.height || 132));
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = '#2c221b';

    let drawing = false;
    const getPos = (ev) => {
      const box = canvas.getBoundingClientRect();
      return {
        x: ev.clientX - box.left,
        y: ev.clientY - box.top,
      };
    };

    canvas.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      drawing = true;
      const p = getPos(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 0.1, p.y + 0.1);
      ctx.stroke();
    });

    canvas.addEventListener('pointermove', (ev) => {
      if (!drawing) return;
      ev.preventDefault();
      const p = getPos(ev);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });

    const endDraw = () => {
      drawing = false;
    };
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);

    this.container.querySelector('#btn-sketch-clear')?.addEventListener('click', () => {
      audio.playTap();
      ctx.clearRect(0, 0, w, h);
    });
  }

  // ==================== 渲染模块 ====================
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
    this.container.querySelector('#btn-go-cure')?.addEventListener('click', () => this.onGoMistakes());
    this.container.querySelector('#btn-free-refill')?.addEventListener('click', () => {
      store.refillEnergyFree();
      audio.playCoin();
      this.nextQuestion();
    });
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

  renderSketchPad(isTianzige) {
    if (!this.showSketchPad) return '';
    return `
      <div class="sketch-wrap">
        <div class="sketch-head">
          <span>${isTianzige ? '✍️ 田字格手写练字板（手指直接写）' : '✍️ 随手演算草稿板（画圈/列式）'}</span>
          <button type="button" class="sketch-clear-btn" id="btn-sketch-clear">擦掉重写</button>
        </div>
        <div class="sketch-canvas-box ${isTianzige ? 'is-tianzige' : ''}">
          <canvas id="sketch-canvas" class="sketch-canvas"></canvas>
        </div>
      </div>
    `;
  }

  renderQuestionCardBody(q) {
    let body = '';

    // 拼音手打题：突出大汉字田字格 + 实时声调预览
    if (q.type === 'pinyin_input') {
      const parsed = parsePinyin(this.pinyinText);
      const effectiveTone = parsed.tone || this.pinyinTone;
      const preview = applyPinyinTone(parsed.base, effectiveTone);
      body += `
        <div class="pinyin-hero">
          <div class="tianzige-char" aria-label="汉字 ${esc(q.targetChar)}">${esc(q.targetChar)}</div>
          <div class="pinyin-preview-box">
            <div class="pinyin-preview-label">你的拼音</div>
            <div class="pinyin-preview-val ${preview ? '' : 'is-empty'}" id="pinyin-preview">
              ${preview ? esc(preview) : '待输入...'}
            </div>
          </div>
        </div>
        <h1 class="q-prompt" style="font-size:18px;">${esc(q.prompt)}</h1>
        ${q.subPrompt ? `<p class="q-sub">${esc(q.subPrompt)}</p>` : ''}
      `;
      return body;
    }

    // 普通题干
    const promptClass = q.isBigMath ? 'q-prompt is-big-math' : q.isPoem ? 'q-prompt is-poem' : 'q-prompt';
    body += `<h1 class="${promptClass}">${esc(q.prompt)}</h1>`;
    if (q.subPrompt) {
      body += `<p class="q-sub">${esc(q.subPrompt)}</p>`;
    }

    if (q.type === 'numpad') {
      if (!this.mathUseNativeInput) {
        body += `
          <div class="numpad-display ${this.numInput === '' ? 'is-empty' : ''}" id="numpad-display">
            ${this.numInput === '' ? '?' : esc(this.numInput)}
          </div>
        `;
      }
      body += this.renderSketchPad(q.subject === 'chinese');
    } else if (q.type === 'visual_count' && q.visual) {
      const groupsHtml = q.visual.groups
        .map((g, idx) => {
          const items = Array.from(
            { length: g.count },
            () => `<span class="visual-item ${g.away ? 'is-crossed' : ''}">${g.icon}</span>`
          ).join('');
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
        ${
          !this.mathUseNativeInput
            ? `<div class="numpad-display ${this.numInput === '' ? 'is-empty' : ''}" id="numpad-display">${this.numInput === '' ? '?' : esc(this.numInput)}</div>`
            : ''
        }
        ${this.renderSketchPad(false)}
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
      const currentVal =
        q.blankMode === 'numpad'
          ? this.numInput
          : q.blankMode === 'text'
            ? this.textAnswer
            : this.selectedChoice || '';
      const exprHtml = q.blankParts
        .map((part) => {
          if (part === '__') {
            return `<span class="blank-slot ${currentVal !== '' ? 'is-filled' : ''}" id="blank-live-slot">${currentVal !== '' ? esc(currentVal) : '？'}</span>`;
          }
          return `<span>${esc(part)}</span>`;
        })
        .join('');
      body += `<div class="blank-expression ${q.isPoem ? 'is-poem-blank' : ''}">${exprHtml}</div>`;
      body += this.renderSketchPad(q.blankMode === 'text');
    } else if (q.type === 'text_input') {
      body += this.renderSketchPad(true);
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
    // 1. 拼音手打 + 声调标调
    if (q.type === 'pinyin_input') {
      const parsed = parsePinyin(this.pinyinText);
      const activeTone = parsed.tone || this.pinyinTone;
      const tones = [
        { num: 1, mark: 'ˉ', label: '1声' },
        { num: 2, mark: 'ˊ', label: '2声' },
        { num: 3, mark: 'ˇ', label: '3声' },
        { num: 4, mark: 'ˋ', label: '4声' },
      ];
      return `
        <div class="ime-panel">
          <div class="ime-row">
            <input
              type="text"
              id="pinyin-input"
              class="ime-input is-pinyin"
              value="${esc(this.pinyinText)}"
              placeholder="点击这里用键盘打拼音（如 hua）"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              enterkeyhint="done"
              ${this.answered ? 'disabled' : ''}
            />
          </div>
          <div class="tone-bar" role="group" aria-label="选择声调">
            ${tones
              .map(
                (t) => `
              <button type="button" class="tone-btn ${activeTone === t.num ? 'is-active' : ''}" data-tone="${t.num}" ${this.answered ? 'disabled' : ''}>
                <span class="tone-mark">${t.mark}</span>
                <span class="tone-lbl">${t.label}</span>
              </button>`
              )
              .join('')}
          </div>
          <button type="button" class="btn btn-ok btn-block" id="btn-pinyin-ok" ${this.answered ? 'disabled' : ''}>确认拼音答案 ✓</button>
        </div>
      `;
    }

    // 2. 汉字/词语手写输入法作答 (text_input 或 fill_blank[text])
    if (q.type === 'text_input' || (q.type === 'fill_blank' && q.blankMode === 'text')) {
      const isLatin = q.inputKind === 'latin';
      return `
        <div class="ime-panel">
          <div class="ime-tip">
            ${isLatin ? '⌨️ 请直接用键盘打出字母' : '✍️ 点下面格子，直接用手机【手写输入法】或【拼音输入法】写出答案'}
          </div>
          <div class="ime-write-row ${q.singleChar ? 'is-single-char' : ''}">
            <input
              type="text"
              id="text-answer-input"
              class="ime-input ${q.singleChar ? 'is-tianzige-input' : ''}"
              value="${esc(this.textAnswer)}"
              placeholder="${esc(q.placeholder || '点这里手写或输入答案')}"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              enterkeyhint="done"
              ${this.answered ? 'disabled' : ''}
            />
          </div>
          <button type="button" class="btn btn-ok btn-block" id="btn-text-ok" ${this.answered ? 'disabled' : ''}>确认答案 ✓</button>
        </div>
      `;
    }

    // 3. 数值题（支持大数字键盘 / 手机手写输入法自由切换）
    if (this.isNumericQuestion(q)) {
      if (this.mathUseNativeInput) {
        return `
          <div class="ime-panel">
            <div class="ime-tip">✍️ 点下方输入格，可用手机【手写输入法】写数字或键盘输入</div>
            <input
              type="text"
              inputmode="numeric"
              id="math-native-input"
              class="ime-input is-math-write"
              value="${esc(this.numInput)}"
              placeholder="手写或输入数字"
              autocomplete="off"
              enterkeyhint="done"
              ${this.answered ? 'disabled' : ''}
            />
            <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-math-mode">🔢 换数字键</button>
              <button type="button" class="btn btn-ok" id="btn-math-native-ok" ${this.answered ? 'disabled' : ''}>确认答案 ✓</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="numpad-grid" id="numpad-grid">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9']
            .map((n) => `<button type="button" class="num-key" data-key="${n}">${n}</button>`)
            .join('')}
          <button type="button" class="num-key is-action" data-key="clear">清空</button>
          <button type="button" class="num-key" data-key="0">0</button>
          <button type="button" class="num-key is-action" data-key="back">⌫ 退格</button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;">
          <button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-math-mode">✍️ 手写输入法</button>
          <button type="button" class="num-key is-submit" data-key="ok" id="btn-numpad-ok">确认答案 ✓</button>
        </div>
      `;
    }

    // 4. 大小比较器 (> = <)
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

    // 5. 点选配对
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

    // 6. 顺序排列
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

    // 7. 判断对错
    if (q.type === 'true_false') {
      return `
        <div class="tf-grid">
          <button type="button" class="tf-btn is-true" data-tf="true" ${this.answered ? 'disabled' : ''}>✅ 对</button>
          <button type="button" class="tf-btn is-false" data-tf="false" ${this.answered ? 'disabled' : ''}>❌ 错</button>
        </div>
      `;
    }

    // 8. 兼容历史错题快照中的 choice / chips
    if (q.type === 'choice' || (q.type === 'fill_blank' && q.blankMode === 'chips')) {
      const isLongText = this.choiceOptions.some((o) => String(o).length >= 5);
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
      if (fb.lostCoins > 0) {
        badge = `🪙 -${fb.lostCoins} 金币`;
      } else {
        badge = this.mode === 'mistakes' ? '📝 留在错题本' : '🩹 收进错题本';
      }
    }

    const titleText = isOk
      ? fb.mistakeCured
        ? '🎉 错题消灭成功！'
        : fb.comboTriggered
          ? '🌟 连击大奖励！'
          : '✅ 答对啦！真棒！'
      : '💡 差一点点，看看解析';

    const answerHint =
      !isOk && this.currentQ.answer !== undefined && typeof this.currentQ.answer !== 'boolean'
        ? `<div style="font-size:13px;font-weight:900;color:#b45309;margin-bottom:4px;">正确答案：${esc(this.currentQ.answer)}</div>`
        : '';

    return `
      <div class="feedback-sheet ${isOk ? 'is-correct' : 'is-wrong'}" role="status">
        <div class="feedback-head">
          <div class="feedback-title">${titleText}</div>
          <span class="feedback-reward">${badge}</span>
        </div>
        <div class="feedback-explain">
          ${answerHint}
          <div>${esc(this.currentQ.explanation)}</div>
        </div>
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
    const canShowSketch = this.isNumericQuestion(q) || q.type === 'text_input' || (q.type === 'fill_blank' && q.blankMode === 'text');
    const needsKeyboardScroll = this.isTextQuestion(q) || (this.isNumericQuestion(q) && this.mathUseNativeInput);

    this.container.innerHTML = `
      <div class="quiz-screen ${needsKeyboardScroll ? 'is-ime-scroll' : ''}">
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
              <div style="display:flex;gap:6px;align-items:center;">
                ${
                  canShowSketch
                    ? `<button type="button" class="q-sketch-chip ${this.showSketchPad ? 'is-active' : ''}" id="btn-toggle-sketch">✍️ ${this.showSketchPad ? '收起草稿' : '手写草稿'}</button>`
                    : ''
                }
                <button type="button" class="q-read-chip" id="btn-card-speak">🔈 读题</button>
              </div>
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
    if (this.showSketchPad) {
      this.initSketchCanvas();
    }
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

    // 切换手写草稿板 / 田字格练字板
    this.container.querySelector('#btn-toggle-sketch')?.addEventListener('click', () => {
      audio.playTap();
      this.showSketchPad = !this.showSketchPad;
      this.render();
    });

    // 1. 拼音输入绑定（不重绘整个 DOM，保护手机输入法焦点）
    const pyInput = this.container.querySelector('#pinyin-input');
    if (pyInput) {
      const syncPreview = () => {
        const parsed = parsePinyin(this.pinyinText);
        const effTone = parsed.tone || this.pinyinTone;
        const preview = applyPinyinTone(parsed.base, effTone);
        const el = this.container.querySelector('#pinyin-preview');
        if (el) {
          el.textContent = preview || '待输入...';
          el.classList.toggle('is-empty', !preview);
        }
        this.container.querySelectorAll('.tone-btn').forEach((btn) => {
          btn.classList.toggle('is-active', Number(btn.dataset.tone) === effTone);
        });
      };

      pyInput.addEventListener('input', (e) => {
        this.pinyinText = e.target.value;
        syncPreview();
      });
      pyInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !this.isImeComposing) {
          e.preventDefault();
          this.handlePinyinSubmit();
        }
      });
      this.container.querySelectorAll('[data-tone]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio.playTap();
          const t = Number(btn.dataset.tone);
          // 如果输入框末尾已有数字声调，先去掉它再应用点选声调
          this.pinyinText = this.pinyinText.replace(/[1-4]$/, '');
          pyInput.value = this.pinyinText;
          this.pinyinTone = this.pinyinTone === t ? 0 : t;
          syncPreview();
        });
      });
      this.container.querySelector('#btn-pinyin-ok')?.addEventListener('click', () => {
        this.handlePinyinSubmit();
      });
    }

    // 2. 汉字/词语手写输入法绑定（妥善处理中文 IME composition）
    const txtInput = this.container.querySelector('#text-answer-input');
    if (txtInput) {
      txtInput.addEventListener('compositionstart', () => {
        this.isImeComposing = true;
      });
      txtInput.addEventListener('compositionend', (e) => {
        this.isImeComposing = false;
        this.textAnswer = e.target.value;
        const slot = this.container.querySelector('#blank-live-slot');
        if (slot) {
          slot.textContent = this.textAnswer || '？';
          slot.classList.toggle('is-filled', this.textAnswer !== '');
        }
      });
      txtInput.addEventListener('input', (e) => {
        this.textAnswer = e.target.value;
        const slot = this.container.querySelector('#blank-live-slot');
        if (slot) {
          slot.textContent = this.textAnswer || '？';
          slot.classList.toggle('is-filled', this.textAnswer !== '');
        }
      });
      txtInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !this.isImeComposing) {
          e.preventDefault();
          this.handleTextSubmit();
        }
      });
      this.container.querySelector('#btn-text-ok')?.addEventListener('click', () => {
        this.handleTextSubmit();
      });
    }

    // 3. 数学数字输入模式切换（大数字键 <-> 系统手写输入法）
    this.container.querySelector('#btn-toggle-math-mode')?.addEventListener('click', () => {
      audio.playTap();
      this.mathUseNativeInput = !this.mathUseNativeInput;
      this.render();
      if (this.mathUseNativeInput) {
        this.container.querySelector('#math-native-input')?.focus();
      }
    });

    const mathInput = this.container.querySelector('#math-native-input');
    if (mathInput) {
      mathInput.addEventListener('input', (e) => {
        // 允许手写数字输入，仅保留数字字符
        const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
        this.numInput = digits;
        if (e.target.value !== digits) e.target.value = digits;
        this.updateNumericDisplaysInPlace();
      });
      mathInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleNumericSubmit();
        }
      });
      this.container.querySelector('#btn-math-native-ok')?.addEventListener('click', () => {
        this.handleNumericSubmit();
      });
    }

    // 数字键盘按键
    this.container.querySelectorAll('[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => this.handleNumpadKey(btn.dataset.key));
    });

    // 兼容旧 choice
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
