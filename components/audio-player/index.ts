/**
 * components/audio-player/index.ts
 *
 * 通用音频播放器组件
 */

import * as audio from '../../utils/audio';

const ctrlMap = new WeakMap<any, audio.AudioController | null>();

Component({
  properties: {
    src: { type: String, value: '' },
    rate: { type: Number, value: 1.0 },
    autoplay: { type: Boolean, value: false },
  },

  data: {
    playing: false,
    currentTime: 0,
    duration: 0,
  },

  lifetimes: {
    detached() {
      const ctrl = ctrlMap.get(this);
      if (ctrl) ctrl.destroy();
      ctrlMap.delete(this);
    },
  },

  methods: {
    onTap() {
      const { src, rate } = this.data;
      if (!src) return;

      let ctrl = ctrlMap.get(this);
      if (ctrl?.playing) {
        ctrl.pause();
        this.setData({ playing: false });
        return;
      }

      if (ctrl) ctrl.destroy();

      ctrl = audio.play(
        src,
        {
          onPlay: () => {
            this.setData({ playing: true });
            this.triggerEvent('play');
          },
          onEnded: () => {
            this.setData({ playing: false });
            this.triggerEvent('ended');
          },
          onError: (err) => {
            this.setData({ playing: false });
            this.triggerEvent('error', err);
          },
          onTimeUpdate: (t, d) => {
            this.setData({ currentTime: t, duration: d });
          },
        },
        { rate, loop: false },
      );
      ctrlMap.set(this, ctrl);
    },
  },
});
