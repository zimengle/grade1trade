/**
 * 小小金库学习乐园 — 一年级数学题库（算法生成 + 经典例题与图文应用题）
 * 覆盖：
 *  1. 10以内加减法与连加连减
 *  2. 20以内进位加法与退位减法（凑十法/破十法 + 凑十好朋友配对）
 *  3. 100以内数的认识与整十数加减
 *  4. 比大小（> = <）
 *  5. 找规律与缺数填空 & 数字排序
 *  6. 看图数数与生活应用题
 */

export const MATH_TOPICS = [
  { id: 'add10', label: '10以内加减', icon: '➕', desc: '加减、0的运算、连加连减' },
  { id: 'add20', label: '20以内进退位', icon: '🔟', desc: '凑十法、破十法、好朋友配对' },
  { id: 'num100', label: '整十与数的认识', icon: '💯', desc: '整十加减、几个十和几个一' },
  { id: 'compare', label: '比大小 > = <', icon: '🐊', desc: '数与数、算式比大小' },
  { id: 'pattern', label: '规律填空排序', icon: '🔢', desc: '找规律、缺数算式、排队' },
  { id: 'word_visual', label: '看图与应用题', icon: '🍎', desc: '图文数数、生活小故事' },
];

const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ==================== 1. 10以内加减法与连加连减 ====================
function genAdd10() {
  const mode = pick(['basic_add', 'basic_sub', 'zero', 'chain_add', 'chain_sub', 'chain_mix', 'tf', 'blank']);

  if (mode === 'zero') {
    const isZeroSub = Math.random() < 0.5;
    const a = randInt(1, 10);
    if (isZeroSub) {
      const same = Math.random() < 0.5;
      const expr = same ? `${a} - ${a} = ?` : `${a} - 0 = ?`;
      const ans = same ? 0 : a;
      return {
        id: `m_add10_z_${same ? 'same' : 'sub0'}_${a}`,
        subject: 'math',
        category: 'add10',
        categoryLabel: '0的加减法',
        type: 'numpad',
        isBigMath: true,
        prompt: expr,
        speechText: same ? `${a}减${a}等于多少？` : `${a}减0等于多少？`,
        answer: ans,
        explanation: same
          ? `相同的两个数相减得 0，所以 ${a} - ${a} = 0。`
          : `任何数减去 0 都还是它自己，所以 ${a} - 0 = ${a}。`,
      };
    }
    return {
      id: `m_add10_z_add0_${a}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '0的加减法',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} + 0 = ?`,
      speechText: `${a}加0等于多少？`,
      answer: a,
      explanation: `任何数加上 0 都还是原来的数，所以 ${a} + 0 = ${a}。`,
    };
  }

  if (mode === 'chain_add') {
    const a = randInt(1, 4);
    const b = randInt(1, 4);
    const c = randInt(1, 10 - a - b);
    const ans = a + b + c;
    return {
      id: `m_add10_ca_${a}_${b}_${c}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '10以内连加',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} + ${b} + ${c} = ?`,
      speechText: `${a}加${b}再加${c}，等于多少？`,
      answer: ans,
      explanation: `从左往右算：先算 ${a} + ${b} = ${a + b}，再算 ${a + b} + ${c} = ${ans}。`,
    };
  }

  if (mode === 'chain_sub') {
    const a = randInt(5, 10);
    const b = randInt(1, a - 2);
    const c = randInt(1, a - b);
    const ans = a - b - c;
    return {
      id: `m_add10_cs_${a}_${b}_${c}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '10以内连减',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} - ${b} - ${c} = ?`,
      speechText: `${a}减${b}再减${c}，等于多少？`,
      answer: ans,
      explanation: `从左往右算：先算 ${a} - ${b} = ${a - b}，再算 ${a - b} - ${c} = ${ans}。`,
    };
  }

  if (mode === 'chain_mix') {
    const a = randInt(4, 9);
    const b = randInt(1, a - 1);
    const c = randInt(1, 10 - (a - b));
    const ans = a - b + c;
    return {
      id: `m_add10_cm_${a}_${b}_${c}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '加减混合',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} - ${b} + ${c} = ?`,
      speechText: `${a}减${b}再加${c}，等于多少？`,
      answer: ans,
      explanation: `从左往右算：先算 ${a} - ${b} = ${a - b}，再算 ${a - b} + ${c} = ${ans}。`,
    };
  }

  if (mode === 'tf') {
    const isAdd = Math.random() < 0.5;
    const a = isAdd ? randInt(1, 7) : randInt(4, 10);
    const b = isAdd ? randInt(1, 10 - a) : randInt(1, a - 1);
    const real = isAdd ? a + b : a - b;
    const isTrue = Math.random() < 0.5;
    const shown = isTrue ? real : Math.max(0, real + pick([-2, -1, 1, 2]));
    const actualTrue = shown === real;
    const op = isAdd ? '+' : '-';
    return {
      id: `m_add10_tf_${a}_${op}_${b}_${shown}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '算式小裁判',
      type: 'true_false',
      isBigMath: true,
      prompt: `${a} ${op} ${b} = ${shown}`,
      subPrompt: '这道算式算得对不对？',
      speechText: `判断对错：${a}${isAdd ? '加' : '减'}${b}等于${shown}，对还是错？`,
      answer: actualTrue,
      explanation: actualTrue
        ? `算对啦！${a} ${op} ${b} 确实等于 ${real}。`
        : `算错啦！正确结果是 ${a} ${op} ${b} = ${real}，不是 ${shown} 哦。`,
    };
  }

  if (mode === 'blank') {
    const sum = randInt(5, 10);
    const b = randInt(1, sum - 1);
    const a = sum - b;
    return {
      id: `m_add10_blk_${a}_${b}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '缺数填空',
      type: 'fill_blank',
      blankMode: 'numpad',
      prompt: '方框里应该填几？',
      blankParts: ['__', ` + ${b} = ${sum}`],
      speechText: `多少加${b}等于${sum}？`,
      answer: a,
      explanation: `想减法：${sum} - ${b} = ${a}，所以 ${a} + ${b} = ${sum}。`,
    };
  }

  if (mode === 'basic_sub') {
    const a = randInt(3, 10);
    const b = randInt(1, a - 1);
    return {
      id: `m_add10_sub_${a}_${b}`,
      subject: 'math',
      category: 'add10',
      categoryLabel: '10以内减法',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} - ${b} = ?`,
      speechText: `${a}减${b}等于多少？`,
      answer: a - b,
      explanation: `${a} 可以分成 ${b} 和 ${a - b}，所以 ${a} - ${b} = ${a - b}。`,
    };
  }

  const a = randInt(1, 8);
  const b = randInt(1, 10 - a);
  return {
    id: `m_add10_add_${a}_${b}`,
    subject: 'math',
    category: 'add10',
    categoryLabel: '10以内加法',
    type: 'numpad',
    isBigMath: true,
    prompt: `${a} + ${b} = ?`,
    speechText: `${a}加${b}等于多少？`,
    answer: a + b,
    explanation: `从 ${a} 接着往后数 ${b} 个，或者用数的组成：${a} 和 ${b} 合成 ${a + b}。`,
  };
}

// ==================== 2. 20以内进位加法与退位减法 ====================
function genAdd20(maxNum) {
  if (maxNum < 20) return genAdd10();
  const mode = pick(['carry', 'borrow', 'make10_match', 'blank_20', 'carry', 'borrow']);

  if (mode === 'make10_match') {
    const allPairs = [
      { left: '9', right: '1' },
      { left: '8', right: '2' },
      { left: '7', right: '3' },
      { left: '6', right: '4' },
      { left: '5', right: '5' },
    ];
    const chosen = [...allPairs].sort(() => Math.random() - 0.5).slice(0, 4);
    return {
      id: `m_add20_match_${chosen.map((p) => p.left).sort().join('')}`,
      subject: 'math',
      category: 'add20',
      categoryLabel: '凑十好朋友',
      type: 'match',
      prompt: '找“凑十”好朋友（两个数相加等于 10）！',
      subPrompt: '先点左边数字，再点右边凑成 10 的数字',
      speechText: '找凑十好朋友，把相加等于10的两个数字配成一对！',
      pairs: chosen,
      explanation: '凑十歌：“一九一九好朋友，二八二八手拉手，三七三七真亲密，四六四六一起走，五五凑成一双手！”',
    };
  }

  if (mode === 'carry') {
    const a = pick([9, 8, 7, 6]);
    const minB = 11 - a;
    const b = randInt(minB, 9);
    const ans = a + b;
    const need = 10 - a;
    const rest = b - need;
    return {
      id: `m_add20_c_${a}_${b}`,
      subject: 'math',
      category: 'add20',
      categoryLabel: '20以内进位加',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} + ${b} = ?`,
      speechText: `${a}加${b}等于多少？试试凑十法吧。`,
      answer: ans,
      explanation: `凑十法：把 ${b} 分成 ${need} 和 ${rest}，先算 ${a} + ${need} = 10，再算 10 + ${rest} = ${ans}！`,
    };
  }

  if (mode === 'borrow') {
    const sub = randInt(2, 9);
    const ans = randInt(2, 9);
    const total = sub + ans;
    if (total <= 10 || total > 18) {
      // 保证是十几减几的退位减法
      const t = randInt(11, 17);
      const s = randInt(t - 9, 9);
      const r = t - s;
      const ones = t - 10;
      return {
        id: `m_add20_b_${t}_${s}`,
        subject: 'math',
        category: 'add20',
        categoryLabel: '20以内退位减',
        type: 'numpad',
        isBigMath: true,
        prompt: `${t} - ${s} = ?`,
        speechText: `${t}减${s}等于多少？试试破十法吧。`,
        answer: r,
        explanation: `破十法：把 ${t} 分成 10 和 ${ones}，先算 10 - ${s} = ${10 - s}，再算 ${10 - s} + ${ones} = ${r}！`,
      };
    }
    const ones = total - 10;
    return {
      id: `m_add20_b_${total}_${sub}`,
      subject: 'math',
      category: 'add20',
      categoryLabel: '20以内退位减',
      type: 'numpad',
      isBigMath: true,
      prompt: `${total} - ${sub} = ?`,
      speechText: `${total}减${sub}等于多少？试试破十法吧。`,
      answer: ans,
      explanation: `破十法：把 ${total} 分成 10 和 ${ones}，先算 10 - ${sub} = ${10 - sub}，再算 ${10 - sub} + ${ones} = ${ans}！`,
    };
  }

  // blank_20: __ + 6 = 14 或 16 - __ = 9
  const isAdd = Math.random() < 0.5;
  if (isAdd) {
    const b = randInt(4, 9);
    const a = randInt(11 - b, 9);
    const sum = a + b;
    return {
      id: `m_add20_blk_a_${a}_${b}`,
      subject: 'math',
      category: 'add20',
      categoryLabel: '20以内缺数填空',
      type: 'fill_blank',
      blankMode: 'numpad',
      prompt: '空里填几才能让算式成立？',
      blankParts: ['__', ` + ${b} = ${sum}`],
      speechText: `多少加${b}等于${sum}？`,
      answer: a,
      explanation: `想减法：${sum} - ${b} = ${a}，所以空里填 ${a}！`,
    };
  }
  const total = randInt(12, 18);
  const res = randInt(4, 9);
  const missing = total - res;
  return {
    id: `m_add20_blk_s_${total}_${missing}`,
    subject: 'math',
    category: 'add20',
    categoryLabel: '20以内缺数填空',
    type: 'fill_blank',
    blankMode: 'numpad',
    prompt: '空里填几才能让算式成立？',
    blankParts: [`${total} - `, '__', ` = ${res}`],
    speechText: `${total}减多少等于${res}？`,
    answer: missing,
    explanation: `用总数减去剩下的：${total} - ${res} = ${missing}，所以 ${total} - ${missing} = ${res}。`,
  };
}

