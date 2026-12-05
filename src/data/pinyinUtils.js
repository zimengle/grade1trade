/**
 * 一年级标准汉语拼音标调与校验工具
 * 支持：
 *  - 按小学标调口诀（a o e i u ü，i/u 并列标在后）自动给拼音加声调
 *  - 支持孩子用 v 代替 ü，支持输入 hua1 / huā / hua + 点选声调按钮
 */

const TONE_MAP = {
  a: ['a', 'ā', 'á', 'ǎ', 'à'],
  o: ['o', 'ō', 'ó', 'ǒ', 'ò'],
  e: ['e', 'ē', 'é', 'ě', 'è'],
  i: ['i', 'ī', 'í', 'ǐ', 'ì'],
  u: ['u', 'ū', 'ú', 'ǔ', 'ù'],
  ü: ['ü', 'ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

const REVERSE_TONE = {};
Object.entries(TONE_MAP).forEach(([base, forms]) => {
  forms.forEach((ch, tone) => {
    if (tone > 0) REVERSE_TONE[ch] = { base, tone };
  });
});

/**
 * 将任意带声调或数字声调的输入解析为 { base, tone }
 * 例：'huā' -> { base: 'hua', tone: 1 }
 * 例：'hua1' -> { base: 'hua', tone: 1 }
 * 例：'nv3' -> { base: 'nü', tone: 3 }
 */
export function parsePinyin(raw) {
  let s = String(raw || '').trim().toLowerCase().replace(/\s+/g, '');
  let tone = 0;

  // 提取末尾数字声调 1-4（如 hua1 -> hua, tone 1）
  const tailNum = s.match(/([1-4])$/);
  if (tailNum) {
    tone = Number(tailNum[1]);
    s = s.slice(0, -1);
  }

  // 把带声调元音还原为裸字母并记录声调
  let base = '';
  for (const ch of s) {
    if (REVERSE_TONE[ch]) {
      base += REVERSE_TONE[ch].base;
      if (!tone) tone = REVERSE_TONE[ch].tone;
    } else if (ch === 'v') {
      base += 'ü';
    } else if (/[a-zü]/.test(ch)) {
      base += ch;
    }
  }

  return { base, tone };
}

/**
 * 按一年级标调口诀给裸拼音加上指定声调（1-4，0 表示不标调）
 */
export function applyPinyinTone(rawBase, tone) {
  const { base } = parsePinyin(rawBase);
  if (!base) return '';
  if (!tone || tone < 1 || tone > 4) return base;

  const chars = [...base];
  let targetIdx = -1;

  // 口诀：有 a 找 a，没 a 找 o e
  const idxA = chars.indexOf('a');
  const idxO = chars.indexOf('o');
  const idxE = chars.indexOf('e');

  if (idxA !== -1) targetIdx = idxA;
  else if (idxO !== -1) targetIdx = idxO;
  else if (idxE !== -1) targetIdx = idxE;
  else {
    // i、u 并列标在后；单个元音标在它上面
    const idxIU = base.indexOf('iu');
    const idxUI = base.indexOf('ui');
    if (idxIU !== -1) targetIdx = idxIU + 1;
    else if (idxUI !== -1) targetIdx = idxUI + 1;
    else {
      for (let i = chars.length - 1; i >= 0; i--) {
        if (TONE_MAP[chars[i]]) {
          targetIdx = i;
          break;
        }
      }
    }
  }

  if (targetIdx !== -1 && TONE_MAP[chars[targetIdx]]) {
    chars[targetIdx] = TONE_MAP[chars[targetIdx]][tone];
  }
  return chars.join('');
}

/**
 * 比较用户输入拼音与标准答案（如 'huā'）
 * 返回：{ exact: boolean, baseMatchedOnly: boolean, marked: string }
 */
export function checkPinyinAnswer(rawInput, selectedTone, expectedMarked) {
  const parsedInput = parsePinyin(rawInput);
  const finalTone = parsedInput.tone || selectedTone || 0;
  const marked = applyPinyinTone(parsedInput.base, finalTone);
  const expected = parsePinyin(expectedMarked);

  const baseMatches = parsedInput.base === expected.base;
  const exact = baseMatches && finalTone === expected.tone;
  const baseMatchedOnly = baseMatches && finalTone === 0 && expected.tone > 0;

  return { exact, baseMatchedOnly, marked, base: parsedInput.base, tone: finalTone };
}
