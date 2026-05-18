/**
 * utils/recorder.ts · 录音封装
 *
 * 基于 wx.getRecorderManager()，提供 Promise 风格 API。
 */

export interface RecorderOptions {
  duration?: number;
  sampleRate?: 8000 | 11025 | 12000 | 16000 | 22050 | 24000 | 32000 | 44100 | 48000;
  numberOfChannels?: 1 | 2;
  encodeBitRate?: number;
  format?: 'mp3' | 'aac' | 'wav';
}

export interface RecorderResult {
  tempFilePath: string;
  duration: number;
  fileSize: number;
}

type RecorderState = 'idle' | 'recording' | 'stopping';

let _mgr: WechatMiniprogram.RecorderManager | null = null;
let _state: RecorderState = 'idle';
let _timer: ReturnType<typeof setTimeout> | null = null;

function getMgr(): WechatMiniprogram.RecorderManager {
  if (!_mgr) _mgr = wx.getRecorderManager();
  return _mgr;
}

function clearAutoStop(): void {
  if (_timer) {
    clearTimeout(_timer);
    _timer = null;
  }
}

function asAny(mgr: WechatMiniprogram.RecorderManager): any {
  return mgr as any;
}

export function authorizeRecord(): Promise<void> {
  return new Promise((resolve, reject) => {
    wx.getSetting({
      success: (res) => {
        if (res.authSetting['scope.record']) {
          resolve();
          return;
        }
        wx.authorize({
          scope: 'scope.record',
          success: () => resolve(),
          fail: (err) => reject(new Error(`录音权限被拒绝: ${err.errMsg}`)),
        });
      },
      fail: (err) => reject(new Error(`获取权限设置失败: ${err.errMsg}`)),
    });
  });
}

export function start(opts: RecorderOptions = {}): Promise<RecorderResult> {
  if (_state === 'recording') {
    return Promise.reject(new Error('录音中，请先调用 stop() 或 cancel()'));
  }

  const mgr = getMgr();
  const duration = opts.duration ?? 30000;

  return new Promise((resolve, reject) => {
    const onError = (err: WechatMiniprogram.GeneralCallbackResult) => {
      cleanup();
      reject(new Error(`录音错误: ${err.errMsg}`));
    };

    const onStop = (res: WechatMiniprogram.OnStopListenerResult) => {
      cleanup();
      if (_state === 'stopping') {
        _state = 'idle';
        resolve({
          tempFilePath: res.tempFilePath,
          duration: res.duration,
          fileSize: res.fileSize,
        });
      }
    };

    const cleanup = () => {
      asAny(mgr).offError(onError);
      asAny(mgr).offStop(onStop);
      clearAutoStop();
    };

    mgr.onError(onError);
    mgr.onStop(onStop);

    mgr.start({
      duration,
      sampleRate: (opts.sampleRate ?? 16000) as any,
      numberOfChannels: (opts.numberOfChannels ?? 1) as any,
      encodeBitRate: opts.encodeBitRate ?? 48000,
      format: opts.format ?? 'mp3',
    });

    _state = 'recording';

    _timer = setTimeout(() => {
      if (_state === 'recording') stop();
    }, duration + 500);
  });
}

export function stop(): void {
  if (_state !== 'recording') return;
  _state = 'stopping';
  getMgr().stop();
}

export function cancel(): void {
  if (_state !== 'recording') return;
  clearAutoStop();
  _state = 'idle';
  getMgr().stop();
}

export function isRecording(): boolean {
  return _state === 'recording';
}

export function onStart(cb: () => void): () => void {
  getMgr().onStart(cb);
  return () => asAny(getMgr()).offStart(cb);
}

export function onPause(cb: () => void): () => void {
  getMgr().onPause(cb);
  return () => asAny(getMgr()).offPause(cb);
}
