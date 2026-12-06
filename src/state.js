/**
 * 小小金库学习乐园 — 全局状态与存档管理
 * 使用 localStorage 自动持久化，支持每日重置、冻结提现、错题恢复体力及 JSON 导出/导入
 */

const STORAGE_KEY = 'xiaoxiaojinku_grade1_v1';

function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultState() {
  return {
    version: 2,
    coins: 0,               // 当前可用金币
    frozenCoins: 0,         // 提现审核中冻结金币
    totalPaidYuan: 0,       // 家长已确认发放零花钱（元）
    energy: 5,              // 当前体力（满 5 颗心）
    maxEnergy: 5,
    streak: 0,              // 当前连对次数
    bestStreak: 0,
    dailyDate: getTodayStr(),
    dailyEarnedCoins: 0,    // 今日净赚金币
    stats: {
      totalAnswered: 0,
      totalCorrect: 0,
      mathAnswered: 0,
      mathCorrect: 0,
      cnAnswered: 0,
      cnCorrect: 0,
      mistakesCured: 0,
    },
    settings: {
      parentPin: '1234',
      coinsPerYuan: 100,    // 默认 100 金币 = 1 元
      dailyCoinCap: 0,      // 0 = 每日无上限
      baseCoinReward: 5,    // 答对一题 +5 金币
      wrongCoinPenalty: 5,  // 答错一题 -5 金币
      comboEvery: 5,        // 连对 5 题触发额外奖励
      comboBonus: 0,        // 默认关闭连击加奖，保持严格对+5/错-5（家长可调）
      mathMaxNumber: 20,    // 数学最大数字（10 / 20 / 50 / 100）
      autoRead: true,       // 自动中文语音读题
      soundEnabled: true,   // 音效开关
    },
    wishes: [
      { id: 'w_icecream', icon: '🍦', name: '甜筒冰淇淋', targetYuan: 5 },
      { id: 'w_book', icon: '📚', name: '绘本故事书', targetYuan: 15 },
      { id: 'w_lego', icon: '🧱', name: '迷你积木盒', targetYuan: 30 },
    ],
    redemptions: [],        // { id, wishId, title, icon, yuan, coins, status: 'pending'|'approved'|'rejected', createdAt, resolvedAt }
    mistakes: [],           // 错题快照列表（完整题目对象 + wrongCount + addedAt）
  };
}

