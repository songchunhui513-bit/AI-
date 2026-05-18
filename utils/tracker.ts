/**
 * utils/tracker.ts · 埋点上报(骨架)
 * Sprint 0:仅 console;后续接云函数。
 */

export type TrackerEvent =
  | 'page_view'
  | 'module_start'
  | 'module_done'
  | 'dictation_attempt'
  | 'chat_turn'
  | 'shadow_attempt'
  | 'chunk_review'
  | 'error';

interface Context {
  [key: string]: string | number | boolean | null | undefined;
}

export const tracker = {
  event(name: TrackerEvent, ctx: Context = {}) {
    console.log('[track]', name, ctx);
  },

  error(code: string, ctx: Context = {}) {
    console.warn('[track:error]', code, ctx);
  },
};
