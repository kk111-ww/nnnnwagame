/* ============================================================
   奶娃大作战 · 角色数据与精灵渲染
   四个黄澄澄的小伙伴，全部来自用户提供的参考图。
   运行时只加载 assets/ 下的透明角色图，不再绘制旧版形象。
   ============================================================ */

(function (global) {
  "use strict";

  var BABIES = [
    {
      id: "naiwa",
      name: "奶娃",
      en: "NAIWA",
      role: "奶呼呼团宠",
      accent: "#eab01f",
      accentDark: "#bd8300",
      accentSoft: "#ffe9a8",
      sprite: "assets/char_naiwa_v2.png",
      drawHeight: 226,
      hitHeight: 196,
      hitWidth: 104,
      baseFacing: 1,
      speed: 330,
      jump: 880,
      power: 1.0,
      shotPower: 1.0,
      quote: "奶声奶气，也能打十个！",
      stats: [
        ["力", 56],
        ["速", 56],
        ["跳", 56]
      ]
    },
    {
      id: "niulai",
      name: "牛来",
      en: "NIULAI",
      role: "牛气冲冲",
      accent: "#d99a2b",
      accentDark: "#a96d11",
      accentSoft: "#ffe2a1",
      sprite: "assets/char_niulai_v2.png",
      drawHeight: 242,
      hitHeight: 210,
      hitWidth: 92,
      baseFacing: 1,
      speed: 292,
      jump: 805,
      power: 1.34,
      shotPower: 1.2,
      quote: "牛来啦，躲远一点。",
      stats: [
        ["力", 88],
        ["速", 38],
        ["跳", 42]
      ]
    },
    {
      id: "lulu",
      name: "水豚噜噜",
      en: "LULU",
      role: "佛系水豚",
      accent: "#e98b2e",
      accentDark: "#b96510",
      accentSoft: "#ffe3b8",
      sprite: "assets/char_lulu_v2.png",
      drawHeight: 224,
      hitHeight: 196,
      hitWidth: 96,
      baseFacing: 1,
      speed: 312,
      jump: 842,
      power: 1.06,
      shotPower: 1.05,
      quote: "慢慢来，比较快。",
      stats: [
        ["力", 62],
        ["速", 48],
        ["跳", 50]
      ]
    },
    {
      id: "kangaroo",
      name: "美团袋鼠",
      en: "ROO",
      role: "准时送达",
      accent: "#f2b400",
      accentDark: "#c48700",
      accentSoft: "#ffe171",
      sprite: "assets/char_kangaroo_v2.png",
      drawHeight: 208,
      hitHeight: 182,
      hitWidth: 108,
      baseFacing: -1,
      speed: 384,
      jump: 940,
      power: 0.84,
      shotPower: 0.92,
      quote: "这一单，准时送达！",
      stats: [
        ["力", 40],
        ["速", 90],
        ["跳", 84]
      ]
    }
  ];

  var BABY_MAP = {};
  BABIES.forEach(function (b) {
    BABY_MAP[b.id] = b;
  });

  var IMAGES = {};
  BABIES.forEach(function (def) {
    var img = new Image();
    img.decoding = "async";
    img.src = def.sprite;
    IMAGES[def.id] = img;
  });

  var BabyArt = (function () {
    var TAU = Math.PI * 2;

    function rr(ctx, x, y, w, h, r) {
      var radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    function ell(ctx, x, y, rx, ry) {
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    }

    function clamp01(v) {
      return Math.max(0, Math.min(1, v));
    }

    function easeOut(t) {
      t = clamp01(t);
      return 1 - Math.pow(1 - t, 3);
    }

    function easeInOut(t) {
      t = clamp01(t);
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function imageReady(def) {
      var img = IMAGES[def.id];
      return !!img && img.complete && img.naturalWidth > 0;
    }

    function measure(def, scale) {
      var img = IMAGES[def.id];
      var h = def.drawHeight * (scale || 1);
      var w = (h * img.naturalWidth) / img.naturalHeight;
      return { w: w, h: h };
    }

    function drawPlaceholder(ctx, def, opts, size) {
      var h = def.drawHeight * (opts.scale || 1);
      var w = h * 0.78;
      ctx.save();
      ctx.translate(0, -h / 2);
      ctx.fillStyle = "#f6c53c";
      ell(ctx, 0, 0, w * 0.46, h * 0.48);
      ctx.fill();
      ctx.fillStyle = "#fffdf5";
      ell(ctx, 0, -h * 0.02, w * 0.25, h * 0.17);
      ctx.fill();
      ctx.fillStyle = "#4d3518";
      ell(ctx, -w * 0.16, -h * 0.14, 4, 6);
      ctx.fill();
      ell(ctx, w * 0.16, -h * 0.14, 4, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = '900 11px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(def.name, 0, h * 0.08);
      ctx.restore();
    }

    function drawBottle(ctx, glow) {
      // 以瓶身底部中点为原点，奶嘴朝上
      ctx.save();
      if (glow) {
        ctx.shadowColor = "#ffcf4a";
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = "#fffdf6";
      rr(ctx, -8, -36, 16, 31, 7);
      ctx.fill();
      ctx.strokeStyle = "rgba(174, 128, 40, 0.38)";
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = "#fff1bf";
      rr(ctx, -5.6, -23, 11.2, 17, 4.5);
      ctx.fill();

      ctx.strokeStyle = "rgba(150, 118, 45, 0.4)";
      ctx.lineWidth = 1;
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-4.5, -31 + i * 5.4);
        ctx.lineTo(-1, -31 + i * 5.4);
        ctx.stroke();
      }

      ctx.fillStyle = "#f3bc2c";
      rr(ctx, -5.6, -42, 11.2, 8, 3);
      ctx.fill();
      ctx.fillStyle = "#ffdaa0";
      ctx.beginPath();
      ctx.moveTo(-4.4, -42);
      ctx.quadraticCurveTo(-5, -50, 0, -52);
      ctx.quadraticCurveTo(5, -50, 4.4, -42);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ell(ctx, -1.4, -47, 1.5, 2.2);
      ctx.fill();
      ctx.restore();
    }

    function clamp(v, a, b) {
      return Math.max(a, Math.min(b, v));
    }

    function star(ctx, x, y, r) {
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + (i * Math.PI) / 5;
        var rr = i % 2 === 0 ? r : r * 0.44;
        var px = x + Math.cos(ang) * rr;
        var py = y + Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    function drawShield(ctx, def, size, t) {
      var pulse = 1 + Math.sin(t * 5) * 0.025;
      var h = size;
      var w = size * 0.72;
      ctx.save();
      ctx.scale(pulse, pulse);

      var g = ctx.createRadialGradient(-w * 0.12, -h * 0.42, 10, 0, -h * 0.4, h * 0.6);
      g.addColorStop(0, "rgba(255, 250, 220, 0.04)");
      g.addColorStop(0.68, "rgba(255, 240, 170, 0.24)");
      g.addColorStop(1, "rgba(255, 204, 63, 0.46)");
      ctx.fillStyle = g;
      ell(ctx, 0, -h * 0.4, w * 0.6, h * 0.56);
      ctx.fill();

      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = "rgba(255, 253, 235, 0.98)";
      ctx.lineWidth = 4.2;
      ell(ctx, 0, -h * 0.4, w * 0.6, h * 0.55);
      ctx.stroke();

      ctx.globalAlpha = 0.36 + Math.sin(t * 7) * 0.12;
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 2;
      ell(ctx, 0, -h * 0.4, w * 0.5, h * 0.46);
      ctx.stroke();

      ctx.globalAlpha = 0.35;
      ctx.fillStyle = "#fffdf4";
      star(ctx, -w * 0.34, -h * 0.62, 4.2);
      star(ctx, w * 0.3, -h * 0.5, 3.2);
      ctx.restore();
    }

    function drawSwoosh(ctx, def, prog, size, step) {
      var amount = Math.sin(clamp01(prog) * Math.PI);
      if (amount <= 0.02) return;
      var s = size / 220;
      var finisher = step === 2;
      ctx.save();
      ctx.translate(size * 0.15, 0);
      ctx.globalAlpha = (finisher ? 0.4 : 0.3) * amount;
      ctx.strokeStyle = finisher ? "#ffdf6a" : "#ffcf4d";
      ctx.lineWidth = (finisher ? 30 : 22) * s;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (step === 1) {
        ctx.arc(0, -size * 0.44, size * 0.33, 0.35, 2.55);
      } else {
        ctx.arc(0, -size * 0.46, size * (finisher ? 0.4 : 0.34), -2.25, 0.55);
      }
      ctx.stroke();

      ctx.globalAlpha = 0.8 * amount;
      ctx.strokeStyle = "#fffdf2";
      ctx.lineWidth = (finisher ? 7 : 5) * s;
      ctx.beginPath();
      if (step === 1) {
        ctx.arc(0, -size * 0.44, size * 0.33, 0.6, 2.35);
      } else {
        ctx.arc(0, -size * 0.46, size * (finisher ? 0.4 : 0.34), -2.0, 0.4);
      }
      ctx.stroke();

      ctx.globalAlpha = 0.45 * amount;
      ctx.fillStyle = "#ffe28a";
      var count = finisher ? 6 : 3;
      for (var i = 0; i < count; i++) {
        var a = -1.4 + i * (finisher ? 0.55 : 0.7);
        var x = Math.cos(a) * size * (finisher ? 0.48 : 0.42);
        var y = -size * 0.46 + Math.sin(a) * size * (finisher ? 0.48 : 0.42);
        ctx.beginPath();
        ctx.arc(x, y, (finisher ? 4 : 3.2) * s + i, 0, TAU);
        ctx.fill();
      }

      if (finisher) {
        ctx.globalAlpha = 0.3 * amount;
        ctx.strokeStyle = "rgba(255, 246, 196, 0.9)";
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.ellipse(0, -size * 0.04, size * (0.26 + amount * 0.22), size * 0.075, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawBaby(ctx, x, y, def, options) {
      var opts = options || {};
      def = def || BABIES[0];
      var img = IMAGES[def.id];
      var t = opts.time || 0;
      var facing = opts.facing || 1;
      var scale = opts.scale || 1;
      var base = def.drawHeight;
      var airborne = !!opts.airborne;
      var dashing = !!opts.dashing;
      var speed = opts.vx || 0;
      var vy = opts.vy || 0;
      var maxSpeed = def.speed || 320;
      var speedRatio = Math.min(1, Math.abs(speed) / maxSpeed);
      var lean = clamp(speed / maxSpeed, -1, 1) * 0.055;
      var bob = 0;
      var breath = 0;

      if (!airborne && !opts.blocking && !dashing) {
        bob = Math.sin(t * 2.5 + (def.id === "lulu" ? 1.3 : 0)) * 1.8;
        if (opts.moving) bob += Math.abs(Math.sin(opts.walkPhase || 0)) * 3.6;
      }
      if (dashing) bob += Math.sin(t * 34) * 1.2;

      var idle = !opts.moving && !airborne && !opts.attacking && !opts.shooting && !opts.blocking && !opts.ko;
      if (idle) {
        breath = Math.sin(t * 2.5 + (def.id === "lulu" ? 1.4 : def.id === "kangaroo" ? 2.1 : 0)) * 0.012;
        if (def.id === "kangaroo") {
          bob -= Math.pow(Math.max(0, Math.sin(t * 2.0 + 0.5)), 8) * 9;
        } else if (def.id === "naiwa") {
          bob -= Math.pow(Math.max(0, Math.sin(t * 1.55)), 10) * 3.5;
        } else if (def.id === "niulai") {
          bob += Math.sin(t * 1.3) * 0.8;
        }
      }

      var jumpStretch = 1;
      if (airborne) {
        jumpStretch = clamp(1 - vy / 3200, 0.95, 1.075);
        bob += Math.sin(t * 4.2) * 0.8;
      }

      var tilt = opts.tilt || 0;
      tilt += lean;
      if (opts.attacking) {
        var pAttack = clamp01(opts.attackProgress || 0);
        tilt += facing * (0.055 + (pAttack < 0.25 ? -0.03 : 0.02));
      }
      if (opts.shooting) tilt -= facing * 0.035 * Math.sin(clamp01(opts.shootProgress || 0) * Math.PI);
      if (dashing) tilt += facing * 0.12;
      if (opts.moving && !airborne) {
        tilt += Math.sin((opts.walkPhase || 0) * 0.7) * 0.018;
        breath += Math.abs(Math.sin(opts.walkPhase || 0)) * 0.008;
      }
      if (def.id === "niulai" && idle) tilt += Math.sin(t * 1.2) * 0.012;
      if (opts.airSpin) tilt += Math.sin(t * 9) * opts.airSpin * 0.32;
      if (opts.celebrate) {
        tilt += Math.sin(t * 6.5) * 0.055;
        bob -= Math.abs(Math.sin(t * 6)) * 4;
      }

      var sx = (opts.squashX || 1) * (1 - breath * 0.6);
      var sy = (opts.squashY || 1) * (1 + breath);
      if (airborne) {
        sy *= jumpStretch;
        sx /= jumpStretch;
      }
      if (opts.blocking) {
        sx *= 0.98;
        sy *= 0.965;
      }
      if (dashing) {
        sx *= 1.07;
        sy *= 0.93;
      }

      ctx.save();
      ctx.translate(x, y + bob);
      if (tilt) ctx.rotate(tilt);
      var flip = facing * (def.baseFacing || 1);
      ctx.scale(flip * sx * scale, sy * scale);

      if (!imageReady(def)) {
        drawPlaceholder(ctx, def, opts, base);
        ctx.restore();
        return;
      }

      var w = (base * img.naturalWidth) / img.naturalHeight;
      var h = base;

      if (opts.ghost) {
        ctx.drawImage(img, -w / 2, -h, w, h);
        ctx.restore();
        return;
      }

      ctx.shadowColor = "rgba(112, 74, 18, 0.34)";
      ctx.shadowBlur = 17;
      ctx.shadowOffsetY = 8;
      ctx.filter = (opts.hitFlash ? "brightness(1.22) " : "") + "saturate(1.12) contrast(1.03)";
      ctx.drawImage(img, -w / 2, -h, w, h);
      ctx.filter = "none";
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.restore();

      // 动作特效使用屏幕朝向的局部坐标
      ctx.save();
      ctx.translate(x, y + bob);
      ctx.scale(facing * scale, scale);

      if (opts.attacking) {
        var p = clamp01(opts.attackProgress || 0);
        var step = clamp(opts.comboStep || 0, 0, 2);
        var swingEase = p < 0.25 ? easeOut(p / 0.25) * -0.12 : easeInOut((p - 0.25) / 0.75);
        var angleStart = step === 1 ? 1.15 : -1.9;
        var angleEnd = step === 1 ? -1.25 : step === 2 ? 1.35 : 0.45;
        var angle = angleStart + (angleEnd - angleStart) * swingEase;
        var amount = Math.sin(p * Math.PI);
        drawSwoosh(ctx, def, p, base, step);

        if (step === 2) {
          ctx.globalAlpha = 0.24 * amount;
          ctx.strokeStyle = "#fff2b3";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, -base * 0.06, base * (0.3 + p * 0.22), base * (0.1 + p * 0.08), 0, 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        var bx = w * (step === 2 ? 0.38 : 0.48);
        var by = -base * (step === 2 ? 0.5 : 0.42 + Math.sin(p * Math.PI) * 0.035);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(angle + 1.4);
        ctx.scale((base / 250) * (step === 2 ? 1.16 : 1), (base / 250) * (step === 2 ? 1.16 : 1));
        drawBottle(ctx, step === 2);
        ctx.restore();
      } else if (opts.shooting) {
        var sp = clamp01(opts.shootProgress || 0);
        ctx.save();
        ctx.translate(w * 0.34, -base * 0.47);
        ctx.rotate(1.5);
        ctx.scale(base / 250, base / 250);
        drawBottle(ctx, true);
        ctx.restore();

        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#fffdf4";
        ell(ctx, w * 0.4, -base * 0.5 - sp * 4, 8 + sp * 6, 6 + sp * 5);
        ctx.fill();
        ell(ctx, w * 0.45, -base * 0.55, 4.5, 3.6);
        ctx.fill();

        if (sp < 0.55) {
          ctx.globalAlpha = 1 - sp / 0.55;
          ctx.fillStyle = "#fff7d0";
          star(ctx, w * 0.52, -base * 0.5, 7 + sp * 10);
          ctx.fill();
        }
      }

      if (opts.blocking) {
        drawShield(ctx, def, base, t);
      }

      ctx.restore();
    }

    function drawPortrait(canvas, def, mode) {
      if (!canvas || !def) return;
      var ctx = canvas.getContext("2d");
      var w = canvas.width;
      var h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      var bg = ctx.createRadialGradient(w * 0.5, h * 0.34, 4, w * 0.5, h * 0.55, h * 0.75);
      bg.addColorStop(0, "#fffdf4");
      bg.addColorStop(0.55, def.accentSoft);
      bg.addColorStop(1, "#ffeab1");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, TAU);
      ctx.fill();

      // 装饰小点
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      [
        [0.2, 0.24, 0.045],
        [0.81, 0.2, 0.032],
        [0.16, 0.72, 0.028],
        [0.85, 0.68, 0.04]
      ].forEach(function (d) {
        ctx.beginPath();
        ctx.arc(d[0] * w, d[1] * h, d[2] * w, 0, TAU);
        ctx.fill();
      });

      if (!imageReady(def)) {
        ctx.fillStyle = "rgba(190, 140, 20, 0.6)";
        ctx.font = '900 ' + Math.round(h * 0.12) + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("加载中…", w / 2, h / 2);
        var img = IMAGES[def.id];
        if (img) {
          img.addEventListener(
            "load",
            function () {
              drawPortrait(canvas, def, mode);
            },
            { once: true }
          );
        }
        return;
      }

      var img = IMAGES[def.id];
      var targetH = h * 1.24;
      var targetW = (targetH * img.naturalWidth) / img.naturalHeight;
      var targetX = w / 2 - targetW / 2;
      var targetY = h * 0.02;

      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 1, 0, TAU);
      ctx.clip();
      ctx.drawImage(img, targetX, targetY, targetW, targetH);
      ctx.restore();

      // 前景小星星
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      star(ctx, w * 0.16, h * 0.3, w * 0.022);
      star(ctx, w * 0.84, h * 0.4, w * 0.016);
      ctx.restore();
    }

    return {
      drawBaby: drawBaby,
      drawPortrait: drawPortrait,
      roster: BABIES,
      byId: BABY_MAP
    };
  })();

  global.BabyArt = BabyArt;
})(window);
