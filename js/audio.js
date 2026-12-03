/* ============================================================
   奶娃大作战 · 声音引擎
   全部用 WebAudio 实时合成，没有任何外部音频文件。
   ============================================================ */

(function (global) {
  "use strict";

  var Sound = (function () {
    var ctx = null;
    var master = null;
    var bgmGain = null;
    var noiseBuffer = null;
    var enabled = true;
    var bgmStarted = false;
    var bgmTimer = null;
    var nextNoteTime = 0;
    var stepIndex = 0;

    // 轻轻的八音盒小旋律（原创，C 大调五声音阶）
    var MELODY = [
      72, 76, 79, 76, 69, 72, 76, 72,
      65, 69, 72, 69, 67, 71, 74, 79,
      72, 79, 84, 79, 76, 72, 69, 72,
      65, 69, 74, 69, 67, 74, 79, 74
    ];
    var BASS = [48, 45, 41, 43, 48, 45, 41, 43];

    try {
      if (global.localStorage.getItem("milkbaby-sound") === "off") enabled = false;
    } catch (err) {
      /* 隐私模式下忽略 */
    }

    function midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    function ensure() {
      if (ctx) {
        if (ctx.state === "suspended") ctx.resume();
        return ctx;
      }
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch (err) {
        return null;
      }
      master = ctx.createGain();
      master.gain.value = enabled ? 0.6 : 0;
      master.connect(ctx.destination);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.14;
      bgmGain.connect(master);

      // 预生成一段白噪声，用于打击感
      var len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      startBGM();
      return ctx;
    }

    function unlock() {
      ensure();
    }

    function isEnabled() {
      return enabled;
    }

    function setEnabled(next) {
      enabled = !!next;
      try {
        global.localStorage.setItem("milkbaby-sound", enabled ? "on" : "off");
      } catch (err) {
        /* ignore */
      }
      if (enabled) {
        ensure();
        if (master && ctx) {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(0.6, ctx.currentTime, 0.05);
        }
      } else if (master && ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      }
      return enabled;
    }

    function tone(opts) {
      if (!ctx || !enabled) return;
      var t0 = ctx.currentTime + (opts.delay || 0);
      var dur = opts.dur || 0.12;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      var peak = opts.vol == null ? 0.12 : opts.vol;

      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(opts.freq || 440, t0);
      if (opts.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.slideTo), t0 + dur);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + Math.min(0.015, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      var dest = opts.bgm ? bgmGain : master;
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }

    function noise(opts) {
      if (!ctx || !enabled || !noiseBuffer) return;
      var t0 = ctx.currentTime + (opts.delay || 0);
      var dur = opts.dur || 0.1;
      var src = ctx.createBufferSource();
      src.buffer = noiseBuffer;

      var filter = ctx.createBiquadFilter();
      filter.type = opts.filter || "lowpass";
      filter.frequency.setValueAtTime(opts.freq || 1200, t0);
      if (opts.sweepTo) filter.frequency.exponentialRampToValueAtTime(opts.sweepTo, t0 + dur);

      var gain = ctx.createGain();
      var peak = opts.vol == null ? 0.15 : opts.vol;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    /* -------------------- BGM -------------------- */
    function startBGM() {
      if (bgmStarted || !ctx) return;
      bgmStarted = true;
      nextNoteTime = ctx.currentTime + 0.15;
      bgmTimer = global.setInterval(scheduleBGM, 180);
    }

    function scheduleBGM() {
      if (!ctx) return;
      if (!enabled || ctx.state === "suspended") {
        nextNoteTime = ctx.currentTime + 0.2;
        return;
      }
      var stepDur = 0.23;
      while (nextNoteTime < ctx.currentTime + 0.5) {
        var i = stepIndex % MELODY.length;
        var note = MELODY[i];
        var when = nextNoteTime - ctx.currentTime;
        tone({
          freq: midiToFreq(note),
          dur: 0.34,
          type: "triangle",
          vol: 0.055,
          delay: when,
          bgm: true
        });
        // 高八度的轻亮音，像小铃铛
        if (i % 4 === 2) {
          tone({
            freq: midiToFreq(note + 12),
            dur: 0.22,
            type: "sine",
            vol: 0.02,
            delay: when,
            bgm: true
          });
        }
        if (i % 4 === 0) {
          tone({
            freq: midiToFreq(BASS[Math.floor(i / 4) % BASS.length]),
            dur: 0.7,
            type: "sine",
            vol: 0.075,
            delay: when,
            bgm: true
          });
        }
        nextNoteTime += stepDur;
        stepIndex++;
      }
    }

    /* -------------------- 音效 -------------------- */
    var sfx = {
      click: function () {
        tone({ freq: 660, dur: 0.06, type: "square", vol: 0.05, slideTo: 880 });
      },
      select: function () {
        tone({ freq: 620, dur: 0.08, type: "triangle", vol: 0.09 });
        tone({ freq: 930, dur: 0.12, type: "triangle", vol: 0.07, delay: 0.06 });
      },
      count: function () {
        tone({ freq: 520, dur: 0.1, type: "square", vol: 0.07 });
      },
      go: function () {
        tone({ freq: 660, dur: 0.12, type: "square", vol: 0.08 });
        tone({ freq: 880, dur: 0.18, type: "square", vol: 0.08, delay: 0.1 });
        tone({ freq: 1180, dur: 0.26, type: "triangle", vol: 0.09, delay: 0.2 });
      },
      jump: function () {
        tone({ freq: 300, dur: 0.16, type: "sine", vol: 0.075, slideTo: 680 });
      },
      airJump: function () {
        tone({ freq: 420, dur: 0.13, type: "sine", vol: 0.07, slideTo: 880 });
        tone({ freq: 660, dur: 0.12, type: "triangle", vol: 0.045, slideTo: 1180, delay: 0.04 });
      },
      dash: function () {
        noise({ dur: 0.18, vol: 0.075, freq: 500, sweepTo: 2400, filter: "bandpass" });
        tone({ freq: 240, dur: 0.12, type: "sine", vol: 0.05, slideTo: 520 });
      },
      land: function () {
        noise({ dur: 0.06, vol: 0.05, freq: 500 });
      },
      swing: function (step) {
        var heavy = step === 2;
        noise({
          dur: heavy ? 0.14 : 0.09,
          vol: heavy ? 0.065 : 0.045,
          freq: heavy ? 650 : 900,
          sweepTo: heavy ? 180 : 260,
          filter: "bandpass"
        });
        if (heavy) tone({ freq: 160, dur: 0.12, type: "triangle", vol: 0.04, slideTo: 90 });
      },
      hit: function (heavy) {
        noise({ dur: heavy ? 0.16 : 0.11, vol: heavy ? 0.24 : 0.2, freq: 1600, sweepTo: 220 });
        tone({ freq: heavy ? 130 : 170, dur: heavy ? 0.2 : 0.14, type: "square", vol: heavy ? 0.16 : 0.14, slideTo: 60 });
        tone({ freq: 330, dur: 0.07, type: "triangle", vol: 0.07, slideTo: 180 });
        if (heavy) {
          tone({ freq: 90, dur: 0.24, type: "sine", vol: 0.1, slideTo: 45, delay: 0.03 });
          noise({ dur: 0.1, vol: 0.06, freq: 320, filter: "lowpass", delay: 0.02 });
        }
      },
      hurt: function () {
        tone({ freq: 420, dur: 0.18, type: "triangle", vol: 0.09, slideTo: 180 });
      },
      block: function () {
        tone({ freq: 920, dur: 0.07, type: "square", vol: 0.06 });
        tone({ freq: 1320, dur: 0.1, type: "sine", vol: 0.06, delay: 0.02 });
        noise({ dur: 0.06, vol: 0.05, freq: 2600, filter: "highpass" });
      },
      perfect: function () {
        tone({ freq: 880, dur: 0.08, type: "sine", vol: 0.08 });
        tone({ freq: 1320, dur: 0.14, type: "sine", vol: 0.07, delay: 0.04 });
        tone({ freq: 1760, dur: 0.22, type: "triangle", vol: 0.06, delay: 0.09 });
        noise({ dur: 0.08, vol: 0.06, freq: 3200, filter: "highpass" });
      },
      shoot: function () {
        tone({ freq: 540, dur: 0.14, type: "triangle", vol: 0.09, slideTo: 240 });
        noise({ dur: 0.07, vol: 0.04, freq: 1200, filter: "bandpass" });
      },
      pop: function () {
        noise({ dur: 0.06, vol: 0.08, freq: 1800, filter: "bandpass" });
        tone({ freq: 880, dur: 0.06, type: "sine", vol: 0.05, slideTo: 1300 });
      },
      special: function () {
        tone({ freq: 180, dur: 0.5, type: "sawtooth", vol: 0.08, slideTo: 760 });
        tone({ freq: 360, dur: 0.55, type: "triangle", vol: 0.07, slideTo: 1200 });
        noise({ dur: 0.45, vol: 0.09, freq: 300, sweepTo: 3200, filter: "bandpass" });
      },
      ko: function () {
        tone({ freq: 520, dur: 0.18, type: "square", vol: 0.09, slideTo: 330 });
        tone({ freq: 330, dur: 0.22, type: "square", vol: 0.08, slideTo: 180, delay: 0.16 });
        tone({ freq: 160, dur: 0.5, type: "sawtooth", vol: 0.07, slideTo: 60, delay: 0.34 });
      },
      win: function () {
        var seq = [72, 76, 79, 84];
        for (var i = 0; i < seq.length; i++) {
          tone({
            freq: midiToFreq(seq[i]),
            dur: 0.3,
            type: "triangle",
            vol: 0.1,
            delay: i * 0.12
          });
        }
      },
      beepLow: function () {
        tone({ freq: 220, dur: 0.08, type: "sine", vol: 0.05 });
      }
    };

    return {
      unlock: unlock,
      isEnabled: isEnabled,
      setEnabled: setEnabled,
      toggle: function () {
        return setEnabled(!enabled);
      },
      sfx: sfx
    };
  })();

  global.Sound = Sound;
})(window);
