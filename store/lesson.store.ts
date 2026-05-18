/**
 * store/lesson.store.ts
 * 当天 lesson 数据
 *
 * Sprint 0:从 `lesson-fetch` 云函数拉,缓存 24h。
 */
import { observable, action } from 'mobx-miniprogram';

export type ModuleKey = 'warmup' | 'video' | 'dictation' | 'chat' | 'shadow' | 'wrap';

export interface DictationSentence {
  id: string;
  english: string;
  chinese: string;
  meaning_groups: string[];
  audio_url?: string;
  audio_slow_url?: string;
}

export interface ChatScenario {
  scene: string;
  task: string;
  mira_intro_en: string;
  mira_intro_zh: string;
  system_prompt?: string;
  fallback_responses?: string[];
}

export interface RetellSentence {
  id: string;
  english: string;
  chinese: string;
  audio_url?: string;
  wpm_target?: number;
}

export interface Chunk {
  id: string;
  english: string;
  chinese: string;
  audio_url?: string;
}

export interface Lesson {
  id: string;          // `${unit}-${day}`
  unit: number;
  day: number;
  title: string;
  intro_en: string;
  intro_zh: string;
  video_id?: string;
  dictation_sentences: DictationSentence[];
  chat_scenario: ChatScenario;
  retell_sentences: RetellSentence[];
  new_chunks: Chunk[];
}

interface LessonStore {
  current: Lesson | null;
  loading: boolean;
  setLesson(lesson: Lesson): void;
  setLoading(loading: boolean): void;
}

export const lessonStore: LessonStore = observable({
  current: null as Lesson | null,
  loading: false,

  setLesson: action(function (this: LessonStore, lesson: Lesson) {
    this.current = lesson;
    this.loading = false;
    try {
      wx.setStorageSync(`lesson_${lesson.id}`, {
        lesson,
        cachedAt: Date.now(),
      });
    } catch (err) {
      console.warn('[lessonStore] persist failed', err);
    }
  }),

  setLoading: action(function (this: LessonStore, loading: boolean) {
    this.loading = loading;
  }),
});

const CACHE_TTL = 24 * 60 * 60 * 1000;

export function readLessonCache(id: string): Lesson | null {
  try {
    const cached = wx.getStorageSync<{ lesson: Lesson; cachedAt: number }>(`lesson_${id}`);
    if (!cached) return null;
    if (Date.now() - cached.cachedAt > CACHE_TTL) return null;
    return cached.lesson;
  } catch {
    return null;
  }
}
