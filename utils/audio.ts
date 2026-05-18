/**
 * utils/audio.ts · 音频播放器封装
 *
 * 基于 wx.createInnerAudioContext()，支持:
 * - cloud:// 与 https:// 双协议
 * - 倍速播放（0.5x - 2.0x）
 * - 播放进度查询
 * - 自动销毁防止内存泄漏
 */

export type AudioEvent = 'play' | 'pause' | 'stop' | 'ended' | 'error' | 'timeUpdate';

export interface AudioOptions {
  /** 播放速率 0.5-2.0，默认 1.0 */
  rate?: number;
  /** 是否循环，默认 false */
  loop?: boolean;
  /** 音量 0-1，默认 1 */
  volume?: number;
  /** 开始播放位置(s)，默认 0 */
  startTime?: number;
}

interface AudioCallbacks {
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onEnded?: () => void;
  onError?: (err: WechatMiniprogram.InnerAudioContextOnErrorCallbackResult) => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
}

/** 活跃的音频实例（用于全局管理，防止泄漏） */
const _players = new Set<WechatMiniprogram.InnerAudioContext>();

function createPlayer(): WechatMiniprogram.InnerAudioContext {
  const player = wx.createInnerAudioContext();
  _players.add(player);
  return player;
}

function destroyPlayer(player: WechatMiniprogram.InnerAudioContext): void {
  player.stop();
  player.destroy();
  _players.delete(player);
}

/**
 * 销毁所有活跃播放器（页面卸载时调用）
 */
export function destroyAll(): void {
  _players.forEach((p) => {
    try { p.stop(); p.destroy(); } catch { /* ignore */ }
  });
  _players.clear();
}

/**
 * 播放音频，返回控制器对象
 *
 * 使用方式:
 *   const ctrl = audio.play('cloud://xxx.mp3', {
 *     onTimeUpdate: (t, d) => setProgress(t / d),
 *     onEnded: () => console.log('done'),
 *   });
 *   ctrl.setRate(0.8);  // 慢速
 *   ctrl.pause();
 *   ctrl.seek(12.5);
 *   ctrl.destroy();     // 清理
 */
export function play(
  src: string,
  callbacks: AudioCallbacks = {},
  opts: AudioOptions = {},
) {
  const player = createPlayer();

  player.src = src;
  player.playbackRate = opts.rate ?? 1.0;
  player.loop = opts.loop ?? false;
  player.volume = opts.volume ?? 1;
  if (opts.startTime) player.seek(opts.startTime);

  if (callbacks.onPlay) player.onPlay(callbacks.onPlay);
  if (callbacks.onPause) player.onPause(callbacks.onPause);
  if (callbacks.onStop) player.onStop(callbacks.onStop);
  if (callbacks.onEnded) player.onEnded(callbacks.onEnded);
  if (callbacks.onError) player.onError(callbacks.onError);
  if (callbacks.onTimeUpdate) {
    player.onTimeUpdate(() => {
      callbacks.onTimeUpdate!(player.currentTime, player.duration);
    });
  }

  player.play();

  return {
    /** 暂停 */
    pause() { player.pause(); },
    /** 继续播放 */
    resume() { player.play(); },
    /** 停止（并重置到开头） */
    stop() { player.stop(); },
    /** 跳转到指定秒数 */
    seek(sec: number) { player.seek(sec); },
    /** 设置播放速率 */
    setRate(rate: number) { player.playbackRate = rate; },
    /** 当前播放时间(s) */
    get currentTime() { return player.currentTime; },
    /** 总时长(s)，未加载完成可能为 0 */
    get duration() { return player.duration; },
    /** 是否正在播放 */
    get playing() { return player.paused === false; },
    /** 销毁并清理 */
    destroy() { destroyPlayer(player); },
  };
}

export type AudioController = ReturnType<typeof play>;

/**
 * 预加载音频（仅获取 duration，不播放）
 */
export function preload(src: string): Promise<{ duration: number }> {
  return new Promise((resolve, reject) => {
    const player = createPlayer();
    player.src = src;

    const onCanPlay = () => {
      cleanup();
      resolve({ duration: player.duration });
      player.destroy();
      _players.delete(player);
    };

    const onError = (err: WechatMiniprogram.InnerAudioContextOnErrorCallbackResult) => {
      cleanup();
      reject(new Error(`音频加载失败: ${err.errMsg}`));
      player.destroy();
      _players.delete(player);
    };

    const cleanup = () => {
      player.offCanplay(onCanPlay);
      player.offError(onError);
    };

    player.onCanplay(onCanPlay);
    player.onError(onError);
  });
}
