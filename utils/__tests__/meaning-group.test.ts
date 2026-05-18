/**
 * utils/__tests__/meaning-group.test.ts
 * 意群匹配算法的单元测试。
 */
import { normalize, levenshtein, match } from '../meaning-group';

describe('normalize', () => {
  it('lowercases and trims', () => {
    expect(normalize('  HELLO World  ')).toBe('hello world');
  });

  it('expands common contractions', () => {
    expect(normalize("I'm Sarah")).toBe('i am sarah');
    expect(normalize("I'll be here")).toBe('i will be here');
    expect(normalize("can't go")).toBe('cannot go');
  });

  it('strips punctuation but keeps apostrophes within words', () => {
    expect(normalize('Hello, world!')).toBe('hello world');
  });
});

describe('levenshtein', () => {
  it('returns 0 for identical strings', () => {
    expect(levenshtein('abc', 'abc')).toBe(0);
  });

  it('counts a single character substitution as 1', () => {
    expect(levenshtein('abc', 'abd')).toBe(1);
  });

  it('counts insertion/deletion as 1 each', () => {
    expect(levenshtein('abc', 'ab')).toBe(1);
    expect(levenshtein('ab', 'abc')).toBe(1);
  });

  it('handles empty inputs', () => {
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('abc', '')).toBe(3);
    expect(levenshtein('', '')).toBe(0);
  });
});

describe('match', () => {
  // 来自 docs/04-content/U1-day-by-day.md Day 1 第 4 句
  const groups = ["I'll be here", 'for six months'];

  it('passes when user input matches all groups', () => {
    const result = match("I'll be here for six months", groups);
    expect(result.passed).toBe(true);
    expect(result.passedCount).toBe(2);
    expect(result.accuracy).toBe(1);
  });

  it('tolerates a single character typo', () => {
    const result = match("I'll be heer for six months", groups);
    expect(result.passed).toBe(true);
  });

  it('marks missing group as failed', () => {
    const result = match("I'll be here", groups);
    expect(result.passed).toBe(false);
    expect(result.groups[1].ok).toBe(false);
  });

  it('handles long-form dictation (Day 1 sentence 5)', () => {
    const longGroups = ['A hotel first', "Then I'll find", 'an apartment'];
    const r = match("A hotel first. Then I'll find an apartment.", longGroups);
    expect(r.passed).toBe(true);
  });

  it('returns accuracy between 0 and 1', () => {
    const r = match('random words here', groups);
    expect(r.accuracy).toBeGreaterThanOrEqual(0);
    expect(r.accuracy).toBeLessThanOrEqual(1);
  });
});
