/**
 * store/chunk.store.ts
 * 词块库摘要(只存 id + due 时间,完整内容按需懒加载)
 */
import { observable, action } from 'mobx-miniprogram';

export interface ChunkStateLite {
  id: string;
  next_review_at: number;
  status: 'new' | 'learning' | 'review';
}

interface ChunkStore {
  states: ChunkStateLite[];
  setStates(states: ChunkStateLite[]): void;
  dueCount(now?: number): number;
}

export const chunkStore: ChunkStore = observable({
  states: [] as ChunkStateLite[],

  setStates: action(function (this: ChunkStore, states: ChunkStateLite[]) {
    this.states = states;
  }),

  dueCount(this: ChunkStore, now: number = Date.now()): number {
    return this.states.filter((s: ChunkStateLite) => s.next_review_at <= now).length;
  },
});