// ==================== 3. 100以内数的认识与整十数加减 ====================
function genNum100(maxNum) {
  // 若家长选择 50，则整十数限制在 50 以内；选择 10/20 时若用户主动进整十数专题，仍给出 100 以内或按 max>=50 适配
  const cap = maxNum >= 50 ? maxNum : 100;
  const maxTen = Math.floor(cap / 10);
  const mode = pick(['tens_add', 'tens_sub', 'ten_plus_one', 'ten_minus_one', 'place_value']);

  if (mode === 'tens_add') {
    const a = randInt(1, Math.max(2, maxTen - 2)) * 10;
    const b = randInt(1, Math.max(1, maxTen - a / 10)) * 10;
    return {
      id: `m_n100_ta_${a}_${b}`,
      subject: 'math',
      category: 'num100',
      categoryLabel: '整十数加法',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} + ${b} = ?`,
      speechText: `${a}加${b}等于多少？`,
      answer: a + b,
      explanation: `${a / 10} 个十加 ${b / 10} 个十等于 ${(a + b) / 10} 个十，也就是 ${a + b}！`,
    };
  }

  if (mode === 'tens_sub') {
    const a = randInt(3, maxTen) * 10;
    const b = randInt(1, a / 10 - 1) * 10;
    return {
      id: `m_n100_ts_${a}_${b}`,
      subject: 'math',
      category: 'num100',
      categoryLabel: '整十数减法',
      type: 'numpad',
      isBigMath: true,
      prompt: `${a} - ${b} = ?`,
      speechText: `${a}减${b}等于多少？`,
      answer: a - b,
      explanation: `${a / 10} 个十减去 ${b / 10} 个十剩 ${(a - b) / 10} 个十，也就是 ${a - b}！`,
    };
  }

  if (mode === 'ten_plus_one') {
    const ten = randInt(1, maxTen - 1) * 10;
    const one = randInt(1, 9);
    return {
      id: `m_n100_tpo_${ten}_${one}`,
      subject: 'math',
      category: 'num100',
      categoryLabel: '整十加一位数',
      type: 'numpad',
      isBigMath: true,
      prompt: `${ten} + ${one} = ?`,
      speechText: `${ten}加${one}等于多少？`,
      answer: ten + one,
      explanation: `${ten / 10} 个十和 ${one} 个一合起来是 ${ten + one}。`,
    };
  }

  if (mode === 'ten_minus_one') {
    const ten = randInt(2, maxTen - 1) * 10;
    const one = randInt(1, 9);
    const num = ten + one;
    const subOne = Math.random() < 0.5;
    const expr = subOne ? `${num} - ${one} = ?` : `${num} - ${ten} = ?`;
    const ans = subOne ? ten : one;
    return {
      id: `m_n100_tmo_${num}_${subOne ? one : ten}`,
      subject: 'math',
      category: 'num100',
      categoryLabel: '数的分合减法',
      type: 'numpad',
      isBigMath: true,
      prompt: expr,
      speechText: subOne ? `${num}减${one}等于多少？` : `${num}减${ten}等于多少？`,
      answer: ans,
      explanation: `${num} 里面有 ${ten / 10} 个十和 ${one} 个一，去掉 ${subOne ? one : ten} 还剩 ${ans}。`,
    };
  }

  // 几个十和几个一（例如 58 里面有 5 个十和 8 个一）
  const tens = randInt(2, Math.min(9, maxTen - 1));
  const ones = randInt(1, 9);
  const num = tens * 10 + ones;
  const askNum = Math.random() < 0.5;
  if (askNum) {
    return {
      id: `m_n100_pv_n_${num}`,
      subject: 'math',
      category: 'num100',
      categoryLabel: '数的组成',
      type: 'numpad',
      prompt: `${tens} 个十和 ${ones} 个一组成的数是多少？`,
      speechText: `${tens}个十和${ones}个一组成的数是多少？`,
      answer: num,
      explanation: `十位上是 ${tens}，个位上是 ${ones}，合起来就是 ${num}！`,
    };
  }
  const wrongs = [
    `${ones}个十和${tens}个一`,
    `${tens}个十和${Math.max(1, (ones + 2) % 9)}个一`,
    `${Math.max(1, tens - 1)}个十和${ones}个一`,
  ];
  const correctTxt = `${tens}个十和${ones}个一`;
  const opts = Array.from(new Set([correctTxt, ...wrongs])).slice(0, 4);
  return {
    id: `m_n100_pv_c_${num}`,
    subject: 'math',
    category: 'num100',
    categoryLabel: '数的组成',
    type: 'choice',
    prompt: `${num} 里面有几个十和几个一？`,
    speechText: `${num}里面有几个十和几个一？`,
    options: opts,
    answer: correctTxt,
    explanation: `${num} 的十位是 ${tens}、个位是 ${ones}，所以里面有 ${tens} 个十和 ${ones} 个一。`,
  };
}

// ==================== 4. 比大小（> = <） ====================
function genCompare(maxNum) {
  const cap = Math.max(10, maxNum);
  const mode = pick(['num_num', 'expr_num', 'expr_expr']);

  let leftExpr = '';
  let rightExpr = '';
  let leftVal = 0;
  let rightVal = 0;

  if (mode === 'num_num') {
    leftVal = randInt(1, cap);
    rightVal = Math.random() < 0.25 ? leftVal : randInt(1, cap);
    leftExpr = String(leftVal);
    rightExpr = String(rightVal);
  } else if (mode === 'expr_num') {
    const isAdd = Math.random() < 0.55;
    if (isAdd) {
      const a = randInt(2, Math.max(4, Math.floor(cap * 0.6)));
      const b = randInt(1, Math.max(2, cap - a));
      leftVal = a + b;
      leftExpr = `${a} + ${b}`;
    } else {
      const a = randInt(5, cap);
      const b = randInt(1, a - 1);
      leftVal = a - b;
      leftExpr = `${a} - ${b}`;
    }
    const delta = pick([-3, -2, -1, 0, 0, 1, 2, 3]);
    rightVal = Math.max(0, leftVal + delta);
    rightExpr = String(rightVal);
  } else {
    // 算式 vs 算式（如 11 + 4 ○ 18 - 2）
    const a1 = randInt(3, Math.max(5, Math.floor(cap * 0.65)));
    const b1 = randInt(1, Math.max(2, cap - a1));
    leftVal = a1 + b1;
    leftExpr = `${a1} + ${b1}`;

    const a2 = randInt(Math.max(6, Math.min(cap, leftVal + 2)), cap);
    const b2 = randInt(1, Math.max(1, a2 - Math.max(1, leftVal - 2)));
    rightVal = a2 - b2;
    rightExpr = `${a2} - ${b2}`;
  }

  const ans = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';
  const word = ans === '>' ? '大于' : ans === '<' ? '小于' : '等于';
  return {
    id: `m_cmp_${leftExpr}_${rightExpr}`.replace(/\s+/g, ''),
    subject: 'math',
    category: 'compare',
    categoryLabel: '比大小',
    type: 'compare',
    prompt: '比一比，圆圈里应该填哪个符号？',
    leftExpr,
    rightExpr,
    speechText: `比大小：左边是${leftExpr}，右边是${rightExpr}，应该填大于、等于还是小于？`,
    answer: ans,
    explanation: `左边得 ${leftVal}，右边得 ${rightVal}，${leftVal} ${word} ${rightVal}，所以填 “${ans}”！（大嘴永远朝向大数哦）`,
  };
}

// ==================== 5. 找规律与缺数填空 & 顺序排列 ====================
function genPattern(maxNum) {
  const cap = Math.max(10, maxNum);
  const mode = pick(['seq_even', 'seq_odd', 'seq_down', 'seq_tens', 'order_asc', 'order_desc']);

  if (mode === 'seq_even') {
    const start = pick([2, 4]);
    const seq = [start, start + 2, start + 4, start + 6, start + 8];
    const hole = pick([2, 3, 4]);
    const ans = seq[hole];
    const parts = [];
    seq.forEach((n, i) => {
      if (i > 0) parts.push(' , ');
      parts.push(i === hole ? '__' : String(n));
    });
    return {
      id: `m_pat_even_${start}_${hole}`,
      subject: 'math',
      category: 'pattern',
      categoryLabel: '找规律填空',
      type: 'fill_blank',
      blankMode: 'numpad',
      prompt: '找找规律，空里应该填几？',
      blankParts: parts,
      speechText: `找规律填空：${seq.map((n, i) => (i === hole ? '多少' : n)).join('，')}。`,
      answer: ans,
      explanation: `每次都加 2（两个两个地数）：${seq.join('、')}，所以空里填 ${ans}！`,
    };
  }

  if (mode === 'seq_odd') {
    const start = pick([1, 3]);
    const seq = [start, start + 2, start + 4, start + 6, start + 8];
    const hole = pick([3, 4]);
    const ans = seq[hole];
    const parts = [];
    seq.forEach((n, i) => {
      if (i > 0) parts.push(' , ');
      parts.push(i === hole ? '__' : String(n));
    });
    return {
      id: `m_pat_odd_${start}_${hole}`,
      subject: 'math',
      category: 'pattern',
      categoryLabel: '找规律填空',
      type: 'fill_blank',
      blankMode: 'numpad',
      prompt: '找找规律，空里应该填几？',
      blankParts: parts,
      speechText: `找规律填空：${seq.map((n, i) => (i === hole ? '多少' : n)).join('，')}。`,
      answer: ans,
      explanation: `每次都加 2（单数排队）：${seq.join('、')}，所以空里填 ${ans}！`,
    };
  }

  if (mode === 'seq_down') {
    const top = randInt(8, Math.min(20, cap));
    const seq = [top, top - 1, top - 2, top - 3, top - 4];
    const hole = pick([2, 3]);
    const ans = seq[hole];
    const parts = [];
    seq.forEach((n, i) => {
      if (i > 0) parts.push(' , ');
      parts.push(i === hole ? '__' : String(n));
    });
    return {
      id: `m_pat_down_${top}_${hole}`,
      subject: 'math',
      category: 'pattern',
      categoryLabel: '倒数规律',
      type: 'fill_blank',
      blankMode: 'numpad',
      prompt: '倒着数一数，空里应该填几？',
      blankParts: parts,
      speechText: `找规律倒着数：${seq.map((n, i) => (i === hole ? '多少' : n)).join('，')}。`,
      answer: ans,
      explanation: `一个一个倒着数（每次减 1）：${seq.join('、')}，所以填 ${ans}！`,
    };
  }

  if (mode === 'seq_tens') {
    const seq = [10, 20, 30, 40, 50];
    const hole = pick([2, 3, 4]);
    const ans = seq[hole];
    const parts = [];
    seq.forEach((n, i) => {
      if (i > 0) parts.push(' , ');
      parts.push(i === hole ? '__' : String(n));
    });
    return {
      id: `m_pat_tens_${hole}`,
      subject: 'math',
      category: 'pattern',
      categoryLabel: '整十数规律',
      type: 'fill_blank',
      blankMode: 'numpad',
      prompt: '十个十个地数，空里填几？',
      blankParts: parts,
      speechText: `十个十个地数：${seq.map((n, i) => (i === hole ? '多少' : n)).join('，')}。`,
      answer: ans,
      explanation: `每次加 10：10、20、30、40、50，所以空里填 ${ans}！`,
    };
  }

  // 顺序排列：4 个不重复数字从小到大或从大到小排队
  const set = new Set();
  while (set.size < 4) {
    set.add(randInt(1, cap));
  }
  const asc = mode === 'order_asc';
  const sorted = Array.from(set).sort((a, b) => (asc ? a - b : b - a)).map(String);
  return {
    id: `m_pat_ord_${asc ? 'a' : 'd'}_${sorted.join('_')}`,
    subject: 'math',
    category: 'pattern',
    categoryLabel: '数字排排队',
    type: 'order',
    prompt: asc ? '把数字按【从小到大】的顺序排排队！' : '把数字按【从大到小】的顺序排排队！',
    subPrompt: '依次点击下方数字卡片，点上方可撤回',
    speechText: asc ? '请把下面的数字按从小到大的顺序排排队。' : '请把下面的数字按从大到小的顺序排排队。',
    orderItems: sorted,
    explanation: `${asc ? '从小到大' : '从大到小'}的顺序是：${sorted.join(asc ? ' < ' : ' > ')}。`,
  };
}

// ==================== 6. 看图数数与生活应用题 ====================
const CLASSIC_WORD_PROBLEMS = [
  {
    id: 'm_wp_birds',
    subject: 'math',
    category: 'word_visual',
    categoryLabel: '看图应用题',
    type: 'visual_count',
    prompt: '树上有 8 只小鸟，飞走了 3 只，还剩几只？',
    speechText: '树上有8只小鸟，飞走了3只，还剩几只？',
    visual: {
      groups: [
        { icon: '🐦', count: 5, label: '留在树上' },
        { icon: '🐦', count: 3, away: true, label: '飞走3只' },
      ],
      caption: '原来一共 8 只，划掉飞走的 3 只',
    },
    answer: 5,
    explanation: '求“还剩几只”用减法：8 - 3 = 5（只）。',
  },
  {
    id: 'm_wp_candy',
    subject: 'math',
    category: 'word_visual',
    categoryLabel: '看图应用题',
    type: 'visual_count',
    prompt: '小明有 6 颗糖，妈妈又给了 7 颗，一共有几颗？',
    speechText: '小明有6颗糖，妈妈又给了7颗，一共有几颗？',
    visual: {
      groups: [
        { icon: '🍬', count: 6, label: '小明6颗' },
        { icon: '🍬', count: 7, label: '妈妈给7颗' },
      ],
      operator: '+',
      caption: '合起来数一数一共有多少颗糖',
    },
    answer: 13,
    explanation: '求“一共有几颗”用加法：6 + 7 = 13（颗），用凑十法：6 + 4 = 10，10 + 3 = 13！',
  },
  {
    id: 'm_wp_queue',
    subject: 'math',
    category: 'word_visual',
    categoryLabel: '排队应用题',
    type: 'visual_count',
    prompt: '排队做操，小红前面有 4 人，后面有 5 人，这一队一共有几人？',
    speechText: '排队做操，小红前面有4人，后面有5人，这一队一共有几人？别忘了加上小红自己哦！',
    visual: {
      groups: [
        { icon: '🧒', count: 4, label: '前面4人' },
        { icon: '👧', count: 1, label: '小红' },
        { icon: '🧒', count: 5, label: '后面5人' },
      ],
      caption: '前面4人 + 小红自己1人 + 后面5人',
    },
    answer: 10,
    explanation: '排队问题别忘算上自己！4 + 1 + 5 = 10（人）。',
  },
];

function genVisualWord(maxNum) {
  // 45% 概率出经典必考题（在范围内）
  if (Math.random() < 0.45) {
    const allowed = CLASSIC_WORD_PROBLEMS.filter((q) => q.answer <= Math.max(13, maxNum));
    if (allowed.length > 0) {
      return JSON.parse(JSON.stringify(pick(allowed)));
    }
  }

  const themes = [
    { icon: '🍎', name: '苹果', unit: '个' },
    { icon: '🍓', name: '草莓', unit: '颗' },
    { icon: '⭐', name: '星星', unit: '颗' },
    { icon: '🐥', name: '小鸡', unit: '只' },
    { icon: '🎈', name: '气球', unit: '个' },
    { icon: '🚗', name: '小汽车', unit: '辆' },
  ];
  const item = pick(themes);
  const kind = pick(['count_add', 'count_sub']);

  if (kind === 'count_add') {
    const maxPart = maxNum <= 10 ? 5 : 8;
    const a = randInt(2, maxPart);
    const b = randInt(2, Math.min(maxPart, maxNum - a));
    return {
      id: `m_vis_add_${item.name}_${a}_${b}`,
      subject: 'math',
      category: 'word_visual',
      categoryLabel: '看图列式',
      type: 'visual_count',
      prompt: `左边有 ${a} ${item.unit}${item.name}，右边有 ${b} ${item.unit}，一共有多少${item.unit}？`,
      speechText: `看图数一数：左边有${a}${item.unit}${item.name}，右边有${b}${item.unit}，一共有多少${item.unit}？`,
      visual: {
        groups: [
          { icon: item.icon, count: a, label: `左边${a}${item.unit}` },
          { icon: item.icon, count: b, label: `右边${b}${item.unit}` },
        ],
        operator: '+',
        caption: `合起来列式：${a} + ${b} = ?`,
      },
      answer: a + b,
      explanation: `把左边和右边合起来用加法：${a} + ${b} = ${a + b}（${item.unit}）。`,
    };
  }

  const total = randInt(5, Math.min(12, maxNum));
  const away = randInt(2, total - 2);
  const left = total - away;
  return {
    id: `m_vis_sub_${item.name}_${total}_${away}`,
    subject: 'math',
    category: 'word_visual',
    categoryLabel: '看图减法',
    type: 'visual_count',
    prompt: `原来有 ${total} ${item.unit}${item.name}，拿走了 ${away} ${item.unit}，还剩几${item.unit}？`,
    speechText: `原来有${total}${item.unit}${item.name}，拿走了${away}${item.unit}，还剩几${item.unit}？`,
    visual: {
      groups: [
        { icon: item.icon, count: left, label: '剩下的' },
        { icon: item.icon, count: away, away: true, label: `拿走${away}${item.unit}` },
      ],
      caption: `一共 ${total} ${item.unit}，划掉拿走的 ${away} ${item.unit}`,
    },
    answer: left,
    explanation: `拿走就是变少了，用减法：${total} - ${away} = ${left}（${item.unit}）。`,
  };
}

/**
 * 统一数学出题入口
 * @param {string} topic 'all' | 'add10' | 'add20' | 'num100' | 'compare' | 'pattern' | 'word_visual'
 * @param {number} mathMaxNumber 家长后台设置的数学最大数字（10 / 20 / 50 / 100）
 */
export function getMathQuestion(topic = 'all', mathMaxNumber = 20) {
  let chosenTopic = topic;
  if (topic === 'all') {
    const pool = ['add10', 'compare', 'pattern', 'word_visual'];
    if (mathMaxNumber >= 20) pool.push('add20', 'add20');
    if (mathMaxNumber >= 50) pool.push('num100');
    chosenTopic = pick(pool);
  }

  switch (chosenTopic) {
    case 'add10':
      return genAdd10();
    case 'add20':
      return genAdd20(Math.max(20, mathMaxNumber));
    case 'num100':
      return genNum100(mathMaxNumber);
    case 'compare':
      return genCompare(mathMaxNumber);
    case 'pattern':
      return genPattern(mathMaxNumber);
    case 'word_visual':
      return genVisualWord(mathMaxNumber);
    default:
      return genAdd10();
  }
}
