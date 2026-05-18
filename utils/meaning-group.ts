/**
 * utils/meaning-group.ts · 意群匹配算法
 *
 * 输入:用户输入字符串 + 标准答案的意群切分
 * 输出:每个意群的 ✓/✗ + 错误位置
 *
 * 算法:
 * 1. 输入归一化:去标点 → 小写 → 缩写展开 (I'm → i am, can't → can not, etc.)
 * 2. 按意群顺序对齐输入字符串(贪心:从左到右匹配,允许 1 个字符差)
 * 3. Levenshtein 距离 / 块长度,容差 = 0.2(20%)
 *
 * 性能:< 50ms,纯本地。
 */

export interface GroupResult {
  group: string;            // 原始意群
  matched: string;          // 用户输入中对应该意群的实际片段
  ok: boolean;              // 是否通过(distance / len <= tol)
  distance: number;         // Levenshtein 距离
}

export interface MatchResult {
  groups: GroupResult[];
  passed: boolean;          // 全部意群通过
  passedCount: number;
  accuracy: number;         // 0-1
}

const TOLERANCE = 0.2;      // 每个意群允许 20% 字符差

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bi['’]m\b/gi, 'i am'],
  [/\bcan['’]t\b/gi, 'cannot'],
  [/\bwon['’]t\b/gi, 'will not'],
  [/\b(\w+)n['’]t\b/gi, '$1 not'],          // didn't / shouldn't / aren't ...(撇号必需)
  [/\b(\w+)['’]ll\b/gi, '$1 will'],
  [/\b(\w+)['’]re\b/gi, '$1 are'],
  [/\b(\w+)['’]ve\b/gi, '$1 have'],
  [/\b(\w+)['’]d\b/gi, '$1 would'],
  [/\b(\w+)['’]s\b/gi, '$1 is'],            // 简化:'s → is(撇号必需,避免误伤 his/this 等)
];

/**
 * 归一化:小写 + 缩写展开 + 去标点 + 折叠空白
 */
export function normalize(s: string): string {
  let out = s.toLowerCase().trim();
  for (const [re, rep] of CONTRACTIONS) {
    out = out.replace(re, rep);
  }
  out = out.replace(/[^\w\s']/g, ' ');   // 标点变空格
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}

/**
 * Levenshtein 距离(动态规划,空间 O(min(m, n)))
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  // 让 a 是较短的
  if (a.length > b.length) [a, b] = [b, a];

  let prev = new Array(a.length + 1).fill(0).map((_, i) => i);
  let curr = new Array(a.length + 1).fill(0);

  for (let j = 1; j <= b.length; j++) {
    curr[0] = j;
    for (let i = 1; i <= a.length; i++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[i] = Math.min(
        curr[i - 1] + 1,
        prev[i] + 1,
        prev[i - 1] + cost,
      );
    }
    [prev, curr] = [curr, prev];
  }
  return prev[a.length];
}

/**
 * 主匹配函数
 *
 * 策略:
 * - 把用户输入归一化后拆词
 * - 每个意群也归一化拆词
 * - 贪心:从用户输入头开始,尽量匹配第一个意群(取连续 N 个词,N=意群词数 ±1)
 * - 用 Levenshtein 距离 / 意群长度 作为容差判定
 */
export function match(input: string, groups: string[]): MatchResult {
  const userNorm = normalize(input);
  const userWords = userNorm.length > 0 ? userNorm.split(' ') : [];
  const groupNorms = groups.map(normalize);

  const results: GroupResult[] = [];
  let cursor = 0;

  for (const g of groupNorms) {
    const gLen = g.length;
    const gWordCount = g.split(' ').length;

    // 候选窗口:[gWordCount - 1, gWordCount + 1]
    let bestMatch = '';
    let bestDist = Infinity;
    let bestEnd = cursor;
    for (const tryCount of [gWordCount, gWordCount + 1, Math.max(1, gWordCount - 1)]) {
      const slice = userWords.slice(cursor, cursor + tryCount).join(' ');
      if (slice.length === 0) continue;
      const d = levenshtein(slice, g);
      if (d < bestDist) {
        bestDist = d;
        bestMatch = slice;
        bestEnd = cursor + tryCount;
      }
    }

    const ok = bestDist / Math.max(1, gLen) <= TOLERANCE;
    results.push({
      group: g,
      matched: bestMatch,
      ok,
      distance: bestDist,
    });

    cursor = bestEnd;
  }

  const passedCount = results.filter((r) => r.ok).length;
  const accuracy = groups.length === 0 ? 1 : passedCount / groups.length;

  return {
    groups: results,
    passed: passedCount === groups.length,
    passedCount,
    accuracy,
  };
}
