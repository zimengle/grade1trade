/**
 * 小小金库学习乐园 — 中文语音播报（Web Speech API）与本地合成音效（Web Audio API）
 */

import { store } from './state.js';

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.zhVoice = null;
    this.isSpeaking = false;
    this.onSpeakingChange = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const pickVoice = () => {
        const voices = window.speechSynthesis.getVoices() || [];
        // 优先挑选中文普通话声音
        this.zhVoice =
          voices.find((v) => /zh[-_]CN/i.test(v.lang) && /Tingting|Xiaoxiao|Google|Microsoft/i.test(v.name)) ||
          voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
          voices.find((v) => /^zh/i.test(v.lang)) ||
          null;
      };
      pickVoice();
      window.speechSynthesis.onvoiceschanged = pickVoice;
    }
  }

  ensureCtx() {
    if (!store.state.settings.soundEnabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * 播放单个音符
   */
  tone(freq, duration = 0.12, type = 'sine', volume = 0.14, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTap() {
    this.tone(540, 0.055, 'triangle', 0.08);
  }

  playMatch() {
    this.tone(660, 0.09, 'sine', 0.12, 0);
    this.tone(880, 0.12, 'sine', 0.12, 0.07);
  }

  playCorrect() {
    // 清脆金币两连音
    this.tone(784, 0.11, 'sine', 0.14, 0);      // G5
    this.tone(1046.5, 0.18, 'sine', 0.15, 0.09); // C6
  }

  playCombo() {
    // 连击 5 题欢快琶音
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.16, 'triangle', 0.15, i * 0.075);
    });
  }

  playWrong() {
    // 温和不刺耳的提示音
    this.tone(330, 0.14, 'triangle', 0.11, 0);
    this.tone(262, 0.2, 'triangle', 0.1, 0.11);
  }

  playCoin() {
    this.tone(1175, 0.08, 'sine', 0.13, 0);
    this.tone(1568, 0.16, 'sine', 0.13, 0.06);
  }

  /**
   * 将算式符号转为一年级小朋友听得懂的中文读法
   */
  normalizeSpeechText(text) {
    return String(text || '')
      .replace(/___+|__|\[？\]/g, '多少')
      .replace(/\+/g, '加')
      .replace(/-/g, '减')
      .replace(/=/g, '等于')
      .replace(/\?/g, '多少')
      .replace(/○/g, '和')
      .replace(/>/g, '大于')
      .replace(/</g, '小于')
      .replace(/↔/g, '的反义词是');
  }

  stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.isSpeaking = false;
    if (this.onSpeakingChange) this.onSpeakingChange(false);
  }

  speak(rawText, { force = false } = {}) {
    if (!force && !store.state.settings.autoRead) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const text = this.normalizeSpeechText(rawText).trim();
    if (!text) return;

    this.stopSpeech();
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'zh-CN';
      if (this.zhVoice) utter.voice = this.zhVoice;
      utter.rate = 0.92;   // 适合一年级小朋友的清晰语速
      utter.pitch = 1.08;  // 温和亲切音调
      utter.onstart = () => {
        this.isSpeaking = true;
        if (this.onSpeakingChange) this.onSpeakingChange(true);
      };
      utter.onend = utter.onerror = () => {
        this.isSpeaking = false;
        if (this.onSpeakingChange) this.onSpeakingChange(false);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  }
}

export const audio = new AudioEngine();
