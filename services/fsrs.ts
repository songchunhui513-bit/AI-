/**
 * services/fsrs.ts · FSRS 间隔重复调度服务
 *
 * 采用简化版 FSRS 算法，核心设计:
 * - 三档评分: Again(1) / Hard(2) / Good(3)
 * - 四级状态: new → learning → review → relearning
 * - 客户端计算，服务器端持久化
 *
 * 不引入 ts-fsrs 库（体积大），本地实现核心公式。
 */

/** 卡片状态 */
export type CardState = 'new' | 'learning' | 'review' | 'relearning';

/** 用户评分 */
export type Rating = 1 | 2 | 3; // Again / Hard / Good

/** 单条词块/句子的复习记录 */
export interface Card {
  id: string;
  state: CardState;
  /** 当前阶段(learning/relearning 用)，0-based */
  step: number;
  /** 间隔(天)，review 状态下有意义 */
  interval: number;
  /** 下次复习时间戳 */
  due: number;
  /** 连续正确次数 */
  reps: number;
  /** 累计困难次数(Again 计数) */
  lapses: number;
}

/** 调度结果 */
export interface ScheduleResult {
  card: Card;
  /** 距离下次复习的倒计时文本 */
  nextLabel: string;
}

// ─── 简化 FSRS 参数 ──────────────────────────────────────────────

/** learning 阶段间隔(分钟) */
const LEARNING_STEPS_MIN = [1, 10]; // 第1步1分钟，第2步10分钟

/** relearning 阶段间隔(分钟) */
const RELEARNING_STEPS_MIN = [1, 10];

/** Hard 乘数 */
const HARD_MULT = 1.5;

/** Good 乘数 */
const GOOD_MULT = 2.5;

/** 最小 review 间隔(天) */
const MIN_INTERVAL = 1;

/** 最大 review 间隔(天) */
const MAX_INTERVAL = 365;

// ─── 核心调度函数 ────────────────────────────────────────────────

/**
 * 根据评分调度卡片
 *
 * @param card   当前卡片状态
 * @param rating 用户评分 1=Again, 2=Hard, 3=Good
 * @param now    当前时间戳（默认 Date.now()）
 */
export function schedule(card: Card, rating: Rating, now: number = Date.now()): ScheduleResult {
  const next = { ...card };

  switch (card.state) {
    case 'new':
      handleNew(next, rating, now);
      break;
    case 'learning':
      handleLearning(next, rating, now);
      break;
    case 'review':
      handleReview(next, rating, now);
      break;
    case 'relearning':
      handleRelearning(next, rating, now);
      break;
  }

  return {
    card: next,
    nextLabel: formatDue(next.due - now),
  };
}

function handleNew(card: Card, rating: Rating, now: number): void {
  card.reps = 1;

  if (rating === 1) {
    // Again: 进入 learning 第一步，1分钟后
    card.state = 'learning';
    card.step = 0;
    card.due = now + LEARNING_STEPS_MIN[0] * 60_000;
  } else if (rating === 2) {
    // Hard: 进入 learning 第二步，10分钟后
    card.state = 'learning';
    card.step = 1;
    card.due = now + LEARNING_STEPS_MIN[1] * 60_000;
  } else {
    // Good: 直接毕业，1天后
    card.state = 'review';
    card.step = 0;
    card.interval = MIN_INTERVAL;
    card.due = now + MIN_INTERVAL * 24 * 60 * 60_000;
  }
}

function handleLearning(card: Card, rating: Rating, now: number): void {
  if (rating === 1) {
    // Again: 退回第一步
    card.step = 0;
    card.lapses += 1;
    card.due = now + LEARNING_STEPS_MIN[0] * 60_000;
    return;
  }

  const steps = LEARNING_STEPS_MIN;
  const nextStep = card.step + 1;

  if (nextStep >= steps.length) {
    // 毕业 → review
    card.state = 'review';
    card.step = 0;
    card.interval = MIN_INTERVAL;
    card.due = now + MIN_INTERVAL * 24 * 60 * 60_000;
  } else {
    // 继续 learning
    card.step = nextStep;
    card.due = now + steps[nextStep] * 60_000;
  }

  card.reps += 1;
}

function handleReview(card: Card, rating: Rating, now: number): void {
  if (rating === 1) {
    // Again: 进入 relearning
    card.state = 'relearning';
    card.step = 0;
    card.lapses += 1;
    card.interval = Math.max(MIN_INTERVAL, Math.round(card.interval * 0.5));
    card.due = now + RELEARNING_STEPS_MIN[0] * 60_000;
    return;
  }

  const mult = rating === 2 ? HARD_MULT : GOOD_MULT;
  card.interval = clampInterval(card.interval * mult);
  card.due = now + card.interval * 24 * 60 * 60_000;
  card.reps += 1;
}

function handleRelearning(card: Card, rating: Rating, now: number): void {
  if (rating === 1) {
    // Again: 退回 relearning 第一步
    card.step = 0;
    card.lapses += 1;
    card.due = now + RELEARNING_STEPS_MIN[0] * 60_000;
    return;
  }

  const steps = RELEARNING_STEPS_MIN;
  const nextStep = card.step + 1;

  if (nextStep >= steps.length) {
    // 回到 review
    card.state = 'review';
    card.step = 0;
    card.interval = clampInterval(card.interval);
    card.due = now + card.interval * 24 * 60 * 60_000;
  } else {
    card.step = nextStep;
    card.due = now + steps[nextStep] * 60_000;
  }
}

function clampInterval(days: number): number {
  return Math.max(MIN_INTERVAL, Math.min(MAX_INTERVAL, Math.round(days)));
}

/**
 * 格式化「距离下次复习」的文本
 */
function formatDue(ms: number): string {
  if (ms <= 0) return '现在';
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return `${min} 分钟后`;
  const hr = Math.ceil(min / 60);
  if (hr < 24) return `${hr} 小时后`;
  const day = Math.ceil(hr / 24);
  if (day < 30) return `${day} 天后`;
  const month = Math.ceil(day / 30);
  return `${month} 个月后`;
}

// ─── 批量操作 ────────────────────────────────────────────────────

/**
 * 批量调度一组卡片，返回需更新项
 */
export function scheduleBatch(
  cards: Card[],
  ratings: Record<string, Rating>,
  now?: number,
): ScheduleResult[] {
  return cards
    .filter((c) => ratings[c.id] !== undefined)
    .map((c) => schedule(c, ratings[c.id], now));
}

/**
 * 筛选到期卡片
 */
export function filterDue(cards: Card[], now: number = Date.now()): Card[] {
  return cards.filter((c) => c.due <= now);
}

/**
 * 创建新卡片
 */
export function createCard(id: string, now: number = Date.now()): Card {
  return {
    id,
    state: 'new',
    step: 0,
    interval: 0,
    due: now,
    reps: 0,
    lapses: 0,
  };
}

// ─── 云函数接口 ──────────────────────────────────────────────────

/**
 * 提交复习结果到云端（chunk-review 云函数）
 */
export async function submitReview(
  ratings: Record<string, Rating>,
): Promise<{ ok: boolean; updated: number }> {
  const res = await wx.cloud.callFunction({
    name: 'chunk-review',
    data: { ratings },
  });
  return res.result as { ok: boolean; updated: number };
}

/**
 * 拉取用户全部卡片状态
 */
export async function fetchCards(): Promise<Card[]> {
  const res = await wx.cloud.callFunction({
    name: 'chunk-review',
    data: { action: 'fetch' },
  });
  return (res.result as { cards: Card[] }).cards ?? [];
}
