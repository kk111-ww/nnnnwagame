/* ============================================================
   奶娃大作战 · 游戏主程序
   Canvas 2D + 原生 JS，纯静态、无依赖。
   ============================================================ */

(function () {
  "use strict";

  var W = 1280;
  var H = 720;
  var FLOOR = 610;
  var GRAVITY = 2450;
  var TAU = Math.PI * 2;
  var MAX_PARTICLES = 460;
  var FONT = '"Arial Rounded MT Bold", "Nunito", "PingFang SC", "Microsoft YaHei UI", sans-serif';

  var canvas = document.getElementById("stage");
  var ctx = canvas.getContext("2d");
  var bgCanvas = document.createElement("canvas");
  bgCanvas.width = W;
  bgCanvas.height = H;
  var bgCtx = bgCanvas.getContext("2d");
  var dpr = 1;

  var $ = function (id) {
    return document.getElementById(id);
  };

  var screens = {
    home: $("screenHome"),
    select: $("screenSelect"),
    help: $("screenHelp"),
    pause: $("screenPause"),
    result: $("screenResult")
  };

  var ui = {
    hud: $("hud"),
    p1Name: $("hudP1Name"),
    p2Name: $("hudP2Name"),
    p1Hp: $("hudP1Hp"),
    p2Hp: $("hudP2Hp"),
    p1Ghost: $("hudP1Ghost"),
    p2Ghost: $("hudP2Ghost"),
    p1HpText: $("hudP1HpText"),
    p2HpText: $("hudP2HpText"),
    p1Energy: $("hudP1Energy"),
    p2Energy: $("hudP2Energy"),
    p1Side: document.querySelector(".hud-p1"),
    p2Side: document.querySelector(".hud-p2"),
    p1Dots: $("hudP1Dots"),
    p2Dots: $("hudP2Dots"),
    timer: $("hudTimer"),
    round: $("hudRound"),
    p1Avatar: $("hudP1Avatar"),
    p2Avatar: $("hudP2Avatar"),
    soundBtn: $("soundBtn"),
    soundIcon: $("soundIcon"),
    mobileSoundBtn: $("mobileSoundBtn"),
    mobileSoundIcon: $("mobileSoundIcon"),
    cardsP1: $("cardsP1"),
    cardsP2: $("cardsP2"),
    pickerP1Label: $("pickerP1Label"),
    pickerP2Label: $("pickerP2Label"),
    selectedSummary: $("selectedSummary"),
    resultTitle: $("resultTitle"),
    resultSub: $("resultSub"),
    resultQuote: $("resultQuote"),
    resultAvatar: $("resultAvatar"),
    touch: $("touchControls")
  };

  var isTouch = window.matchMedia("(pointer: coarse)").matches;
  var mode = "1p";
  var selection = { p1: "naiwa", p2: "niulai" };
  var activeScreen = "home";
  var demoTime = 0;
  var ambientTime = 0;
  var gateActive = false;

  /* ------------------------------------------------------------------
     小工具
     ------------------------------------------------------------------ */
  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function sign(v) {
    return v < 0 ? -1 : 1;
  }

  function roundRect(c, x, y, w, h, r) {
    var rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  function ellipse(c, x, y, rx, ry) {
    c.beginPath();
    c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function heartPath(c, x, y, size) {
    c.beginPath();
    c.moveTo(x, y + size * 0.25);
    c.bezierCurveTo(x - size * 0.62, y - size * 0.16, x - size * 0.5, y + size * 0.55, x, y + size);
    c.bezierCurveTo(x + size * 0.5, y + size * 0.55, x + size * 0.62, y - size * 0.16, x, y + size * 0.25);
    c.closePath();
  }

  function setTransform() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resizeCanvas() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    setTransform();
    ctx.imageSmoothingEnabled = true;
  }

  /* ------------------------------------------------------------------
     键盘 / 触摸输入
     ------------------------------------------------------------------ */
  var KEYMAP = {
    KeyA: { p: 0, a: "left" },
    KeyD: { p: 0, a: "right" },
    KeyW: { p: 0, a: "jump" },
    KeyS: { p: 0, a: "block" },
    KeyF: { p: 0, a: "attack" },
    KeyG: { p: 0, a: "shoot" },
    KeyR: { p: 0, a: "special" },
    ArrowLeft: { p: 1, a: "left" },
    ArrowRight: { p: 1, a: "right" },
    ArrowUp: { p: 1, a: "jump" },
    ArrowDown: { p: 1, a: "block" },
    KeyK: { p: 1, a: "attack" },
    KeyL: { p: 1, a: "shoot" },
    KeyO: { p: 1, a: "special" }
  };

  var Input = {
    held: new Set(),
    pressedAt: new Map(),
    buffer: [
      { left: 0, right: 0, jump: 0, attack: 0, shoot: 0, special: 0 },
      { left: 0, right: 0, jump: 0, attack: 0, shoot: 0, special: 0 }
    ],
    press: function (code) {
      if (this.held.has(code)) return false;
      this.held.add(code);
      var m = KEYMAP[code];
      if (m) {
        if (
          m.a === "left" || m.a === "right" ||
          m.a === "jump" || m.a === "attack" || m.a === "shoot" || m.a === "special"
        ) {
          this.buffer[m.p][m.a] = m.a === "attack" ? 0.2 : 0.17;
        }
      }
      return true;
    },
    release: function (code) {
      this.held.delete(code);
    },
    isDown: function (player, action) {
      var codes = Object.keys(KEYMAP);
      for (var i = 0; i < codes.length; i++) {
        var m = KEYMAP[codes[i]];
        if (m.p === player && m.a === action && this.held.has(codes[i])) return true;
      }
      return false;
    },
    consume: function (player, action) {
      if (this.buffer[player][action] > 0) {
        this.buffer[player][action] = 0;
        return true;
      }
      return false;
    },
    update: function (dt) {
      for (var p = 0; p < 2; p++) {
        for (var a in this.buffer[p]) {
          if (this.buffer[p][a] > 0) this.buffer[p][a] = Math.max(0, this.buffer[p][a] - dt);
        }
      }
    },
    clear: function () {
      this.held.clear();
      this.buffer[0] = { left: 0, right: 0, jump: 0, attack: 0, shoot: 0, special: 0 };
      this.buffer[1] = { left: 0, right: 0, jump: 0, attack: 0, shoot: 0, special: 0 };
    }
  };

  var preventedKeys = {
    ArrowLeft: 1,
    ArrowRight: 1,
    ArrowUp: 1,
    ArrowDown: 1,
    Space: 1,
    KeyW: 1,
    KeyA: 1,
    KeyS: 1,
    KeyD: 1,
    KeyF: 1,
    KeyG: 1,
    KeyR: 1,
    KeyK: 1,
    KeyL: 1,
    KeyO: 1
  };

  window.addEventListener("keydown", function (e) {
    if (preventedKeys[e.code] && (Game.isActive() || activeScreen === "select")) {
      e.preventDefault();
    }
    if (e.code === "Escape") {
      e.preventDefault();
      if (gateActive) {
        hideRotateGate(true);
        return;
      }
      Game.togglePause();
      return;
    }
    if (e.repeat) return;
    Input.press(e.code);
  });

  window.addEventListener("keyup", function (e) {
    Input.release(e.code);
  });

  window.addEventListener("blur", function () {
    Input.clear();
  });

  function bindTouchControls() {
    var buttons = ui.touch.querySelectorAll(".touch-btn");
    var pointers = new Map();

    buttons.forEach(function (btn) {
      btn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        var code = btn.dataset.code;
        pointers.set(e.pointerId, code);
        btn.classList.add("held");
        Input.press(code);
        if (btn.setPointerCapture) {
          try {
            btn.setPointerCapture(e.pointerId);
          } catch (err) {
            /* ignore */
          }
        }
      });
      var end = function (e) {
        var code = pointers.get(e.pointerId);
        if (!code) return;
        pointers.delete(e.pointerId);
        btn.classList.remove("held");
        Input.release(code);
      };
      btn.addEventListener("pointerup", end);
      btn.addEventListener("pointercancel", end);
      btn.addEventListener("lostpointercapture", end);
      btn.addEventListener("contextmenu", function (e) {
        e.preventDefault();
      });
    });
  }

  /* ------------------------------------------------------------------
     背景绘制（一次性绘制到离屏画布）
     ------------------------------------------------------------------ */
  function drawWindow(c) {
    var wx = 96;
    var wy = 92;
    var ww = 282;
    var wh = 222;

    c.save();
    c.shadowColor = "rgba(150, 100, 80, 0.18)";
    c.shadowBlur = 22;
    c.shadowOffsetY = 10;
    c.fillStyle = "#fffdf7";
    roundRect(c, wx - 18, wy - 18, ww + 36, wh + 44, 22);
    c.fill();
    c.restore();

    var sky = c.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, "#fff4c2");
    sky.addColorStop(0.62, "#fffbe0");
    sky.addColorStop(1, "#fff6d6");
    roundRect(c, wx, wy, ww, wh, 16);
    c.fillStyle = sky;
    c.fill();

    c.fillStyle = "#ffd45e";
    c.beginPath();
    c.arc(wx + 210, wy + 58, 27, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255, 236, 160, 0.4)";
    c.beginPath();
    c.arc(wx + 210, wy + 58, 42, 0, TAU);
    c.fill();

    var clouds = [
      [wx + 52, wy + 54, 26],
      [wx + 82, wy + 60, 19],
      [wx + 150, wy + 112, 19],
      [wx + 176, wy + 118, 13]
    ];
    c.fillStyle = "rgba(255,255,255,0.92)";
    clouds.forEach(function (cl) {
      c.beginPath();
      c.arc(cl[0], cl[1], cl[2], 0, TAU);
      c.fill();
    });

    c.fillStyle = "rgba(196, 198, 115, 0.62)";
    c.beginPath();
    c.moveTo(wx + 10, wy + wh - 8);
    c.quadraticCurveTo(wx + 46, wy + wh - 52, wx + 90, wy + wh - 8);
    c.quadraticCurveTo(wx + 132, wy + wh - 62, wx + 180, wy + wh - 8);
    c.quadraticCurveTo(wx + 226, wy + wh - 48, wx + ww - 8, wy + wh - 8);
    c.closePath();
    c.fill();

    c.strokeStyle = "#fffdf7";
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(wx + ww / 2, wy);
    c.lineTo(wx + ww / 2, wy + wh);
    c.moveTo(wx, wy + wh / 2);
    c.lineTo(wx + ww, wy + wh / 2);
    c.stroke();

    c.strokeStyle = "#f6e4bd";
    c.lineWidth = 8;
    roundRect(c, wx - 4, wy - 4, ww + 8, wh + 8, 18);
    c.stroke();

    c.fillStyle = "#fffdf7";
    roundRect(c, wx - 34, wy + wh + 8, ww + 68, 16, 8);
    c.fill();
    c.fillStyle = "rgba(120, 80, 60, 0.12)";
    roundRect(c, wx - 18, wy + wh + 22, ww + 36, 6, 3);
    c.fill();

    // 窗帘
    c.save();
    c.fillStyle = "#ffdf9a";
    c.globalAlpha = 0.9;
    c.beginPath();
    c.moveTo(34, 44);
    c.quadraticCurveTo(76, 74, 66, 128);
    c.quadraticCurveTo(54, 192, 78, 246);
    c.quadraticCurveTo(48, 252, 30, 232);
    c.lineTo(24, 48);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.beginPath();
    c.moveTo(42, 56);
    c.quadraticCurveTo(58, 106, 48, 160);
    c.quadraticCurveTo(68, 192, 58, 220);
    c.quadraticCurveTo(46, 206, 51, 160);
    c.quadraticCurveTo(60, 106, 42, 56);
    c.fill();
    c.restore();

    // 窗台小盆栽
    c.save();
    c.translate(wx + ww - 18, wy + wh + 8);
    c.fillStyle = "#d9a25e";
    roundRect(c, -13, -2, 26, 20, 6);
    c.fill();
    c.fillStyle = "#c9d787";
    ellipse(c, -7, -12, 8, 14);
    c.fill();
    ellipse(c, 7, -15, 8, 16);
    c.fill();
    ellipse(c, 0, -6, 8, 11);
    c.fill();
    c.restore();
  }

  function drawGarland(c) {
    c.save();
    c.strokeStyle = "rgba(180, 140, 120, 0.4)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, 46);
    c.quadraticCurveTo(W / 2, 138, W + 10, 40);
    c.stroke();

    var colors = ["#ffd257", "#ffe1a0", "#ffd15e", "#ffe9a0", "#ffecb3"];
    for (var i = 0; i < 19; i++) {
      var t = (i + 0.5) / 19;
      var x = (1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * (W / 2) + t * t * (W + 10);
      var y = (1 - t) * (1 - t) * 46 + 2 * (1 - t) * t * 138 + t * t * 40;
      c.save();
      c.translate(x, y);
      c.rotate(Math.sin(i * 1.7) * 0.12);
      c.fillStyle = colors[i % colors.length];
      c.beginPath();
      c.moveTo(-14, 0);
      c.lineTo(14, 0);
      c.lineTo(0, 30);
      c.closePath();
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.5)";
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  function drawShelf(c) {
    c.save();
    // 架子
    c.fillStyle = "rgba(130, 90, 70, 0.12)";
    roundRect(c, 930, 312, 262, 20, 8);
    c.fill();
    c.fillStyle = "#e2b675";
    roundRect(c, 930, 300, 262, 16, 8);
    c.fill();
    c.fillStyle = "#d9a374";
    roundRect(c, 930, 306, 262, 6, 3);
    c.fill();
    c.fillStyle = "#d9a374";
    roundRect(c, 952, 316, 12, 22, 4);
    c.fill();
    roundRect(c, 1158, 316, 12, 22, 4);
    c.fill();

    // 小熊玩偶
    c.fillStyle = "#eec26f";
    c.beginPath();
    c.arc(986, 260, 30, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(968, 238, 11, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(1004, 236, 11, 0, TAU);
    c.fill();
    c.fillStyle = "#fff0c8";
    ellipse(c, 986, 266, 16, 13);
    c.fill();
    c.fillStyle = "#6b4b3b";
    ellipse(c, 976, 256, 3.4, 4.2);
    c.fill();
    ellipse(c, 996, 256, 3.4, 4.2);
    c.fill();
    ellipse(c, 986, 266, 4, 3);
    c.fill();

    // 积木
    var blocks = [
      [1052, 276, "#ffd257", "A"],
      [1098, 276, "#ffd15e", "B"],
      [1075, 238, "#ffe1a0", "C"]
    ];
    blocks.forEach(function (b) {
      c.save();
      c.translate(b[0], b[1]);
      c.fillStyle = b[2];
      roundRect(c, -20, -20, 40, 40, 7);
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.7)";
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = "rgba(120, 80, 60, 0.55)";
      c.font = '900 17px ' + FONT;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(b[3], 0, 1);
      c.restore();
    });

    // 小盆栽
    c.fillStyle = "#f3d2ad";
    roundRect(c, 1140, 276, 38, 30, 8);
    c.fill();
    c.fillStyle = "#c9d787";
    ellipse(c, 1150, 260, 10, 17);
    c.fill();
    ellipse(c, 1166, 256, 10, 19);
    c.fill();
    ellipse(c, 1158, 268, 10, 14);
    c.fill();
    c.restore();
  }

  function buildBackground() {
    var c = bgCtx;
    c.clearRect(0, 0, W, H);

    var wall = c.createLinearGradient(0, 0, 0, 560);
    wall.addColorStop(0, "#fff0b6");
    wall.addColorStop(0.55, "#ffe59c");
    wall.addColorStop(1, "#ffdc90");
    c.fillStyle = wall;
    c.fillRect(0, 0, W, 560);

    // 墙纸圆点
    c.save();
    c.fillStyle = "rgba(255, 255, 255, 0.42)";
    for (var row = 0; row < 8; row++) {
      for (var col = 0; col < 15; col++) {
        var x = col * 92 + (row % 2 ? 46 : 0) - 20;
        var y = 68 + row * 64;
        c.beginPath();
        c.arc(x, y, 4.5, 0, TAU);
        c.fill();
      }
    }
    c.restore();

    // 墙面小星星
    c.save();
    c.fillStyle = "rgba(255, 255, 255, 0.5)";
    c.font = '18px ' + FONT;
    c.fillText("✦", 420, 130);
    c.fillText("✦", 742, 92);
    c.fillText("✦", 1210, 168);
    c.restore();

    drawWindow(c);
    drawGarland(c);
    drawShelf(c);

    // 中间的小云朵装饰
    c.save();
    c.globalAlpha = 0.32;
    c.fillStyle = "#fffaf2";
    [[555, 210, 54], [637, 190, 70], [720, 214, 50]].forEach(function (cl) {
      c.beginPath();
      c.arc(cl[0], cl[1], cl[2], 0, TAU);
      c.fill();
    });
    c.globalAlpha = 0.4;
    c.strokeStyle = "#ffe0a6";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(640, 205, 108, 0.1 * Math.PI, 0.9 * Math.PI);
    c.stroke();
    c.restore();

    // 墙脚线
    c.fillStyle = "#fff9ef";
    c.fillRect(0, 536, W, 22);
    c.fillStyle = "rgba(160, 110, 85, 0.14)";
    c.fillRect(0, 556, W, 5);

    // 地板
    var floor = c.createLinearGradient(0, 560, 0, H);
    floor.addColorStop(0, "#f4d4ae");
    floor.addColorStop(0.5, "#f0c69c");
    floor.addColorStop(1, "#e8b58a");
    c.fillStyle = floor;
    c.fillRect(0, 560, W, H - 560);

    // 地板木纹
    c.strokeStyle = "rgba(173, 116, 76, 0.16)";
    c.lineWidth = 2;
    [592, 634, 684, 736].forEach(function (y, idx) {
      c.beginPath();
      c.moveTo(0, y);
      for (var x = 0; x <= W; x += 80) {
        c.lineTo(x, y + Math.sin((x + idx * 30) * 0.01) * 3);
      }
      c.stroke();
    });
    c.strokeStyle = "rgba(173, 116, 76, 0.1)";
    for (var i = 0; i < 9; i++) {
      var sx = 80 + i * 150;
      c.beginPath();
      c.moveTo(sx, 570);
      c.lineTo(sx - 24, H);
      c.stroke();
    }

    // 地毯
    c.save();
    c.shadowColor = "rgba(120, 80, 60, 0.16)";
    c.shadowBlur = 18;
    c.shadowOffsetY = 6;
    c.fillStyle = "#e8bb4c";
    roundRect(c, 112, 568, 1056, 142, 46);
    c.fill();
    c.restore();

    c.strokeStyle = "rgba(255, 252, 240, 0.9)";
    c.lineWidth = 7;
    roundRect(c, 120, 576, 1040, 126, 40);
    c.stroke();

    c.strokeStyle = "rgba(255, 255, 255, 0.45)";
    c.lineWidth = 2.5;
    c.setLineDash([10, 10]);
    roundRect(c, 134, 590, 1012, 98, 32);
    c.stroke();
    c.setLineDash([]);

    c.fillStyle = "rgba(255, 255, 255, 0.22)";
    for (var s = 0; s < 6; s++) {
      roundRect(c, 180 + s * 160, 604, 90, 14, 7);
      c.fill();
    }

    // 地毯流苏
    c.strokeStyle = "#fff7e4";
    c.lineWidth = 5;
    c.lineCap = "round";
    for (var f = 0; f < 12; f++) {
      var fy = 590 + f * 9;
      c.beginPath();
      c.moveTo(106, fy);
      c.lineTo(86, fy + 3);
      c.moveTo(1174, fy);
      c.lineTo(1194, fy + 3);
      c.stroke();
    }

    // 左侧积木
    c.save();
    c.translate(76, 586);
    c.rotate(-0.08);
    c.fillStyle = "#ffdfa2";
    roundRect(c, -26, -26, 52, 52, 10);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.lineWidth = 2.5;
    c.stroke();
    c.fillStyle = "rgba(200, 120, 60, 0.65)";
    c.font = '900 24px ' + FONT;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("奶", 0, 1);
    c.restore();

    c.save();
    c.translate(142, 610);
    c.rotate(0.12);
    c.fillStyle = "#ffe7a0";
    roundRect(c, -23, -23, 46, 46, 9);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.lineWidth = 2.5;
    c.stroke();
    c.fillStyle = "rgba(70, 120, 170, 0.55)";
    c.font = '900 21px ' + FONT;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("娃", 0, 1);
    c.restore();

    // 右侧小黄鸭
    c.save();
    c.translate(1176, 636);
    c.fillStyle = "#ffd95e";
    ellipse(c, 0, 8, 37, 26);
    c.fill();
    c.beginPath();
    c.arc(16, -18, 23, 0, TAU);
    c.fill();
    c.fillStyle = "#ffb340";
    c.beginPath();
    c.moveTo(34, -22);
    c.quadraticCurveTo(52, -18, 36, -10);
    c.closePath();
    c.fill();
    c.fillStyle = "#5b4038";
    c.beginPath();
    c.arc(18, -24, 3.4, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.5)";
    ellipse(c, -14, 2, 14, 7);
    c.fill();
    c.restore();

    // 地毯上的小球
    c.save();
    c.translate(1080, 664);
    c.fillStyle = "#ffd257";
    c.beginPath();
    c.arc(0, 0, 17, 0, TAU);
    c.fill();
    c.strokeStyle = "#fff7e4";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 17, 0.2, 1.5);
    c.stroke();
    c.restore();
  }

  /* ------------------------------------------------------------------
     漂浮的气泡
     ------------------------------------------------------------------ */
  var bubbles = [];
  function initBubbles() {
    bubbles = [];
    for (var i = 0; i < 16; i++) {
      bubbles.push({
        x: rand(0, W),
        y: rand(0, H),
        r: rand(3, 11),
        speed: rand(8, 22),
        drift: rand(0.4, 1.4),
        phase: rand(0, TAU),
        alpha: rand(0.18, 0.4)
      });
    }
  }

  function updateBubbles(dt) {
    var t = ambientTime;
    bubbles.forEach(function (b) {
      b.y -= b.speed * dt;
      b.x += Math.sin(t * b.drift + b.phase) * 8 * dt;
      if (b.y < -20) {
        b.y = H + rand(10, 60);
        b.x = rand(0, W);
      }
    });
  }

  function drawBubbles(c) {
    c.save();
    bubbles.forEach(function (b) {
      c.globalAlpha = b.alpha;
      c.strokeStyle = "#ffffff";
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.stroke();
      c.fillStyle = "rgba(255,255,255,0.16)";
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.7)";
      c.beginPath();
      c.arc(b.x - b.r * 0.32, b.y - b.r * 0.36, b.r * 0.22, 0, TAU);
      c.fill();
    });
    c.restore();
  }

  /* ------------------------------------------------------------------
     粒子特效 & 飘字
     ------------------------------------------------------------------ */
  var PARTICLE_COLORS = ["#ffcf3c", "#ffe28a", "#ffb52e", "#f59a2f", "#fff4c9", "#d99a2b"];

  function starPath(c, x, y, spikes, outer, inner) {
    var rot = -Math.PI / 2;
    c.beginPath();
    for (var i = 0; i < spikes * 2; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = rot + (i * Math.PI) / spikes;
      if (i === 0) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }

  var Fx = {
    particles: [],
    texts: [],
    clear: function () {
      this.particles.length = 0;
      this.texts.length = 0;
    },
    add: function (cfg) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      this.particles.push({
        x: cfg.x,
        y: cfg.y,
        vx: cfg.vx || 0,
        vy: cfg.vy || 0,
        gravity: cfg.gravity == null ? 900 : cfg.gravity,
        drag: cfg.drag == null ? 0.99 : cfg.drag,
        life: cfg.life || 0.7,
        maxLife: cfg.life || 0.7,
        size: cfg.size || 6,
        color: cfg.color || "#ffc93c",
        type: cfg.type || "circle",
        rotate: cfg.rotate || 0,
        spin: cfg.spin || 0,
        alpha: cfg.alpha == null ? 1 : cfg.alpha
      });
    },
    burst: function (x, y, opts) {
      opts = opts || {};
      var count = opts.count || 12;
      var colors = opts.colors || PARTICLE_COLORS;
      for (var i = 0; i < count; i++) {
        var a = opts.angle == null ? rand(0, TAU) : opts.angle + rand(-0.9, 0.9);
        var sp = rand(opts.speedMin || 80, opts.speedMax || 360);
        this.add({
          x: x + rand(-6, 6),
          y: y + rand(-6, 6),
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (opts.up || 80),
          gravity: opts.gravity == null ? 900 : opts.gravity,
          life: rand(0.35, 0.85) * (opts.lifeScale || 1),
          size: rand(opts.sizeMin || 3, opts.sizeMax || 9) * (opts.big ? 1.5 : 1),
          color: pick(colors),
          type: opts.type || pick(["circle", "star", "spark"]),
          rotate: rand(0, TAU),
          spin: rand(-8, 8)
        });
      }
    },
    confetti: function (count, originY) {
      var colors = ["#ffcf3c", "#ffe28a", "#f5a623", "#ffd166", "#fff4c9", "#e98b2e"];
      for (var i = 0; i < count; i++) {
        this.add({
          x: rand(40, W - 40),
          y: (originY || -20) + rand(-180, 0),
          vx: rand(-60, 60),
          vy: rand(40, 140),
          gravity: 120,
          drag: 0.995,
          life: rand(2.2, 4),
          size: rand(5, 11),
          color: pick(colors),
          type: "confetti",
          rotate: rand(0, TAU),
          spin: rand(-5, 5)
        });
      }
    },
    text: function (x, y, str, color, size) {
      this.texts.push({
        x: x,
        y: y,
        text: str,
        color: color || "#fff",
        life: 0.85,
        maxLife: 0.85,
        size: size || 27,
        vy: -80,
        rot: rand(-0.12, 0.12)
      });
    },
    update: function (dt) {
      var ps = this.particles;
      for (var i = ps.length - 1; i >= 0; i--) {
        var p = ps[i];
        p.life -= dt;
        if (p.life <= 0) {
          ps.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.vx *= p.drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotate += p.spin * dt;
        if (p.type === "confetti" && p.y > H + 40) {
          ps.splice(i, 1);
        }
      }
      var ts = this.texts;
      for (var j = ts.length - 1; j >= 0; j--) {
        var t = ts[j];
        t.life -= dt;
        t.y += t.vy * dt;
        t.vy *= 0.94;
        if (t.life <= 0) ts.splice(j, 1);
      }
    },
    draw: function (c) {
      var ps = this.particles;
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i];
        var k = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = p.alpha * Math.min(1, k * 2.4);
        c.translate(p.x, p.y);
        c.rotate(p.rotate);
        c.fillStyle = p.color;
        if (p.type === "star") {
          starPath(c, 0, 0, 5, p.size, p.size * 0.45);
          c.fill();
        } else if (p.type === "spark") {
          starPath(c, 0, 0, 4, p.size, p.size * 0.22);
          c.fill();
        } else if (p.type === "heart") {
          heartPath(c, 0, -p.size * 0.3, p.size);
          c.fill();
        } else if (p.type === "drop") {
          c.beginPath();
          c.ellipse(0, 0, p.size * 0.72, p.size, 0, 0, TAU);
          c.fill();
          c.fillStyle = "rgba(255,255,255,0.8)";
          c.beginPath();
          c.arc(-p.size * 0.22, -p.size * 0.25, p.size * 0.2, 0, TAU);
          c.fill();
        } else if (p.type === "confetti") {
          c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.type === "dust") {
          c.globalAlpha *= 0.5;
          c.beginPath();
          c.arc(0, 0, p.size * (1.4 - k * 0.4), 0, TAU);
          c.fill();
        } else {
          c.beginPath();
          c.arc(0, 0, p.size * (0.7 + k * 0.3), 0, TAU);
          c.fill();
        }
        c.restore();
      }

      var ts = this.texts;
      for (var j = 0; j < ts.length; j++) {
        var t = ts[j];
        var a = clamp(t.life / t.maxLife, 0, 1);
        c.save();
        c.globalAlpha = Math.min(1, a * 2);
        c.translate(t.x, t.y);
        c.rotate(t.rot);
        var pop = 1 + (1 - a) * 0.18;
        c.scale(pop, pop);
        c.font = '900 ' + t.size + "px " + FONT;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineWidth = 7;
        c.strokeStyle = "rgba(90,50,55,0.55)";
        c.strokeText(t.text, 0, 0);
        c.fillStyle = t.color;
        c.fillText(t.text, 0, 0);
        c.restore();
      }
    }
  };

  /* ------------------------------------------------------------------
     奶弹
     ------------------------------------------------------------------ */
  function MilkShot(owner, x, y, vx, vy, big) {
    this.owner = owner.index;
    this.def = owner.def;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.r = big ? 30 : 12;
    this.damage = big ? 26 : 8.5 * owner.def.shotPower;
    this.big = !!big;
    this.life = big ? 2.4 : 2.2;
    this.alive = true;
    this.angle = Math.atan2(vy, vx);
    this.trail = 0;
    this.spin = rand(0, TAU);
  }

  MilkShot.prototype.update = function (dt, game) {
    if (!this.alive) return;
    this.life -= dt;
    this.vy += (this.big ? 55 : 210) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle = Math.atan2(this.vy, this.vx);
    this.spin += dt * 3;

    this.trail -= dt;
    if (this.trail <= 0) {
      this.trail = this.big ? 0.018 : 0.045;
      Fx.add({
        x: this.x - Math.cos(this.angle) * this.r * 0.8,
        y: this.y - Math.sin(this.angle) * this.r * 0.8,
        vx: rand(-30, 30) - this.vx * 0.04,
        vy: rand(-30, 30),
        gravity: this.big ? -40 : 20,
        life: rand(0.2, 0.45),
        size: rand(2, this.big ? 8 : 4.5),
        color: this.big ? this.def.accent : "#fffdf6",
        type: "drop"
      });
    }

    if (this.x < -90 || this.x > W + 90 || this.y > FLOOR + 10 || this.y < -120 || this.life <= 0) {
      this.pop(game, false);
      return;
    }

    for (var i = 0; i < game.fighters.length; i++) {
      var f = game.fighters[i];
      if (f.index === this.owner || f.ko) continue;
      var box = f.getHurtbox();
      var sbox = { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 };
      if (rectsOverlap(box, sbox) && f.invuln <= 0) {
        f.takeHit(this.damage, this.x, game, { big: this.big, ranged: true });
        this.pop(game, true);
        return;
      }
    }
  };

  MilkShot.prototype.pop = function (game, hit) {
    if (!this.alive) return;
    this.alive = false;
    Fx.burst(this.x, this.y, {
      count: this.big ? 26 : 10,
      colors: ["#fffdf6", this.def.accent, "#fff3cf"].concat(PARTICLE_COLORS.slice(0, 2)),
      speedMin: 60,
      speedMax: this.big ? 420 : 200,
      gravity: 500,
      sizeMin: 3,
      sizeMax: this.big ? 12 : 7,
      type: "drop",
      up: 60
    });
    if (!hit) Sound.sfx.beepLow();
  };

  MilkShot.prototype.draw = function (c) {
    if (!this.alive) return;
    c.save();
    c.translate(this.x, this.y);
    c.rotate(this.angle + Math.PI / 2);
    c.shadowColor = this.def.accent;
    c.shadowBlur = this.big ? 28 : 12;
    c.fillStyle = "#fffdf7";
    c.strokeStyle = this.def.accent;
    c.lineWidth = this.big ? 4 : 2.2;

    if (this.big) {
      c.beginPath();
      c.ellipse(0, 0, this.r * 0.82, this.r, 0, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = this.def.accent;
      heartPath(c, 0, -2, 18);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.75)";
      c.beginPath();
      c.ellipse(-8, -11, 5, 8, -0.4, 0, TAU);
      c.fill();
      // 外圈光晕
      c.strokeStyle = "rgba(255,255,255,0.55)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, this.r + 7, 0, TAU);
      c.stroke();
    } else {
      c.beginPath();
      c.moveTo(0, -this.r * 1.35);
      c.quadraticCurveTo(this.r, -this.r * 0.3, this.r * 0.82, this.r * 0.2);
      c.arc(0, this.r * 0.2, this.r * 0.82, 0, Math.PI);
      c.quadraticCurveTo(-this.r, -this.r * 0.3, 0, -this.r * 1.35);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = "rgba(255,255,255,0.8)";
      c.beginPath();
      c.ellipse(-this.r * 0.3, -this.r * 0.1, this.r * 0.2, this.r * 0.32, -0.4, 0, TAU);
      c.fill();
    }
    c.restore();
  };

  /* ------------------------------------------------------------------
     奶娃战斗单位
     ------------------------------------------------------------------ */
  var ATTACK_STEPS = [
    { dur: 0.3, hitStart: 0.065, hitEnd: 0.17, dmg: 8.0, energy: 6, reach: 168 },
    { dur: 0.33, hitStart: 0.075, hitEnd: 0.2, dmg: 9.2, energy: 7, reach: 172 },
    { dur: 0.46, hitStart: 0.12, hitEnd: 0.28, dmg: 13.5, energy: 11, reach: 194 }
  ];

  function Fighter(def, index) {
    this.def = def;
    this.index = index;
    this.spawnX = index === 0 ? 430 : 850;
    this.spawnFacing = index === 0 ? 1 : -1;
    this.ai = null;
    this.reset();
  }

  Fighter.prototype.reset = function () {
    this.x = this.spawnX;
    this.y = FLOOR;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.spawnFacing;
    this.health = 100;
    this.ghostHealth = 100;
    this.energy = 0;
    this.action = null;
    this.actionTime = 0;
    this.actionDur = 0;
    this.actionHit = false;
    this.actionFired = false;
    this.attackCd = 0;
    this.shootCd = 0;
    this.hurtTimer = 0;
    this.invuln = 0;
    this.blocking = false;
    this.wantBlock = false;
    this.grounded = true;
    this.ko = false;
    this.walkPhase = rand(0, 5);
    this.time = rand(0, 8);
    this.jumpBuf = 0;
    this.attackBuf = 0;
    this.shootBuf = 0;
    this.specialBuf = 0;
    this.moveDir = 0;
    this.moving = false;
    this.squashX = 1;
    this.squashY = 1;
    this.tilt = 0;
    this.hitFlash = 0;
    this.airTime = 0;
    this.koTimer = 0;
    this.celebrate = false;
    this.coyote = 0;
    this.jumpsUsed = 0;
    this.jumpHeld = false;
    this.jumpCut = false;
    this.airSpin = 0;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.dashDir = 1;
    this.dashWasAir = false;
    this.lastTapDir = 0;
    this.lastTapTime = -10;
    this.airDashUsed = false;
    this.comboStep = 0;
    this.comboQueued = false;
    this.attackStepData = null;
    this.blockTime = 0;
    this.stepTimer = 0;
    this.idleFxTimer = rand(1.2, 3.2);
    this.aiIntent = { left: false, right: false, block: false, jumpHeld: true, leftPressed: false, rightPressed: false, jumpPressed: false, attackPressed: false, shootPressed: false, specialPressed: false };
  };

  Fighter.prototype.isBusy = function () {
    return this.action !== null;
  };

  Fighter.prototype.getHurtbox = function () {
    var w = this.def.hitWidth || 92;
    var h = this.def.hitHeight || 190;
    return { x: this.x - w / 2, y: this.y - h, w: w, h: h };
  };

  Fighter.prototype.registerTap = function (dir, game) {
    if (
      this.lastTapDir === dir &&
      this.time - this.lastTapTime < 0.28 &&
      this.canDash()
    ) {
      this.tryDash(dir, game);
      this.lastTapDir = 0;
      this.lastTapTime = -10;
    } else {
      this.lastTapDir = dir;
      this.lastTapTime = this.time;
    }
  };

  Fighter.prototype.canDash = function () {
    return (
      this.dashCd <= 0 &&
      this.dashTimer <= 0 &&
      !this.ko &&
      this.action === null &&
      (this.grounded || !this.airDashUsed)
    );
  };

  Fighter.prototype.tryDash = function (dir, game) {
    this.dashTimer = 0.16;
    this.dashCd = 0.52;
    this.dashDir = dir;
    this.dashWasAir = !this.grounded;
    this.vx = dir * (this.grounded ? 980 : 860);
    if (!this.grounded) {
      this.airDashUsed = true;
      this.vy = Math.min(this.vy, 30);
    } else {
      this.vy = 0;
    }
    this.facing = dir;
    this.blocking = false;
    this.action = null;
    this.jumpBuf = 0;
    this.squashX = 1.12;
    this.squashY = 0.9;
    this.dashFxTimer = 0;
    game.shake = Math.max(game.shake, 3.5);
    game.cameraZoom = Math.max(game.cameraZoom || 1, 1.012);
    Sound.sfx.dash();
    Fx.burst(this.x, FLOOR - 5, {
      count: 10,
      type: "dust",
      colors: ["#fff3c4", "#e8c47a"],
      speedMin: 40,
      speedMax: 180,
      gravity: 80,
      angle: -Math.PI / 2,
      sizeMin: 3,
      sizeMax: 8
    });
    if (this.dashWasAir) {
      Fx.burst(this.x, this.y - 60, {
        count: 9,
        type: "spark",
        colors: ["#ffe08a", "#fffdf7", this.def.accent],
        speedMin: 40,
        speedMax: 180,
        gravity: 200,
        sizeMin: 2,
        sizeMax: 6
      });
    }
  };

  Fighter.prototype.spawnIdleFlourish = function () {
    var h = this.def.drawHeight || 220;
    var id = this.def.id;
    if (id === "niulai") {
      Fx.add({
        x: this.x + rand(10, 26),
        y: this.y - h * 0.64,
        vx: rand(8, 24),
        vy: rand(-26, -12),
        gravity: -8,
        life: rand(0.55, 0.9),
        size: rand(3, 6),
        color: "#fff7df",
        type: "dust",
        alpha: 0.6
      });
    } else if (id === "lulu") {
      Fx.add({
        x: this.x + rand(-34, 34),
        y: this.y - h * 0.78,
        vx: rand(-12, 12),
        vy: rand(-35, -20),
        gravity: -4,
        life: rand(0.7, 1.1),
        size: rand(3, 6),
        color: "#ffd166",
        type: "star",
        spin: rand(-2, 2)
      });
    } else if (id === "kangaroo") {
      Fx.add({
        x: this.x + rand(-38, 38),
        y: this.y - rand(4, 18),
        vx: rand(-30, 30),
        vy: rand(-32, -10),
        gravity: 40,
        life: rand(0.35, 0.6),
        size: rand(2, 5),
        color: "#ffe08a",
        type: "spark"
      });
    } else {
      Fx.add({
        x: this.x + rand(-20, 20),
        y: this.y - h * 0.86,
        vx: rand(-8, 8),
        vy: rand(-35, -18),
        gravity: -6,
        life: rand(0.8, 1.2),
        size: rand(4, 7),
        color: "#ffcf4d",
        type: "heart",
        spin: rand(-1.5, 1.5)
      });
    }

    if (this.health <= 30 && Math.random() < 0.55) {
      Fx.add({
        x: this.x + rand(-24, 24),
        y: this.y - h * 0.72,
        vx: rand(10, 26),
        vy: rand(-20, -6),
        gravity: 60,
        life: rand(0.4, 0.7),
        size: rand(2, 4),
        color: "#fff7dc",
        type: "drop",
        alpha: 0.65
      });
    }
  };

  Fighter.prototype.update = function (dt, opp, intent, game) {
    this.time += dt;
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.shootCd = Math.max(0, this.shootCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.attackBuf = Math.max(0, this.attackBuf - dt);
    this.shootBuf = Math.max(0, this.shootBuf - dt);
    this.specialBuf = Math.max(0, this.specialBuf - dt);
    this.airSpin = Math.max(0, this.airSpin - dt * 2.2);
    if (this.grounded) {
      this.coyote = 0.09;
      this.jumpsUsed = 0;
      this.airDashUsed = false;
    } else {
      this.coyote = Math.max(0, this.coyote - dt);
    }

    if (this.ghostHealth > this.health) {
      this.ghostHealth = Math.max(this.health, this.ghostHealth - dt * 26);
    } else {
      this.ghostHealth = this.health;
    }

    this.squashX = lerp(this.squashX, 1, Math.min(1, dt * 12));
    this.squashY = lerp(this.squashY, 1, Math.min(1, dt * 12));

    var canControl = game.phase === "fight" && !this.ko && this.hurtTimer <= 0;
    this.moving = false;
    this.moveDir = 0;
    this.wantBlock = false;
    this.jumpHeld = false;

    if (this.ko) {
      this.action = null;
      this.blocking = false;
      this.updatePhysics(dt, game);
      this.tilt = lerp(this.tilt, -this.facing * 0.82, Math.min(1, dt * 4));
      this.koTimer += dt;
      if (this.koTimer > 0.3 && Math.random() < dt * 7) {
        Fx.add({
          x: this.x + rand(-24, 24),
          y: this.y - 160 + rand(-10, 20),
          vx: rand(-30, 30),
          vy: rand(-70, -20),
          gravity: 40,
          life: rand(0.5, 0.9),
          size: rand(3, 6),
          color: "#ffe08a",
          type: "star",
          spin: rand(-4, 4)
        });
      }
      return;
    }

    if (this.hurtTimer > 0) {
      this.blocking = false;
      this.action = null;
      this.updatePhysics(dt, game);
      return;
    }

    if (intent && canControl) {
      this.jumpHeld = !!intent.jumpHeld;
      if (intent.jumpPressed) this.jumpBuf = 0.18;
      if (intent.attackPressed) this.attackBuf = 0.2;
      if (intent.shootPressed) this.shootBuf = 0.17;
      if (intent.specialPressed) this.specialBuf = 0.17;
      if (intent.leftPressed) this.registerTap(-1, game);
      if (intent.rightPressed) this.registerTap(1, game);
      this.moveDir = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
      this.wantBlock = !!intent.block;
    }

    if (canControl && this.action === "attack" && this.attackBuf > 0 && this.comboStep < 2) {
      this.comboQueued = true;
      this.attackBuf = 0;
    }

    if (canControl && this.action === null && this.dashTimer <= 0) {
      this.facing = sign(opp.x - this.x) || this.facing;
      if (this.specialBuf > 0 && this.energy >= 100) {
        this.startSpecial(game);
      } else if (this.attackBuf > 0 && this.attackCd <= 0) {
        this.startAttack(game);
      } else if (this.shootBuf > 0 && this.shootCd <= 0 && this.energy >= 25) {
        this.startShoot(game);
      } else if (
        this.jumpBuf > 0 &&
        (this.grounded || this.coyote > 0 || this.jumpsUsed < 2)
      ) {
        var airJump = !this.grounded && this.coyote <= 0;
        this.jump(game, airJump);
      }
    }

    // 松开跳跃键可以控制跳跃高度
    if (!this.jumpHeld && this.vy < -260 && !this.jumpCut) {
      this.vy *= 0.58;
      this.jumpCut = true;
    }

    var wasBlocking = this.blocking;
    this.blocking =
      canControl &&
      this.action === null &&
      this.grounded &&
      this.wantBlock &&
      this.dashTimer <= 0 &&
      this.hurtTimer <= 0;

    if (this.blocking) {
      if (!wasBlocking) this.blockTime = 0;
      else this.blockTime += dt;
    } else {
      this.blockTime = 0;
    }

    if (this.action) {
      this.actionTime += dt;
      this.updateAction(opp, game);
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.vx = this.dashDir * (this.grounded ? 960 : 860);
      if (!this.grounded) this.vy = Math.min(this.vy, 50);
      this.moving = true;
      this.walkPhase += dt * 22;
      this.blocking = false;
      this.blockTime = 0;
      this.dashFxTimer = (this.dashFxTimer || 0) - dt;
      if (this.dashFxTimer <= 0) {
        this.dashFxTimer = 0.035;
        Fx.add({
          x: this.x - this.dashDir * rand(0, 28),
          y: this.y - rand(12, this.def.drawHeight || 220),
          vx: -this.dashDir * rand(70, 150),
          vy: rand(-24, 24),
          gravity: 0,
          life: 0.26,
          size: rand(3, 7),
          color: "#fff3c4",
          type: "spark",
          alpha: 0.55
        });
      }
      if (this.dashTimer <= 0) this.vx *= 0.45;
    } else if (this.blocking) {
      this.vx *= Math.pow(0.0001, dt);
    } else if (this.action) {
      this.vx *= Math.pow(0.04, dt);
    } else if (canControl) {
      var maxSpeed = this.def.speed;
      if (this.moveDir !== 0) {
        var accel = this.grounded ? 4300 : 2600;
        this.vx += this.moveDir * accel * dt;
        this.vx = clamp(this.vx, -maxSpeed, maxSpeed);
        if (this.grounded) {
          var speedRatio = Math.min(1, Math.abs(this.vx) / maxSpeed);
          this.walkPhase += dt * (11 + 5 * speedRatio);
          this.moving = true;
        }
      } else {
        this.vx *= Math.pow(this.grounded ? 0.0005 : 0.3, dt);
      }
    } else {
      this.vx *= Math.pow(0.2, dt);
    }

    if (this.moving && this.grounded && this.dashTimer <= 0) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.16;
        Fx.add({
          x: this.x + rand(-16, 16),
          y: FLOOR - 2,
          vx: -this.moveDir * rand(8, 30),
          vy: rand(-30, -10),
          gravity: 60,
          life: 0.34,
          size: rand(3, 6),
          color: "#e8c47a",
          type: "dust",
          alpha: 0.42
        });
      }
    }

    this.idleFxTimer -= dt;
    if (
      this.idleFxTimer <= 0 &&
      canControl &&
      !this.action &&
      !this.blocking &&
      this.grounded &&
      Math.abs(this.vx) < 20
    ) {
      this.idleFxTimer = rand(2.4, 4.2);
      this.spawnIdleFlourish();
    }

    this.updatePhysics(dt, game);
  };

  Fighter.prototype.updatePhysics = function (dt, game) {
    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.x < 136) {
      this.x = 136;
      this.vx = Math.max(0, this.vx);
    } else if (this.x > W - 136) {
      this.x = W - 136;
      this.vx = Math.min(0, this.vx);
    }

    if (this.y >= FLOOR) {
      if (!this.grounded && this.vy > 360) {
        this.squashX = 1.16;
        this.squashY = 0.84;
        Fx.burst(this.x, FLOOR - 3, {
          count: 7,
          type: "dust",
          colors: ["#e7c6a8", "#fff1dc"],
          speedMin: 20,
          speedMax: 130,
          gravity: 80,
          angle: -Math.PI / 2,
          sizeMin: 4,
          sizeMax: 9
        });
        Sound.sfx.land();
      }
      if (this.y > FLOOR + 2) this.y = FLOOR;
      this.y = FLOOR;
      this.vy = 0;
      this.grounded = true;
      this.airTime = 0;
      this.jumpsUsed = 0;
      this.airDashUsed = false;
      this.jumpCut = false;
    } else {
      this.grounded = false;
      this.airTime += dt;
    }
  };

  Fighter.prototype.jump = function (game, air) {
    if (air && this.jumpsUsed >= 2) return;
    this.vy = -this.def.jump * (air ? 0.84 : 1);
    this.grounded = false;
    this.jumpBuf = 0;
    this.coyote = 0;
    this.jumpCut = false;
    this.jumpsUsed = air ? this.jumpsUsed + 1 : 1;
    if (air) this.airSpin = 0.55;
    this.squashX = air ? 0.92 : 0.86;
    this.squashY = air ? 1.1 : 1.16;
    game.cameraZoom = Math.max(game.cameraZoom || 1, 1.008);

    if (air) {
      Fx.burst(this.x, this.y - 35, {
        count: 12,
        type: "spark",
        colors: ["#ffe08a", "#fffdf7", this.def.accent],
        speedMin: 50,
        speedMax: 190,
        gravity: 420,
        angle: Math.PI / 2,
        sizeMin: 2,
        sizeMax: 6
      });
      Fx.burst(this.x, FLOOR - 4, {
        count: 6,
        type: "dust",
        colors: ["#fff1dc", "#e7c6a8"],
        speedMin: 30,
        speedMax: 110,
        gravity: 80,
        angle: -Math.PI / 2,
        sizeMin: 3,
        sizeMax: 7
      });
      Sound.sfx.airJump();
    } else {
      Fx.burst(this.x, FLOOR - 4, {
        count: 7,
        type: "dust",
        colors: ["#fff1dc", "#e7c6a8"],
        speedMin: 20,
        speedMax: 110,
        gravity: 60,
        angle: -Math.PI / 2,
        sizeMin: 3,
        sizeMax: 7
      });
      Sound.sfx.jump();
    }
  };

  Fighter.prototype.startAttack = function (game, step) {
    step = step || 0;
    var data = ATTACK_STEPS[step] || ATTACK_STEPS[0];
    this.action = "attack";
    this.actionTime = 0;
    this.actionDur = data.dur;
    this.actionHit = false;
    this.actionStepData = data;
    this.comboStep = step;
    this.comboQueued = false;
    this.attackBuf = 0;
    this.attackCd = 0.06;
    this.blocking = false;
    this.facing = sign(game.fighters[1 - this.index].x - this.x) || this.facing;
    this.vx += this.facing * (step === 2 ? 220 : 150);
    this.squashX = 1.06;
    this.squashY = 0.94;
    if (step === 2) {
      game.cameraZoom = Math.max(game.cameraZoom || 1, 1.018);
      game.shake = Math.max(game.shake, 1.8);
      Fx.burst(this.x + this.facing * 30, this.y - (this.def.drawHeight || 220) * 0.55, {
        count: 8,
        type: "spark",
        colors: ["#ffe08a", "#fffdf7"],
        speedMin: 30,
        speedMax: 150,
        gravity: 300,
        sizeMin: 2,
        sizeMax: 5
      });
    }
    Sound.sfx.swing(step);
  };

  Fighter.prototype.startShoot = function (game) {
    this.action = "shoot";
    this.actionTime = 0;
    this.actionDur = 0.3;
    this.actionFired = false;
    this.shootBuf = 0;
    this.energy = Math.max(0, this.energy - 25);
    this.shootCd = 0.52;
    this.blocking = false;
    this.facing = sign(game.fighters[1 - this.index].x - this.x) || this.facing;
    this.vx *= 0.4;
  };

  Fighter.prototype.startSpecial = function (game) {
    this.action = "special";
    this.actionTime = 0;
    this.actionDur = 0.66;
    this.actionFired = false;
    this.specialBuf = 0;
    this.energy = 0;
    this.shootCd = 0.7;
    this.blocking = false;
    this.facing = sign(game.fighters[1 - this.index].x - this.x) || this.facing;
    this.vx = 0;
    game.flash = Math.max(game.flash, 0.18);
    game.cameraZoom = Math.max(game.cameraZoom || 1, 1.026);
    Sound.sfx.special();
    Fx.burst(this.x, this.y - 80, {
      count: 20,
      type: "spark",
      colors: [this.def.accent, this.def.accentSoft, "#ffe08a"],
      speedMin: 60,
      speedMax: 260,
      gravity: -30,
      sizeMin: 4,
      sizeMax: 10
    });
  };

  Fighter.prototype.updateAction = function (opp, game) {
    var p = this.actionTime / this.actionDur;
    var data = this.actionStepData || ATTACK_STEPS[0];

    if (this.action === "attack") {
      if (!this.actionHit && this.actionTime >= data.hitStart && this.actionTime <= data.hitEnd) {
        this.tryMelee(opp, game);
      }
    } else if (this.action === "shoot") {
      if (!this.actionFired && this.actionTime >= 0.08) {
        this.fireShot(game, false);
        this.actionFired = true;
      }
    } else if (this.action === "special") {
      if (!this.actionFired && this.actionTime >= 0.26) {
        this.fireShot(game, true);
        this.actionFired = true;
      }
    }

    if (this.actionTime >= this.actionDur) {
      var wasAttack = this.action === "attack";
      var step = this.comboStep;
      this.action = null;
      if (wasAttack && this.comboQueued && step < 2) {
        this.startAttack(game, step + 1);
      } else {
        if (wasAttack) this.attackCd = step === 2 ? 0.28 : 0.16;
        this.comboQueued = false;
        this.comboStep = 0;
        this.actionStepData = null;
        this.actionTime = 0;
      }
    }

    this.actionProgress = p;
  };

  Fighter.prototype.tryMelee = function (opp, game) {
    if (opp.ko) return;
    var h = this.def.hitHeight || 190;
    var data = this.actionStepData || ATTACK_STEPS[0];
    var reach = data.reach || 170;
    var box = {
      x: this.facing > 0 ? this.x + 18 : this.x - (reach + 18),
      y: this.y - h * 0.92,
      w: reach,
      h: h * 0.76
    };
    if (rectsOverlap(box, opp.getHurtbox())) {
      var res = opp.takeHit(data.dmg * this.def.power, this.x, game, {
        melee: true,
        finisher: this.comboStep === 2,
        combo: this.comboStep
      });
      if (res) {
        this.actionHit = true;
        this.energy = Math.min(100, this.energy + data.energy);
        if (!res.blocked) {
          this.energy = Math.min(100, this.energy + 2);
          if (this.comboStep === 1) {
            Fx.text(this.x, this.y - (this.def.drawHeight || 220) - 22, "2 连击！", "#ffb340", 21);
          } else if (this.comboStep === 2) {
            Fx.text(this.x, this.y - (this.def.drawHeight || 220) - 24, "3 连击！", "#e8950c", 23);
          }
        }
        if (this.comboStep === 2) {
          game.cameraZoom = Math.max(game.cameraZoom || 1, 1.028);
          game.shake = Math.max(game.shake, 13);
        }
      }
    }
  };

  Fighter.prototype.fireShot = function (game, big) {
    var dir = this.facing;
    var artH = this.def.drawHeight || 220;
    var sx = this.x + dir * artH * (big ? 0.42 : 0.36);
    var sy = this.y - artH * (big ? 0.55 : 0.52);
    var shot = new MilkShot(this, sx, sy, dir * (big ? 540 : 640), big ? -30 : -40, big);
    game.shots.push(shot);
    this.squashX = 0.9;
    this.squashY = 1.08;
    game.shake = Math.max(game.shake, big ? 14 : 3.5);
    if (!big) {
      Sound.sfx.shoot();
      Fx.burst(sx, sy, {
        count: 6,
        type: "drop",
        colors: ["#fffdf7", this.def.accent],
        speedMin: 30,
        speedMax: 150,
        gravity: 200,
        angle: dir > 0 ? 0 : Math.PI,
        sizeMin: 2,
        sizeMax: 5
      });
    } else {
      game.flash = Math.max(game.flash, 0.24);
      Fx.burst(sx, sy, {
        count: 18,
        type: "heart",
        colors: [this.def.accent, "#fffdf7", "#ffe08a"],
        speedMin: 50,
        speedMax: 280,
        gravity: 250,
        angle: dir > 0 ? 0 : Math.PI,
        sizeMin: 3,
        sizeMax: 8
      });
    }
  };

  Fighter.prototype.takeHit = function (dmg, fromX, game, opts) {
    opts = opts || {};
    if (this.ko || this.invuln > 0 || game.phase !== "fight") return null;

    var blocked = this.blocking && this.grounded;
    var perfect = blocked && this.blockTime < 0.16;
    var actual = blocked ? dmg * (perfect ? 0.16 : 0.5) : dmg;
    actual = Math.max(1, Math.round(actual));

    this.health = clamp(this.health - actual, 0, 100);
    this.action = null;
    this.dashTimer = 0;
    this.blocking = false;
    this.comboQueued = false;
    this.blockTime = 0;
    this.squashX = blocked ? 1.04 : opts.finisher ? 1.28 : 1.2;
    this.squashY = blocked ? 0.96 : opts.finisher ? 0.74 : 0.8;
    this.hitFlash = blocked ? 0.06 : 0.13;

    var dir = sign(this.x - fromX) || 1;
    if (blocked) {
      this.vx = dir * (perfect ? 90 : 150);
      this.hurtTimer = perfect ? 0.06 : 0.1;
      this.invuln = perfect ? 0.2 : 0.14;
      this.energy = Math.min(100, this.energy + (perfect ? 24 : 12));
      game.shake = Math.max(game.shake, perfect ? 8 : 3);
      game.hitstop = Math.max(game.hitstop, perfect ? 0.055 : 0.03);
      game.cameraZoom = Math.max(game.cameraZoom || 1, perfect ? 1.02 : 1.006);
      if (perfect) {
        game.flash = Math.max(game.flash, 0.14);
        Sound.sfx.perfect();
      } else {
        Sound.sfx.block();
      }
      Fx.burst(this.x - dir * 22, this.y - (this.def.drawHeight || 220) * 0.45, {
        count: perfect ? 20 : 9,
        type: "spark",
        colors: perfect ? ["#fffdf7", "#ffe08a", "#ffd45e"] : ["#fffdf7", this.def.accentSoft, "#ffd15e"],
        speedMin: 50,
        speedMax: perfect ? 280 : 190,
        gravity: 500,
        sizeMin: 2,
        sizeMax: perfect ? 8 : 5
      });
      Fx.text(
        this.x,
        this.y - (this.def.drawHeight || 220) - 6,
        perfect ? "完美防御!" : "挡住啦",
        perfect ? "#ffcf4d" : "#fffdf2",
        perfect ? 25 : 20
      );
    } else {
      var heavy = !!opts.finisher;
      var comboHit = typeof opts.combo === "number" && !heavy;
      this.vx = dir * (opts.big ? 430 : heavy ? 360 : comboHit ? 200 : 240 + dmg * 7);
      this.vy = Math.min(this.vy, opts.big ? -420 : heavy ? -320 : comboHit ? -120 : -160 - dmg * 3);
      this.grounded = false;
      this.hurtTimer = opts.big ? 0.42 : heavy ? 0.4 : 0.3;
      this.invuln = opts.big ? 0.45 : heavy ? 0.32 : 0.2;
      this.energy = Math.min(100, this.energy + 5);
      game.shake = Math.max(game.shake, opts.big ? 18 : heavy ? 15 : 8);
      game.hitstop = Math.max(game.hitstop, opts.big ? 0.11 : heavy ? 0.085 : 0.055);
      game.flash = Math.max(game.flash, opts.big ? 0.2 : heavy ? 0.12 : 0.06);
      game.cameraZoom = Math.max(game.cameraZoom || 1, opts.big ? 1.045 : heavy ? 1.035 : 1.01);
      Sound.sfx.hit(heavy);
      Fx.burst(this.x, this.y - (this.def.drawHeight || 220) * 0.46, {
        count: opts.big ? 26 : heavy ? 22 : 14,
        type: "star",
        colors: ["#ffe08a", "#fffdf7", this.def.accent, "#ffc93c"],
        speedMin: 80,
        speedMax: opts.big ? 460 : heavy ? 360 : 260,
        gravity: 750,
        sizeMin: 3,
        sizeMax: opts.big ? 11 : heavy ? 10 : 7,
        up: 80
      });
      Fx.text(
        this.x,
        this.y - (this.def.drawHeight || 220) - 8,
        "-" + actual,
        opts.big ? "#ffcf4d" : heavy ? "#e8950c" : "#e08a16",
        opts.big ? 36 : heavy ? 32 : 27
      );
    }

    if (this.health <= 0) {
      this.ko = true;
      this.koTimer = 0;
      this.tilt = 0;
      this.hurtTimer = 0;
      this.vx = dir * 240;
      this.vy = -220;
      this.grounded = false;
      game.onKO(this, fromX);
    }
    return { blocked: blocked, actual: actual };
  };

  /* ------------------------------------------------------------------
     电脑对手 AI
     ------------------------------------------------------------------ */
  function BabyAI() {
    this.timer = rand(0.4, 0.8);
    this.moveDir = 0;
    this.blockTimer = 0;
    this.intent = {
      left: false,
      right: false,
      block: false,
      jumpHeld: true,
      leftPressed: false,
      rightPressed: false,
      jumpPressed: false,
      attackPressed: false,
      shootPressed: false,
      specialPressed: false
    };
  }

  BabyAI.prototype.update = function (dt, self, opp, game) {
    var I = this.intent;
    I.left = I.right = I.block = false;
    I.jumpPressed = I.attackPressed = I.shootPressed = I.specialPressed = false;
    I.leftPressed = I.rightPressed = false;
    I.jumpHeld = true;

    if (game.phase !== "fight" || self.ko) return I;

    var dist = opp.x - self.x;
    var adist = Math.abs(dist);
    this.timer -= dt;
    this.blockTimer = Math.max(0, this.blockTimer - dt);

    // 有奶弹飞过来的时候，偶尔跳起来躲
    if (self.grounded) {
      for (var i = 0; i < game.shots.length; i++) {
        var s = game.shots[i];
        if (s.owner === self.index || !s.alive) continue;
        if (Math.abs(s.x - self.x) < 230 && sign(s.vx) === sign(self.x - s.x)) {
          if (Math.random() < dt * 4.5) I.jumpPressed = true;
          break;
        }
      }
    }

    if (this.timer <= 0) {
      this.timer = rand(0.2, 0.4);
      this.moveDir = 0;

      // 血量低的时候偶尔怂一下
      var cautious = self.health < 28 && Math.random() < 0.3;

      if (adist > 210) {
        if (!cautious) this.moveDir = sign(dist);
        if (self.energy >= 100 && Math.random() < 0.6) {
          I.specialPressed = true;
        } else if (self.energy >= 25 && self.shootCd <= 0 && Math.random() < 0.5) {
          I.shootPressed = true;
        } else if (Math.random() < 0.12) {
          I.jumpPressed = true;
        }
      } else if (adist < 108) {
        if (self.energy >= 100 && Math.random() < 0.8) {
          I.specialPressed = true;
        } else if (self.attackCd <= 0 && Math.random() < 0.62) {
          I.attackPressed = true;
        } else if (Math.random() < 0.24) {
          this.moveDir = -sign(dist);
        }
        if (opp.action === "attack" && Math.random() < 0.34) {
          this.blockTimer = 0.3;
        }
      } else {
        if (!cautious) this.moveDir = sign(dist);
        if (self.energy >= 100 && Math.random() < 0.7) {
          I.specialPressed = true;
        } else if (self.attackCd <= 0 && Math.random() < 0.3) {
          I.attackPressed = true;
        } else if (self.energy >= 25 && self.shootCd <= 0 && Math.random() < 0.4) {
          I.shootPressed = true;
        } else if (Math.random() < 0.08) {
          I.jumpPressed = true;
        }
        if (opp.action === "attack" && Math.random() < 0.22) {
          this.blockTimer = 0.28;
        }
      }

      if (self.health < 26 && adist < 170 && Math.random() < 0.18) {
        this.moveDir = -sign(dist);
      }
    }

    if (this.blockTimer > 0) {
      I.block = true;
      this.moveDir = 0;
    }

    // 别把自己逼进墙角
    if (self.x < 265 && this.moveDir < 0) this.moveDir = 1;
    if (self.x > W - 265 && this.moveDir > 0) this.moveDir = -1;

    I.left = this.moveDir < 0;
    I.right = this.moveDir > 0;
    return I;
  };

  /* ------------------------------------------------------------------
     游戏流程
     ------------------------------------------------------------------ */
  var Game = {
    phase: "home",
    paused: false,
    mode: "1p",
    fighters: [],
    shots: [],
    round: 1,
    score: [0, 0],
    timer: 60,
    countdown: 3.5,
    lastCountdownLabel: "",
    phaseTimer: 0,
    roundWinner: null,
    roundReason: "ko",
    matchWinner: -1,
    resultShown: false,
    hitstop: 0,
    shake: 0,
    flash: 0,
    cameraZoom: 1,
    time: 0,
    lastHudTimer: -1,

    isActive: function () {
      return (
        this.phase === "fight" ||
        this.phase === "countdown" ||
        this.phase === "roundover" ||
        this.phase === "matchover"
      );
    },

    start: function (p1def, p2def) {
      this.mode = mode;
      this.fighters = [new Fighter(p1def, 0), new Fighter(p2def, 1)];
      if (mode === "1p") this.fighters[1].ai = new BabyAI();
      this.score = [0, 0];
      this.round = 1;
      this.matchWinner = -1;
      this.resultShown = false;
      this.paused = false;
      this.shots = [];
      Fx.clear();
      ui.hud.classList.remove("hidden");
      ui.touch.classList.toggle("show", isTouch && mode === "1p");
      showScreen(null);
      setupHudForMatch(p1def, p2def);
      this.startRound();
      maybeShowRotateGate();
    },

    startRound: function () {
      this.fighters.forEach(function (f) {
        f.reset();
      });
      this.shots = [];
      Fx.clear();
      this.timer = 60;
      this.countdown = 3.5;
      this.lastCountdownLabel = "";
      this.phase = "countdown";
      this.phaseTimer = 0;
      this.roundWinner = null;
      this.roundReason = "ko";
      this.hitstop = 0;
      this.shake = 0;
      this.flash = 0;
      this.cameraZoom = 1;
      this.paused = false;
      this.lastHudTimer = -1;
      updateHudRound();
      updateHud();
    },

    beginMatchEnd: function () {
      if (this.phase === "matchover") return;
      this.phase = "matchover";
      this.phaseTimer = 1.5;
      this.matchWinner = this.score[0] > this.score[1] ? 0 : 1;
      this.fighters[this.matchWinner].celebrate = true;
      Fx.confetti(110, -30);
      Sound.sfx.win();
      this.shake = Math.max(this.shake, 6);
    },

    endRound: function (winner, reason) {
      if (this.phase !== "fight") return;
      this.phase = "roundover";
      this.phaseTimer = reason === "ko" ? 2.35 : 2.15;
      this.roundWinner = winner;
      this.roundReason = reason;
      if (winner === 0 || winner === 1) {
        this.score[winner] += 1;
        this.fighters[winner].celebrate = true;
      }
      updateHudRound();
      if (reason === "time") {
        Sound.sfx.beepLow();
        this.shake = Math.max(this.shake, 5);
      }
      if (reason === "ko") {
        Fx.confetti(36, -20);
      }
    },

    onKO: function (loser, fromX) {
      if (this.phase !== "fight") return;
      var winner = 1 - loser.index;
      Sound.sfx.ko();
      this.shake = 24;
      this.flash = 0.42;
      this.hitstop = 0.16;
      this.cameraZoom = Math.max(this.cameraZoom, 1.05);
      Fx.burst(loser.x, loser.y - 100, {
        count: 30,
        type: "star",
        colors: ["#ffe08a", "#fffdf7", loser.def.accent, "#ffc93c"],
        speedMin: 100,
        speedMax: 500,
        gravity: 600,
        sizeMin: 4,
        sizeMax: 13,
        big: true
      });
      this.endRound(winner, "ko");
    },

    togglePause: function () {
      if (gateActive) return;
      if (!(this.phase === "fight" || this.phase === "countdown" || this.phase === "roundover")) return;
      if (activeScreen === "result" || activeScreen === "select" || activeScreen === "home") return;
      this.paused = !this.paused;
      if (this.paused) {
        showScreen("pause");
        ui.touch.classList.remove("show");
      } else {
        showScreen(null);
        ui.touch.classList.toggle("show", isTouch && this.mode === "1p");
      }
    },

    quit: function () {
      this.phase = "home";
      this.paused = false;
      this.fighters = [];
      this.shots = [];
      Fx.clear();
      Input.clear();
      enterHome();
    },

    makeIntent: function (i, dt) {
      var f = this.fighters[i];
      if (f.ai) return f.ai.update(dt, f, this.fighters[1 - i], this);
      return {
        left: Input.isDown(i, "left"),
        right: Input.isDown(i, "right"),
        block: Input.isDown(i, "block"),
        jumpHeld: Input.isDown(i, "jump"),
        leftPressed: Input.consume(i, "left"),
        rightPressed: Input.consume(i, "right"),
        jumpPressed: Input.consume(i, "jump"),
        attackPressed: Input.consume(i, "attack"),
        shootPressed: Input.consume(i, "shoot"),
        specialPressed: Input.consume(i, "special")
      };
    },

    updateFighters: function (dt, allowInput) {
      for (var i = 0; i < this.fighters.length; i++) {
        var f = this.fighters[i];
        var intent = allowInput ? this.makeIntent(i, dt) : null;
        f.update(dt, this.fighters[1 - i], intent, this);
      }
      this.separateFighters();
    },

    separateFighters: function () {
      if (this.fighters.length < 2) return;
      var a = this.fighters[0];
      var b = this.fighters[1];
      if (a.ko || b.ko) return;
      var dx = b.x - a.x;
      if (Math.abs(dx) < 176 && Math.abs(a.y - b.y) < 100) {
        var dir = dx >= 0 ? 1 : -1;
        var push = (176 - Math.abs(dx)) * 0.38;
        a.x -= dir * push;
        b.x += dir * push;
        a.x = clamp(a.x, 136, W - 136);
        b.x = clamp(b.x, 136, W - 136);
      }
    },

    update: function (realDt) {
      if (this.paused) return;
      this.time += realDt;
      this.shake = Math.max(0, this.shake - realDt * 34);
      this.flash = Math.max(0, this.flash - realDt * 1.7);

      if (!this.isActive()) return;

      this.cameraZoom = lerp(this.cameraZoom, 1, Math.min(1, realDt * 7));
      if (this.hitstop > 0) {
        this.hitstop -= realDt;
        Fx.update(realDt * 0.25);
        return;
      }

      if (this.phase === "countdown") {
        this.countdown -= realDt;
        var label =
          this.countdown > 2.5
            ? "3"
            : this.countdown > 1.5
            ? "2"
            : this.countdown > 0.5
            ? "1"
            : "开始！";
        if (label !== this.lastCountdownLabel) {
          this.lastCountdownLabel = label;
          if (label === "开始！") Sound.sfx.go();
          else Sound.sfx.count();
        }
        if (this.countdown <= 0) {
          this.phase = "fight";
          this.timer = 60;
          this.flash = 0.12;
        }
        this.updateFighters(realDt, false);
        Fx.update(realDt);
        updateHud();
        return;
      }

      Input.update(realDt);

      if (this.phase === "fight") {
        var dt = realDt;
        this.timer = Math.max(0, this.timer - dt);
        this.updateFighters(dt, true);
        this.updateShots(dt);

        if (this.timer <= 0) {
          var w = null;
          if (this.fighters[0].health > this.fighters[1].health) w = 0;
          else if (this.fighters[1].health > this.fighters[0].health) w = 1;
          this.endRound(w, "time");
        }
        updateHud();
      } else if (this.phase === "roundover" || this.phase === "matchover") {
        var slow = this.phase === "roundover" ? 0.55 : 1;
        this.updateFighters(realDt * slow, false);
        this.updateShots(realDt * slow);
        this.phaseTimer -= realDt;
        if (this.phase === "roundover" && this.phaseTimer <= 0) {
          if (this.score[0] >= 2 || this.score[1] >= 2) {
            this.beginMatchEnd();
          } else {
            if (this.roundWinner === 0 || this.roundWinner === 1) this.round += 1;
            this.startRound();
          }
        } else if (this.phase === "matchover" && this.phaseTimer <= 0 && !this.resultShown) {
          this.resultShown = true;
          showResult();
        }
        updateHud();
      }

      Fx.update(realDt);
    },

    updateShots: function (dt) {
      for (var i = this.shots.length - 1; i >= 0; i--) {
        var s = this.shots[i];
        s.update(dt, this);
        if (!s.alive) this.shots.splice(i, 1);
      }
      for (var a = 0; a < this.shots.length; a++) {
        for (var b = a + 1; b < this.shots.length; b++) {
          var s1 = this.shots[a];
          var s2 = this.shots[b];
          if (!s1.alive || !s2.alive || s1.owner === s2.owner) continue;
          var dx = s1.x - s2.x;
          var dy = s1.y - s2.y;
          var rr = s1.r + s2.r;
          if (dx * dx + dy * dy < rr * rr) {
            s1.alive = false;
            s2.alive = false;
            Fx.burst((s1.x + s2.x) / 2, (s1.y + s2.y) / 2, {
              count: 16,
              type: "drop",
              colors: ["#fffdf7", s1.def.accent, s2.def.accent],
              speedMin: 40,
              speedMax: 260,
              gravity: 400,
              sizeMin: 3,
              sizeMax: 8
            });
            Sound.sfx.pop();
          }
        }
      }
      for (var k = this.shots.length - 1; k >= 0; k--) {
        if (!this.shots[k].alive) this.shots.splice(k, 1);
      }
    }
  };

  Game.restart = function () {
    var defs = this.fighters.length === 2 ? [this.fighters[0].def, this.fighters[1].def] : null;
    if (!defs) defs = [BabyArt.byId[selection.p1], BabyArt.byId[selection.p2]];
    showScreen(null);
    this.start(defs[0], defs[1]);
  };

  /* ------------------------------------------------------------------
     绘制场景
     ------------------------------------------------------------------ */
  function drawShadow(c, x, airHeight, widthScale) {
    var k = clamp(1 - airHeight / 420, 0.4, 1);
    var s = (widthScale || 1) * k;
    c.save();
    c.globalAlpha = 0.17 * k;
    c.fillStyle = "#6b4a3a";
    ellipse(c, x, FLOOR + 4, 68 * s, 14 * s);
    c.fill();
    c.restore();
  }

  function drawEnergyAura(c, f) {
    if (f.energy < 100 || f.ko) return;
    var artH = f.def.drawHeight || 220;
    var cy = f.y - artH * 0.46;
    var rr = artH * 0.46;
    var pulse = (Math.sin(f.time * 6) + 1) / 2;
    var g = c.createRadialGradient(f.x, cy, 10, f.x, cy, rr);
    g.addColorStop(0, "rgba(255,236,160," + (0.22 + pulse * 0.12) + ")");
    g.addColorStop(0.65, "rgba(255,214,110,0.12)");
    g.addColorStop(1, "rgba(255,214,110,0)");
    c.save();
    c.fillStyle = g;
    c.beginPath();
    c.arc(f.x, cy, rr, 0, TAU);
    c.fill();
    for (var i = 0; i < 4; i++) {
      var a = f.time * 1.6 + (i * TAU) / 4;
      var sx = f.x + Math.cos(a) * artH * 0.27;
      var sy = cy + Math.sin(a) * artH * 0.33;
      c.globalAlpha = 0.5 + pulse * 0.4;
      c.fillStyle = i % 2 ? "#ffe08a" : "#fffdf7";
      starPath(c, sx, sy, 4, 4 + pulse * 2, 1.4);
      c.fill();
    }
    c.restore();
  }

  function fighterExpression(f) {
    if (f.ko) return "ko";
    if (f.hurtTimer > 0) return "hurt";
    if (f.blocking) return "guard";
    if (f.action === "attack" || f.action === "shoot" || f.action === "special") return "attack";
    if (Game.phase === "roundover" && f.celebrate) return "happy";
    if (Game.phase === "matchover" && f.celebrate) return "happy";
    return "idle";
  }

  function drawFighter(c, f) {
    var airH = FLOOR - f.y;
    drawShadow(c, f.x, airH, (f.def.drawHeight || 220) / 210);
    drawEnergyAura(c, f);

    var drawY = f.y;
    if (f.celebrate && (Game.phase === "roundover" || Game.phase === "matchover")) {
      drawY -= Math.abs(Math.sin(f.time * 7.5)) * 8;
    }

    // 冲刺残影与速度线
    if (
      f.grounded &&
      f.dashTimer <= 0 &&
      !f.action &&
      Math.abs(f.vx) > f.def.speed * 0.86
    ) {
      c.save();
      c.strokeStyle = "rgba(255, 248, 214, 0.65)";
      c.lineWidth = 2;
      c.lineCap = "round";
      for (var ri = 0; ri < 2; ri++) {
        var ry = f.y - 34 - ri * 26;
        var rx = f.x - sign(f.vx) * (38 + ri * 8);
        c.globalAlpha = 0.28 - ri * 0.09;
        c.beginPath();
        c.moveTo(rx, ry);
        c.lineTo(rx - sign(f.vx) * (22 + ri * 8), ry);
        c.stroke();
      }
      c.restore();
    }

    // 冲刺残影与速度线
    if (f.dashTimer > 0) {
      for (var g = 1; g <= 2; g++) {
        c.save();
        c.globalAlpha = 0.16 / g;
        BabyArt.drawBaby(c, f.x - f.dashDir * 24 * g, drawY, f.def, {
          facing: f.facing,
          time: f.time,
          scale: 1,
          vx: f.vx,
          vy: f.vy,
          dashing: true,
          airborne: !f.grounded,
          ghost: true
        });
        c.restore();
      }
      c.save();
      c.strokeStyle = "rgba(255, 248, 214, 0.8)";
      c.lineCap = "round";
      for (var si = 0; si < 3; si++) {
        var ly = f.y - 45 - si * 34 + Math.sin(f.time * 22 + si) * 4;
        var len = 34 + si * 16;
        var lx = f.x - f.dashDir * (42 + si * 15);
        c.globalAlpha = 0.36 - si * 0.08;
        c.lineWidth = 2.5 - si * 0.4;
        c.beginPath();
        c.moveTo(lx, ly);
        c.lineTo(lx - f.dashDir * len, ly);
        c.stroke();
      }
      c.restore();
    }

    c.save();
    if (f.invuln > 0 && f.hurtTimer > 0 && Math.floor(f.time * 26) % 2 === 0) {
      c.globalAlpha = 0.72;
    }
    BabyArt.drawBaby(c, f.x, drawY, f.def, {
      facing: f.facing,
      expression: fighterExpression(f),
      time: f.time,
      scale: 1,
      squashX: f.squashX,
      squashY: f.squashY,
      tilt: f.tilt,
      hitFlash: f.hitFlash,
      blocking: f.blocking,
      blockTime: f.blockTime,
      attacking: f.action === "attack",
      attackProgress: f.action === "attack" ? f.actionTime / f.actionDur : 0,
      comboStep: f.comboStep,
      finisher: f.comboStep === 2,
      shooting: f.action === "shoot" || f.action === "special",
      shootProgress: f.action === "shoot" ? f.actionTime / f.actionDur : 0,
      moving: f.moving,
      walkPhase: f.walkPhase,
      vx: f.vx,
      vy: f.vy,
      dashing: f.dashTimer > 0,
      airSpin: f.airSpin,
      celebrate: f.celebrate,
      airborne: !f.grounded
    });
    c.restore();

    // 胜利的小皇冠
    if (
      f.celebrate &&
      (Game.phase === "roundover" || Game.phase === "matchover") &&
      !f.ko
    ) {
      var cy = f.y - (f.def.drawHeight || 220) - 10 - Math.abs(Math.sin(f.time * 3)) * 4;
      c.save();
      c.translate(f.x, cy);
      c.rotate(Math.sin(f.time * 2.4) * 0.08);
      c.fillStyle = "#ffd45e";
      c.strokeStyle = "#fff7e0";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-22, 8);
      c.lineTo(-22, -12);
      c.lineTo(-9, -1);
      c.lineTo(0, -18);
      c.lineTo(9, -1);
      c.lineTo(22, -12);
      c.lineTo(22, 8);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = "#f5b52e";
      c.beginPath();
      c.arc(0, 2, 3.4, 0, TAU);
      c.fill();
      c.fillStyle = "#a9781e";
      c.beginPath();
      c.arc(-13, 2, 2.6, 0, TAU);
      c.fill();
      c.beginPath();
      c.arc(13, 2, 2.6, 0, TAU);
      c.fill();
      c.restore();
    }
  }

  function drawArena(c) {
    var f1 = Game.fighters[0];
    var f2 = Game.fighters[1];
    if (!f1 || !f2) return;

    // 后面的先画，避免重叠时穿帮
    var order = f1.x <= f2.x ? [f1, f2] : [f2, f1];
    order.forEach(function (f) {
      drawFighter(c, f);
    });

    Game.shots.forEach(function (s) {
      s.draw(c);
    });

    Fx.draw(c);
  }

  function drawDemo(c) {
    var t = demoTime;
    var p1 = BabyArt.byId[selection.p1] || BabyArt.roster[0];
    var p2 = BabyArt.byId[selection.p2] || BabyArt.roster[1];
    var x1 = 225;
    var x2 = 1055;
    var hop1 = Math.abs(Math.sin(t * 1.7)) * 5;
    var hop2 = Math.abs(Math.sin(t * 1.7 + 1.4)) * 5;

    drawShadow(c, x1, hop1, p1.drawHeight / 210);
    drawShadow(c, x2, hop2, p2.drawHeight / 210);

    BabyArt.drawBaby(c, x1, FLOOR - hop1, p1, {
      facing: 1,
      expression: "idle",
      time: t + 0.7,
      scale: 1,
      squashX: 1,
      squashY: 1
    });
    BabyArt.drawBaby(c, x2, FLOOR - hop2, p2, {
      facing: -1,
      expression: "idle",
      time: t + 2.1,
      scale: 1,
      squashX: 1,
      squashY: 1
    });

    c.save();
    c.globalAlpha = 0.18 + Math.sin(t * 1.3) * 0.06;
    c.fillStyle = "#e0a11a";
    heartPath(c, 640, 300, 26);
    c.fill();
    c.globalAlpha = 0.5;
    c.fillStyle = "#fffdf7";
    c.font = '900 13px ' + FONT;
    c.textAlign = "center";
    c.letterSpacing = "4px";
    c.fillText("VS", 640, 352);
    c.restore();
  }

  function drawBannerText(c, text, sub, scale, color) {
    c.save();
    c.translate(W / 2, 250);
    c.scale(scale, scale);
    c.textAlign = "center";
    c.textBaseline = "middle";

    c.save();
    c.translate(0, 10);
    c.font = '900 132px ' + FONT;
    c.fillStyle = "rgba(110, 60, 60, 0.18)";
    c.fillText(text, 0, 0);
    c.restore();

    c.font = '900 132px ' + FONT;
    c.lineJoin = "round";
    c.lineWidth = 28;
    c.strokeStyle = "#fffdf8";
    c.strokeText(text, 0, 0);
    c.lineWidth = 8;
    c.strokeStyle = color || "#df9a12";
    c.strokeText(text, 0, 0);
    c.fillStyle = color || "#df9a12";
    c.fillText(text, 0, 0);

    if (sub) {
      c.font = '900 22px ' + FONT;
      c.lineWidth = 10;
      c.strokeStyle = "rgba(255,253,248,0.96)";
      c.strokeText(sub, 0, 92);
      c.fillStyle = "#8a6b62";
      c.fillText(sub, 0, 92);
    }
    c.restore();
  }

  function drawBanners(c) {
    if (Game.phase === "countdown") {
      var label = Game.lastCountdownLabel || "3";
      var frac = Game.countdown % 1;
      var pop = label === "开始！" ? 1 : 0.9 + frac * 0.18;
      drawBannerText(
        c,
        label,
        label === "开始！" ? "奶瓶准备好，冲呀！" : "第 " + Game.round + " 局 · 读秒中",
        pop,
        label === "开始！" ? "#ffab3d" : "#df9a12"
      );
    } else if (Game.phase === "roundover") {
      var title = Game.roundReason === "ko" ? "KO!" : "时间到！";
      var sub = "";
      if (Game.roundWinner === 0 || Game.roundWinner === 1) {
        var winner = Game.fighters[Game.roundWinner];
        sub = winner.def.name + " 赢下这一局！";
        if (Game.roundReason === "time") title = "时间到！";
      } else {
        title = "平局！";
        sub = "两个小家伙都累坏了，再来一局～";
      }
      var appear = clamp((2.4 - Game.phaseTimer) / 0.22, 0, 1);
      var scale = 0.7 + appear * 0.3 + Math.sin(Game.time * 2) * 0.008;
      var alpha = clamp(Game.phaseTimer * 2.2, 0, 1);
      c.save();
      c.globalAlpha = alpha;
      drawBannerText(c, title, sub, scale, Game.roundReason === "ko" ? "#e59612" : "#f0a03a");
      c.restore();
    }
  }

  function drawVignette(c) {
    var g = c.createRadialGradient(W / 2, H * 0.44, H * 0.36, W / 2, H * 0.52, W * 0.7);
    g.addColorStop(0, "rgba(90, 50, 40, 0)");
    g.addColorStop(0.72, "rgba(90, 50, 40, 0.03)");
    g.addColorStop(1, "rgba(90, 50, 40, 0.2)");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }

  Game.draw = function () {
    setTransform();
    ctx.clearRect(0, 0, W, H);

    var shakeX = Game.shake > 0 ? rand(-Game.shake, Game.shake) : 0;
    var shakeY = Game.shake > 0 ? rand(-Game.shake, Game.shake) * 0.6 : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    var z = Game.cameraZoom || 1;
    if (Math.abs(z - 1) > 0.0005) {
      ctx.translate(W / 2, H / 2);
      ctx.scale(z, z);
      ctx.translate(-W / 2, -H / 2);
    }
    ctx.drawImage(bgCanvas, 0, 0, W, H);
    drawBubbles(ctx);

    if (Game.fighters.length === 2) {
      drawArena(ctx);
    } else {
      drawDemo(ctx);
    }
    ctx.restore();

    drawVignette(ctx);

    if (Game.flash > 0.001) {
      ctx.fillStyle = "rgba(255, 253, 245, " + clamp(Game.flash, 0, 0.6) + ")";
      ctx.fillRect(0, 0, W, H);
    }

    drawBanners(ctx);
  };

  /* ------------------------------------------------------------------
     界面逻辑
     ------------------------------------------------------------------ */
  function showScreen(name) {
    Object.keys(screens).forEach(function (key) {
      screens[key].classList.toggle("active", key === name);
    });
    activeScreen = name || "none";
    document.body.classList.toggle("menu-open", !!name);
  }

  function updateHudRound() {
    ui.round.textContent = "第 " + Game.round + " 局";
    [ui.p1Dots, ui.p2Dots].forEach(function (host, idx) {
      var won = Game.score[idx];
      Array.prototype.forEach.call(host.children, function (dot, i) {
        dot.classList.toggle("won", i < won);
      });
    });
  }

  function setupHudForMatch(def1, def2) {
    ui.p1Name.textContent = def1.name;
    ui.p2Name.textContent = def2.name;
    BabyArt.drawPortrait(ui.p1Avatar, def1);
    BabyArt.drawPortrait(ui.p2Avatar, def2);
    ui.p1Side.classList.remove("full");
    ui.p2Side.classList.remove("full");
    updateHudRound();
  }

  function updateHud() {
    if (!Game.fighters || Game.fighters.length < 2) return;
    var a = Game.fighters[0];
    var b = Game.fighters[1];
    var ahp = clamp(a.health, 0, 100);
    var bhp = clamp(b.health, 0, 100);

    ui.p1Hp.style.transform = "scaleX(" + ahp / 100 + ")";
    ui.p2Hp.style.transform = "scaleX(" + bhp / 100 + ")";
    ui.p1Ghost.style.transform = "scaleX(" + clamp(a.ghostHealth, 0, 100) / 100 + ")";
    ui.p2Ghost.style.transform = "scaleX(" + clamp(b.ghostHealth, 0, 100) / 100 + ")";
    ui.p1HpText.textContent = Math.ceil(ahp);
    ui.p2HpText.textContent = Math.ceil(bhp);
    ui.p1Energy.style.transform = "scaleX(" + clamp(a.energy, 0, 100) / 100 + ")";
    ui.p2Energy.style.transform = "scaleX(" + clamp(b.energy, 0, 100) / 100 + ")";
    ui.p1Side.classList.toggle("full", a.energy >= 100);
    ui.p2Side.classList.toggle("full", b.energy >= 100);

    var timerVal = Math.ceil(Game.timer);
    ui.timer.textContent = String(timerVal);
    ui.timer.classList.toggle("low", Game.phase === "fight" && Game.timer <= 10);
    ui.round.textContent = "第 " + Game.round + " 局";
  }

  function buildBabyCards(host, side) {
    host.innerHTML = "";
    BabyArt.roster.forEach(function (def) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "baby-card";
      btn.dataset.id = def.id;
      btn.style.setProperty("--card-accent", def.accent);
      btn.style.setProperty("--card-tint", def.accentSoft);
      btn.setAttribute("aria-pressed", "false");
      btn.setAttribute("aria-label", def.name + "，" + def.role);

      var cv = document.createElement("canvas");
      cv.width = 160;
      cv.height = 160;
      cv.setAttribute("aria-hidden", "true");

      var name = document.createElement("span");
      name.className = "card-name";
      name.textContent = def.name;

      var role = document.createElement("span");
      role.className = "card-role";
      role.textContent = def.role;

      var stats = document.createElement("div");
      stats.className = "card-stats";
      def.stats.forEach(function (stat) {
        var row = document.createElement("div");
        row.className = "card-stat";
        var label = document.createElement("span");
        label.textContent = stat[0];
        var bar = document.createElement("i");
        bar.style.setProperty("--v", stat[1] + "%");
        row.appendChild(label);
        row.appendChild(bar);
        stats.appendChild(row);
      });

      btn.appendChild(cv);
      btn.appendChild(name);
      btn.appendChild(role);
      btn.appendChild(stats);
      btn.addEventListener("click", function () {
        chooseBaby(side, def.id);
      });
      host.appendChild(btn);
      BabyArt.drawPortrait(cv, def);
    });
  }

  function buildCards() {
    buildBabyCards(ui.cardsP1, 1);
    buildBabyCards(ui.cardsP2, 2);
  }

  function chooseBaby(side, id) {
    selection[side === 1 ? "p1" : "p2"] = id;
    refreshSelection();
    Sound.sfx.select();
  }

  function refreshSelection() {
    var p1 = BabyArt.byId[selection.p1] || BabyArt.roster[0];
    var p2 = BabyArt.byId[selection.p2] || BabyArt.roster[1];
    [
      [ui.cardsP1, selection.p1],
      [ui.cardsP2, selection.p2]
    ].forEach(function (pair) {
      Array.prototype.forEach.call(pair[0].querySelectorAll(".baby-card"), function (card) {
        var on = card.dataset.id === pair[1];
        card.classList.toggle("selected", on);
        card.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
    ui.pickerP1Label.textContent = "玩家一";
    ui.pickerP2Label.textContent = mode === "1p" ? "电脑对手" : "玩家二";
    ui.selectedSummary.innerHTML =
      p1.name + ' <span class="mini-vs">VS</span> ' + p2.name;
    var startBtn = document.getElementById("startFightBtn");
    startBtn.textContent = mode === "1p" ? "开始挑战！" : "开 战 ！";
  }

  function enterHome() {
    Game.phase = "home";
    Game.paused = false;
    Game.fighters = [];
    Game.shots = [];
    Fx.clear();
    Input.clear();
    ui.hud.classList.add("hidden");
    ui.touch.classList.remove("show");
    showScreen("home");
  }

  function enterSelect() {
    Game.phase = "home";
    Game.paused = false;
    Game.fighters = [];
    Game.shots = [];
    Fx.clear();
    Input.clear();
    ui.hud.classList.add("hidden");
    ui.touch.classList.remove("show");
    refreshSelection();
    showScreen("select");
  }

  function showResult() {
    var winnerIndex = Game.matchWinner;
    var f = Game.fighters[winnerIndex];
    if (!f) return;
    var def = f.def;
    ui.resultTitle.textContent = def.name + " 获胜！";
    ui.resultSub.textContent =
      "本场比分 " +
      Game.score[0] +
      " : " +
      Game.score[1] +
      (mode === "1p" ? " · 单人挑战" : " · 双人对战");
    ui.resultQuote.textContent = "“" + def.quote + "”";
    BabyArt.drawPortrait(ui.resultAvatar, def, winnerIndex === 0 ? "right" : "left");
    ui.hud.classList.add("hidden");
    ui.touch.classList.remove("show");
    showScreen("result");
  }

  function refreshSoundButton() {
    var on = Sound.isEnabled();
    var icon = on ? "🔊" : "🔇";
    var label = on ? "关闭声音" : "开启声音";
    ui.soundIcon.textContent = icon;
    ui.mobileSoundIcon.textContent = icon;
    ui.soundBtn.classList.toggle("muted", !on);
    ui.mobileSoundBtn.classList.toggle("muted", !on);
    [ui.soundBtn, ui.mobileSoundBtn].forEach(function (btn) {
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
    });
  }

  function toggleSound() {
    Sound.unlock();
    var on = Sound.toggle();
    refreshSoundButton();
    if (on) Sound.sfx.click();
  }

  function isPortraitPhone() {
    return (
      isTouch &&
      window.matchMedia("(orientation: portrait)").matches &&
      Math.min(window.innerWidth, window.innerHeight) <= 760
    );
  }

  function maybeShowRotateGate() {
    if (gateActive) return;
    if (!isPortraitPhone()) return;
    gateActive = true;
    Game.paused = true;
    $("rotateGate").classList.add("show");
  }

  function hideRotateGate(resume) {
    if (!gateActive) return;
    gateActive = false;
    $("rotateGate").classList.remove("show");
    if (resume) {
      Game.paused = false;
    }
  }

  function startSelectedMatch() {
    Sound.unlock();
    Sound.sfx.select();
    var p1 = BabyArt.byId[selection.p1] || BabyArt.roster[0];
    var p2 = BabyArt.byId[selection.p2] || BabyArt.roster[1];
    Game.start(p1, p2);
  }

  function bindUI() {
    document.querySelectorAll(".mode-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Sound.unlock();
        Sound.sfx.click();
        mode = btn.dataset.mode === "2p" ? "2p" : "1p";
        refreshSelection();
        enterSelect();
      });
    });

    $("helpBtn").addEventListener("click", function () {
      Sound.unlock();
      Sound.sfx.click();
      showScreen("help");
    });

    document.querySelectorAll("[data-back]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        Sound.sfx.click();
        enterHome();
      });
    });

    $("startFightBtn").addEventListener("click", startSelectedMatch);

    $("soundBtn").addEventListener("click", toggleSound);
    $("mobileSoundBtn").addEventListener("click", toggleSound);

    $("portraitPlayBtn").addEventListener("click", function () {
      Sound.sfx.click();
      hideRotateGate(true);
    });

    $("pauseFab").addEventListener("click", function () {
      Sound.sfx.click();
      Game.togglePause();
    });

    $("resumeBtn").addEventListener("click", function () {
      Sound.sfx.click();
      if (Game.paused) Game.togglePause();
    });

    $("restartBtn").addEventListener("click", function () {
      Sound.sfx.click();
      Game.paused = false;
      Game.restart();
    });

    $("quitBtn").addEventListener("click", function () {
      Sound.sfx.click();
      Game.quit();
    });

    $("againBtn").addEventListener("click", function () {
      Sound.sfx.click();
      Game.paused = false;
      var defs =
        Game.fighters.length === 2
          ? Game.fighters.map(function (f) {
              return f.def;
            })
          : [BabyArt.byId[selection.p1], BabyArt.byId[selection.p2]];
      showScreen(null);
      Game.start(defs[0], defs[1]);
    });

    $("changeBtn").addEventListener("click", function () {
      Sound.sfx.click();
      enterSelect();
    });

    $("homeBtn").addEventListener("click", function () {
      Sound.sfx.click();
      enterHome();
    });

    var firstGesture = function () {
      Sound.unlock();
    };
    window.addEventListener("pointerdown", firstGesture, { once: true });
    window.addEventListener("keydown", firstGesture, { once: true });
  }

  /* ------------------------------------------------------------------
     启动
     ------------------------------------------------------------------ */
  var lastFrame = 0;

  function loop(now) {
    if (!lastFrame) lastFrame = now;
    var dt = (now - lastFrame) / 1000;
    lastFrame = now;
    dt = clamp(dt, 0, 0.05);

    ambientTime += dt;
    demoTime += dt;
    updateBubbles(dt);
    if (!Game.paused) Game.update(dt);
    Game.draw();

    requestAnimationFrame(loop);
  }

  function init() {
    buildBackground();
    initBubbles();
    resizeCanvas();
    buildCards();
    refreshSelection();
    refreshSoundButton();
    bindTouchControls();
    bindUI();
    enterHome();

    window.addEventListener("resize", function () {
      resizeCanvas();
      if (gateActive && !isPortraitPhone()) hideRotateGate(true);
    });
    window.addEventListener("orientationchange", function () {
      setTimeout(function () {
        resizeCanvas();
        if (gateActive && !isPortraitPhone()) hideRotateGate(true);
      }, 260);
    });

    requestAnimationFrame(loop);
  }

  init();
})();