class AppStore {
  constructor() {
    this.state = this.load();
    this.listeners = new Set();
    this.ensureDailyReset();
    this.save();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return this.mergeWithDefaults(parsed);
    } catch {
      return createDefaultState();
    }
  }

  mergeWithDefaults(parsed) {
    const def = createDefaultState();
    if (!parsed || typeof parsed !== 'object') return def;

    const mergedSettings = { ...def.settings, ...(parsed.settings || {}) };
    // v1 -> v2 自动迁移为新规则：对+5、错-5、每日无上限、100币=1元
    if ((parsed.version || 1) < 2) {
      mergedSettings.coinsPerYuan = 100;
      mergedSettings.dailyCoinCap = 0;
      mergedSettings.baseCoinReward = 5;
      mergedSettings.wrongCoinPenalty = 5;
      mergedSettings.comboBonus = 0;
    }

    return {
      ...def,
      ...parsed,
      version: 2,
      stats: { ...def.stats, ...(parsed.stats || {}) },
      settings: mergedSettings,
      wishes: Array.isArray(parsed.wishes) ? parsed.wishes : def.wishes,
      redemptions: Array.isArray(parsed.redemptions) ? parsed.redemptions : [],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    };
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (err) {
      console.warn('存档保存失败:', err);
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  ensureDailyReset() {
    const today = getTodayStr();
    if (this.state.dailyDate !== today) {
      this.state.dailyDate = today;
      this.state.dailyEarnedCoins = 0;
      this.state.energy = this.state.maxEnergy;
      this.save();
    }
  }

  get coinsToYuan() {
    const rate = Math.max(1, Number(this.state.settings.coinsPerYuan) || 100);
    return (this.state.coins / rate).toFixed(2);
  }

  formatYuan(coins) {
    const rate = Math.max(1, Number(this.state.settings.coinsPerYuan) || 100);
    const val = coins / rate;
    return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
  }

  getPendingRedemptionsCount() {
    return this.state.redemptions.filter((r) => r.status === 'pending').length;
  }

  /**
   * 记录一次答题结果，返回奖励/扣币/状态详情
   */
  recordAnswer({ question, isCorrect, isMistakeMode = false }) {
    this.ensureDailyReset();
    const s = this.state;
    const cfg = s.settings;

    s.stats.totalAnswered += 1;
    if (question.subject === 'math') s.stats.mathAnswered += 1;
    if (question.subject === 'chinese') s.stats.cnAnswered += 1;

    let earnedCoins = 0;
    let lostCoins = 0;
    let comboTriggered = false;
    let hitDailyCap = false;
    let energyRestored = false;
    let mistakeCured = false;

    if (isCorrect) {
      s.stats.totalCorrect += 1;
      if (question.subject === 'math') s.stats.mathCorrect += 1;
      if (question.subject === 'chinese') s.stats.cnCorrect += 1;

      s.streak += 1;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;

      // 错题本消灭模式：移出错题并恢复 1 颗体力
      if (isMistakeMode) {
        const idx = s.mistakes.findIndex((m) => m.id === question.id);
        if (idx !== -1) {
          s.mistakes.splice(idx, 1);
          s.stats.mistakesCured += 1;
          mistakeCured = true;
        }
        if (s.energy < s.maxEnergy) {
          s.energy += 1;
          energyRestored = true;
        }
      }

      // 每题答对 +baseCoinReward（默认 +5 金币）
      let rawReward = Math.max(0, Number(cfg.baseCoinReward) || 5);
      const comboBonus = Math.max(0, Number(cfg.comboBonus) || 0);
      if (!isMistakeMode && comboBonus > 0 && s.streak > 0 && s.streak % cfg.comboEvery === 0) {
        comboTriggered = true;
        rawReward += comboBonus;
      }

      const cap = Number(cfg.dailyCoinCap) || 0;
      if (cap <= 0) {
        // 每日无上限
        earnedCoins = rawReward;
        s.coins += earnedCoins;
        s.dailyEarnedCoins += earnedCoins;
      } else {
        const remainingCap = Math.max(0, cap - s.dailyEarnedCoins);
        if (remainingCap > 0) {
          earnedCoins = Math.min(rawReward, remainingCap);
          s.coins += earnedCoins;
          s.dailyEarnedCoins += earnedCoins;
          if (s.dailyEarnedCoins >= cap) {
            hitDailyCap = true;
          }
        } else {
          hitDailyCap = true;
        }
      }
    } else {
      // 答错：连击清零，扣除 wrongCoinPenalty（默认 -5 金币，最低扣到 0），普通闯关消耗 1 点体力并收录错题
      s.streak = 0;
      const penalty = Math.max(0, Number(cfg.wrongCoinPenalty) || 0);
      lostCoins = Math.min(s.coins, penalty);
      s.coins = Math.max(0, s.coins - penalty);
      s.dailyEarnedCoins = Math.max(0, s.dailyEarnedCoins - lostCoins);

      if (!isMistakeMode && s.energy > 0) {
        s.energy -= 1;
      }
      this.addMistake(question);
    }

    this.save();
    return {
      earnedCoins,
      lostCoins,
      comboTriggered,
      hitDailyCap,
      energyRestored,
      mistakeCured,
      streak: s.streak,
      energy: s.energy,
    };
  }

  addMistake(question) {
    const existing = this.state.mistakes.find((m) => m.id === question.id);
    if (existing) {
      existing.wrongCount = (existing.wrongCount || 1) + 1;
      existing.addedAt = Date.now();
    } else {
      // 仅保留可序列化题目快照，最多存 50 题
      const snapshot = JSON.parse(JSON.stringify(question));
      snapshot.wrongCount = 1;
      snapshot.addedAt = Date.now();
      this.state.mistakes.unshift(snapshot);
      if (this.state.mistakes.length > 50) {
        this.state.mistakes.length = 50;
      }
    }
  }

  refillEnergyFree() {
    this.state.energy = this.state.maxEnergy;
    this.save();
  }

  // 心愿单 CRUD
  addWish({ icon, name, targetYuan }) {
    const cleanName = String(name || '').trim().slice(0, 18);
    const yuan = Math.max(1, Math.min(999, Number(targetYuan) || 1));
    if (!cleanName) return false;
    this.state.wishes.unshift({
      id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      icon: icon || '🎁',
      name: cleanName,
      targetYuan: yuan,
    });
    this.save();
    return true;
  }

  removeWish(wishId) {
    this.state.wishes = this.state.wishes.filter((w) => w.id !== wishId);
    this.save();
  }

  /**
   * 申请心愿/零花钱兑换：扣除可用金币并进入“冻结审核中”
   */
  requestRedemption({ wishId = null, title, icon = '💰', yuan }) {
    const rate = Math.max(1, Number(this.state.settings.coinsPerYuan) || 100);
    const needCoins = Math.round(Number(yuan) * rate);
    if (needCoins <= 0 || this.state.coins < needCoins) {
      return { ok: false, reason: '可用金币还不够哦，再闯关赚一点吧！' };
    }

    this.state.coins -= needCoins;
    this.state.frozenCoins += needCoins;
    this.state.redemptions.unshift({
      id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      wishId,
      title,
      icon,
      yuan: Number(yuan),
      coins: needCoins,
      status: 'pending',
      createdAt: Date.now(),
      resolvedAt: null,
    });
    this.save();
    return { ok: true, needCoins };
  }

  /**
   * 家长审批提现申请
   */
  resolveRedemption(redemptionId, approve) {
    const item = this.state.redemptions.find((r) => r.id === redemptionId);
    if (!item || item.status !== 'pending') return false;

    this.state.frozenCoins = Math.max(0, this.state.frozenCoins - item.coins);
    if (approve) {
      item.status = 'approved';
      this.state.totalPaidYuan = Number((this.state.totalPaidYuan + item.yuan).toFixed(2));
    } else {
      item.status = 'rejected';
      this.state.coins += item.coins; // 退回可用余额
    }
    item.resolvedAt = Date.now();
    this.save();
    return true;
  }

  updateSettings(partial) {
    this.state.settings = { ...this.state.settings, ...partial };
    this.save();
  }

  exportJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importJSON(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || typeof parsed.coins !== 'number') {
        return { ok: false, error: '存档格式不正确，缺少必要字段。' };
      }
      this.state = this.mergeWithDefaults(parsed);
      this.ensureDailyReset();
      this.save();
      return { ok: true };
    } catch {
      return { ok: false, error: 'JSON 解析失败，请检查粘贴内容是否完整。' };
    }
  }

  /**
   * 仅清空答题、金币、今日进度、错题本与兑换记录（保留心愿单和家长规则设置）
   */
  resetProgressOnly() {
    const def = createDefaultState();
    this.state = {
      ...def,
      settings: { ...this.state.settings },
      wishes: JSON.parse(JSON.stringify(this.state.wishes)),
    };
    this.save();
  }

  resetAll() {
    this.state = createDefaultState();
    this.save();
  }
}

export const store = new AppStore();
