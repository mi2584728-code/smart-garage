'use strict';
/* ==========================================================================
   City Garage - saved views and a short video export
   Four camera views can be stored by hand and flown back to with one tap, and
   the scene can be recorded to a short video file that downloads.
   Loaded after replay.js. It only reads and writes the camera object the page
   already uses, so if this file is missing the garage works exactly as before.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || !cam.target) return;
  var canvas = document.getElementById("glcanvas");
  if (!canvas) return;

  var KEY = "citygarage.views.v1";     // where the saved views live between visits
  var SLOTS = 4;
  var NUM = ["1", "2", "3", "4"];
  var CLIP_MS = 6000;                  // how long the exported video is

  function say(msg) { if (typeof toast === "function") toast(msg); }

  /* five extra buttons in the tap row make it one row taller in portrait, so
     the two floating labels step up with it */
  var css = document.createElement("style");
  /* the row now carries twenty-six buttons: six columns keep it at the five
     rows it had before these five were added, instead of a sixth row with a
     single button in it */
  css.textContent = ".mtbtn.vfull { color: #04121f; background: linear-gradient(180deg, rgba(126, 234, 255, .96), rgba(64, 186, 232, .96)); border-color: #8ef3ff; }" +
    ".mtbtn.rec { color: #1a0505; background: linear-gradient(180deg, #ff9a9a, #e04b4b); border-color: #ffc0c0; }" +
    ".mtbtn.vfull:active { background: rgba(255, 255, 255, .92); }" +
    "@media (max-width: 759px) and (orientation: portrait) {" +
    "#mtouch { grid-template-columns: repeat(6, minmax(0, 1fr)); }" +
    ".mtbtn { font-size: 10px; }" +
    "#follow { bottom: 214px; } #toast { bottom: 214px; } }";
  document.head.appendChild(css);

  /* ---------------------------- saved views ------------------------------ */
  var views = [];
  try {
    var raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (Object.prototype.toString.call(raw) === "[object Array]") views = raw;
  } catch (e) { views = []; }
  while (views.length < SLOTS) views.push(null);
  views = views.slice(0, SLOTS);

  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(views)); } catch (e) { /* private mode */ }
  }

  function here() {
    return {
      yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist,
      tx: cam.target[0], ty: cam.target[1], tz: cam.target[2]
    };
  }

  /* fly the camera to a stored view instead of cutting to it, so the move
     reads as a camera move and the visitor keeps their bearings */
  function flyTo(v) {
    if (typeof INTRO !== "undefined") INTRO.on = false;
    if (window.garageReplay) window.garageReplay.stop();
    cam.mode = "orbit"; cam.car = null;
    if (typeof setCine === "function") setCine(false);
    var wasAuto = cam.auto;
    cam.auto = false;

    var a = here(), DUR = 900, t0 = performance.now();
    (function step(now) {
      var u = Math.min(1, (now - t0) / DUR), e = u * u * (3 - 2 * u);
      cam.yaw = a.yaw + (v.yaw - a.yaw) * e;
      cam.pitch = a.pitch + (v.pitch - a.pitch) * e;
      cam.dist = a.dist + (v.dist - a.dist) * e;
      cam.target[0] = a.tx + (v.tx - a.tx) * e;
      cam.target[1] = a.ty + (v.ty - a.ty) * e;
      cam.target[2] = a.tz + (v.tz - a.tz) * e;
      cam.idle = 0;
      if (u < 1) requestAnimationFrame(step);
      else cam.auto = wasAuto;
    })(performance.now());
  }

  /* ------------------------------ the chips ------------------------------ */
  var strip = document.getElementById("mtouch");
  var chips = [];

  function paint(i) {
    var b = chips[i];
    if (!b) return;
    if (views[i]) { b.textContent = NUM[i]; b.classList.add("vfull"); }
    else { b.textContent = "+"; b.classList.remove("vfull"); }
  }

  function saveSlot(i) {
    if (views[i]) { flyTo(views[i]); say("الطيران إلى المنظر " + NUM[i]); return; }
    views[i] = here();
    store(); paint(i);
    say("حُفظ المنظر " + NUM[i] + " · اضغط عليه للعودة إليه");
  }

  function clearSlot(i) {
    if (!views[i]) return;
    views[i] = null;
    store(); paint(i);
    say("حُذف المنظر " + NUM[i]);
  }

  if (strip) {
    for (var i = 0; i < SLOTS; i++) {
      (function (i) {
        var b = document.createElement("button");
        b.className = "mtbtn";
        b.type = "button";
        b.setAttribute("aria-label", "منظر " + NUM[i]);
        b.setAttribute("data-mview", "1");
        b.setAttribute("data-pad", "views");
        var timer = 0, held = false;

        function down() {
          held = false;
          clearTimeout(timer);
          timer = setTimeout(function () { held = true; clearSlot(i); }, 550);
        }
        function up() { clearTimeout(timer); }

        b.addEventListener("pointerdown", down);
        b.addEventListener("pointerup", up);
        b.addEventListener("pointercancel", up);
        b.addEventListener("pointerleave", up);
        b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
        b.addEventListener("click", function () {
          if (held) { held = false; return; }
          saveSlot(i);
        });

        strip.appendChild(b);
        chips.push(b);
        paint(i);
      })(i);
    }
  }

  /* --------------------------- the video export -------------------------- */
  var btnExp = null;
  if (strip) {
    btnExp = document.createElement("button");
    btnExp.className = "mtbtn";
    btnExp.type = "button";
    btnExp.textContent = "فيديو";
    btnExp.setAttribute("data-pad", "off");
    strip.appendChild(btnExp);
  }

  var exporting = false, lastBlob = null, lastUrl = "", revertTimer = 0;

  function pickType() {
    var list = [
      "video/mp4;codecs=avc1.42E01E", "video/mp4",
      "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"
    ];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return "";
  }

  function download() {
    if (!lastUrl) return;
    var a = document.createElement("a");
    a.href = lastUrl;
    a.download = "city-garage-clip." + (/mp4/.test(lastBlob.type) ? "mp4" : "webm");
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 0);
  }

  function exportClip() {
    if (exporting) { say("التسجيل جارٍ بالفعل"); return; }
    if (lastBlob) { download(); say("ينزل الفيديو الآن · إن لم ينزل اضغط حفظ مرة أخرى"); return; }
    if (!canvas.captureStream || typeof MediaRecorder === "undefined") {
      say("هذا المتصفح لا يسجل فيديو من الصفحة");
      return;
    }

    var stream, rec, type = pickType();
    try { stream = canvas.captureStream(30); } catch (e) { say("تعذر بدء التسجيل"); return; }
    try {
      rec = new MediaRecorder(stream, type
        ? { mimeType: type, videoBitsPerSecond: 5000000 }
        : { videoBitsPerSecond: 5000000 });
    } catch (e) { say("تعذر بدء التسجيل"); return; }

    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      exporting = false;
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      clearInterval(tick);
      if (!chunks.length) {
        if (btnExp) { btnExp.textContent = "فيديو"; btnExp.classList.remove("rec"); }
        say("لم يُسجل شيء · جرّب مرة أخرى");
        return;
      }
      lastBlob = new Blob(chunks, { type: rec.mimeType || type || "video/webm" });
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(lastBlob);
      if (btnExp) { btnExp.textContent = "حفظ ⤓"; btnExp.classList.remove("rec"); }
      download();
      var kb = lastBlob.size / 1024;
      say("الفيديو جاهز · " + (kb >= 1024 ? (kb / 1024).toFixed(1) + " ميغا" : Math.round(kb) + " ك.ب"));
      clearTimeout(revertTimer);
      revertTimer = setTimeout(function () {
        lastBlob = null;
        if (btnExp) btnExp.textContent = "فيديو";
      }, 60000);
    };

    exporting = true;
    if (btnExp) { btnExp.textContent = "0"; btnExp.classList.add("rec"); }

    /* give the camera something to do while the frames are captured */
    if (window.garageReplay && window.garageReplay.hasClip()) {
      window.garageReplay.start();
    } else {
      if (typeof INTRO !== "undefined") INTRO.on = false;
      cam.mode = "orbit"; cam.car = null;
      cam.auto = true; cam.idle = 99;
    }

    rec.start(250);
    var left = CLIP_MS;
    var tick = setInterval(function () {
      left -= 1000;
      if (btnExp && left > 0) btnExp.textContent = String(Math.ceil(left / 1000));
    }, 1000);
    setTimeout(function () { if (rec.state !== "inactive") rec.stop(); }, CLIP_MS);
    say("يسجل 6 ثوانٍ من المشهد");
  }

  if (btnExp) btnExp.addEventListener("click", exportClip);

  /* ------------------------------- keyboard ------------------------------ */
  addEventListener("keydown", function (e) {
    if (e.code === "KeyS") {
      e.preventDefault();
      var free = views.indexOf(null);
      if (free < 0) { say("كل المناظر محفوظة · A للتنقل بينها"); return; }
      saveSlot(free);
    } else if (e.code === "KeyA") {
      e.preventDefault();
      var filled = [];
      for (var i = 0; i < SLOTS; i++) if (views[i]) filled.push(i);
      if (!filled.length) { say("احفظ منظراً أولاً بالزر S"); return; }
      var at = filled.indexOf(cycleAt);
      var next = filled[(at + 1) % filled.length];
      cycleAt = next;
      flyTo(views[next]);
      say("المنظر " + NUM[next]);
    } else if (e.code === "KeyE") {
      e.preventDefault();
      exportClip();
    }
  });
  var cycleAt = -1;

  /* a desktop visitor gets the same three actions listed in the key panel */
  var hudList = document.querySelector("#hud ul");
  if (hudList) {
    var li = document.createElement("li");
    li.className = "key";
    li.innerHTML = '<kbd>S</kbd><span>احفظ منظر</span><kbd>A</kbd><span>المنظر اللي بعده</span><kbd>E</kbd><span>صدّر مقطع</span>';
    hudList.appendChild(li);
  }

  /* --------------------------- small additions --------------------------
     Four things from the project list that need no new machinery: a speed
     slider where the speed is already shown, a button that saves a picture of
     the scene, Arabic names on the eight camera presets, and a link across to
     the other project.
     -------------------------------------------------------------------- */
  var statBox = document.getElementById("stats");
  var spdOut = document.getElementById("sSpd");
  if (statBox && spdOut && typeof simSpeed !== "undefined") {
    var wrap = document.createElement("div");
    wrap.id = "mspeed";
    var lab = document.createElement("span");
    lab.textContent = "السرعة";
    var rng = document.createElement("input");
    rng.type = "range";
    rng.min = "0"; rng.max = "100"; rng.step = "1"; rng.value = "40";
    rng.setAttribute("aria-label", "سرعة المحاكاة");
    /* the slider is even steps of feel, not of numbers: 0.25x at one end,
       8x at the other, 1x a little left of the middle */
    function toSpeed(v) { return Math.pow(2, (v / 100) * 5 - 2); }
    rng.addEventListener("input", function () {
      simSpeed = Math.round(toSpeed(+rng.value) * 100) / 100;
    });
    wrap.appendChild(lab);
    wrap.appendChild(rng);
    var head = statBox.querySelector(".shead");
    if (head && head.parentNode) head.parentNode.insertBefore(wrap, head.nextSibling);
    else statBox.appendChild(wrap);

    var scss = document.createElement("style");
    scss.textContent =
      "#mspeed { display: flex; align-items: center; gap: 8px; margin: 6px 0 8px; }" +
      "#mspeed span { font: 600 10px/1 'Segoe UI', Tahoma, Arial, sans-serif; letter-spacing: .5px; color: #7fa8cc; }" +
      "#mspeed input { flex: 1 1 auto; min-width: 0; height: 18px; accent-color: #5ad2ff; background: transparent; }";
    document.head.appendChild(scss);
  }

  var btnShot = null;
  if (strip) {
    btnShot = document.createElement("button");
    btnShot.className = "mtbtn";
    btnShot.type = "button";
    btnShot.textContent = "صورة";
    btnShot.setAttribute("data-pad", "off");
    btnShot.title = "تحفظ صورة PNG للمشهد";
    btnShot.addEventListener("click", function () {
      try {
        var url = canvas.toDataURL("image/png");
        var a = document.createElement("a");
        a.href = url;
        a.download = "city-garage.png";
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 0);
        say("الصورة نزلت");
      } catch (e) { say("المتصفح منع حفظ الصورة"); }
    });
    strip.appendChild(btnShot);
  }

  /* the eight presets are numbers only; the name each one jumps to is on the
     button, so a phone visitor knows what "6" is before pressing it */
  var PRESET_AR = {
    "1": "نظرة عامة", "2": "مسقط علوي", "3": "بوابة الدخول", "4": "بوابة الخروج",
    "5": "مستوى الممر", "6": "الدور العلوي", "7": "الرامب الحلزوني", "8": "مصعد العربيات"
  };
  if (strip) {
    Array.prototype.forEach.call(strip.querySelectorAll(".mtbtn"), function (b) {
      var t = (b.textContent || "").trim();
      if (PRESET_AR[t]) b.title = "منظر " + t + " · " + PRESET_AR[t];
    });
  }

  /* the two projects should find each other */
  var credit = document.getElementById("credit");
  if (credit && !credit.querySelector('a[href*="lumi-3d-robot"]')) {
    var lumi = document.createElement("a");
    lumi.href = "https://mi2584728-code.github.io/lumi-3d-robot/";
    lumi.target = "_blank";
    lumi.rel = "noopener";
    lumi.textContent = "Lumi robot";
    credit.appendChild(lumi);
  }

})();

/* ==========================================================================
   City Garage - the numbers panel, the bay finder, the tour and the share link
   Everything here is read-only with respect to the simulation: it reads the
   bay list and the counters the page already keeps, and it moves the same
   camera object. If this block is removed the garage works as before.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || !cam.target) return;
  if (typeof bays === "undefined" || !bays || !bays.length) return;

  var strip = document.getElementById("mtouch");
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(m) { if (typeof toast === "function") toast(m); }
  function noIntro() { if (typeof INTRO !== "undefined") INTRO.on = false; }
  function lvl(b) { return b.row && b.row.y ? 2 : 1; }

  /* fly the camera instead of cutting, so the visitor keeps their bearings */
  function fly(v, dur) {
    noIntro();
    if (window.garageReplay) window.garageReplay.stop();
    cam.mode = "orbit"; cam.car = null;
    if (typeof setCine === "function") setCine(false);
    var wasAuto = cam.auto;
    cam.auto = false;
    var a = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist,
              tx: cam.target[0], ty: cam.target[1], tz: cam.target[2] };
    var DUR = dur || 900, t0 = performance.now();
    (function step(now) {
      var u = Math.min(1, (now - t0) / DUR), e = u * u * (3 - 2 * u);
      cam.yaw = a.yaw + (v.yaw - a.yaw) * e;
      cam.pitch = a.pitch + (v.pitch - a.pitch) * e;
      cam.dist = a.dist + (v.dist - a.dist) * e;
      cam.target[0] = a.tx + (v.tx - a.tx) * e;
      cam.target[1] = a.ty + (v.ty - a.ty) * e;
      cam.target[2] = a.tz + (v.tz - a.tz) * e;
      cam.idle = 0;
      if (u < 1) requestAnimationFrame(step);
      else cam.auto = wasAuto;
    })(performance.now());
  }

  /* ------------------------------- styling -------------------------------- */
  var css = document.createElement("style");
  css.textContent = [
    /* The panel grows upward from the bottom edge, so on a short screen its top
       ran off the page and the header and the top of the chart were cut. It is
       capped at the window now and scrolls inside itself instead: everything in
       it stays reachable, on any height. */
    "#gnum{position:fixed;left:16px;bottom:16px;width:286px;z-index:40;display:none;box-sizing:border-box;max-height:calc(100vh - 32px);overflow-y:auto;overscroll-behavior:contain;",
    "padding:11px 13px 12px;border-radius:14px;color:#cfe9f7;font:12.5px/1.5 ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;",
    "background:linear-gradient(160deg,rgba(12,20,44,.9),rgba(8,12,28,.84));border:1px solid rgba(96,214,255,.28);",
    "box-shadow:0 10px 34px rgba(0,0,0,.55),inset 0 1px 0 rgba(140,230,255,.12);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}",
    "#gnum.on{display:block}",
    "#gnum .gh{display:flex;justify-content:space-between;align-items:center;font:600 9px/1 Consolas,'Courier New',monospace;",
    "letter-spacing:1.6px;color:#5d7fa8;text-transform:uppercase;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid rgba(96,214,255,.16)}",
    "#gnum .gh b{color:#6ee7ff;font-weight:600}",
    "#gnum canvas{display:block;width:100%;height:44px;background:rgba(3,7,18,.6);border:1px solid rgba(96,214,255,.14);border-radius:9px}",
    "#gnum .gl{display:flex;justify-content:space-between;margin-top:3px;font:500 10px/1 Consolas,monospace;color:#7d94b8}",
    "#gnum .gk{margin-top:6px}",
    "#gnum .gk .gr{display:flex;justify-content:space-between;font-size:11.5px;color:#a9bedb;margin-bottom:3px}",
    "#gnum .gk .gr b{color:#cfe8ff;font:600 11.5px/1 Consolas,monospace}",
    "#gnum .gbar{height:7px;border-radius:4px;background:rgba(96,214,255,.13);overflow:hidden}",
    "#gnum .gbar u{display:block;height:100%;width:0;border-radius:4px;background:linear-gradient(90deg,#3ee98a,#ffb340);transition:width .4s ease}",
    "#gnum .grow{display:flex;gap:6px;margin-top:7px}",
    "#gnum input{flex:1;min-width:0;padding:6px 9px;border-radius:8px;color:#e8f6ff;font:600 12px/1.2 Consolas,monospace;",
    "background:rgba(3,7,18,.72);border:1px solid rgba(96,214,255,.24);outline:none;text-transform:uppercase}",
    "#gnum input::placeholder{color:#5d7fa8;text-transform:none;font-weight:400}",
    "#gnum input:focus{border-color:rgba(126,234,255,.7)}",
    "#gnum button{cursor:pointer;padding:6px 9px;border-radius:8px;font:600 11.5px/1.2 inherit;color:#04121f;",
    "background:linear-gradient(180deg,rgba(126,234,255,.96),rgba(64,186,232,.96));border:1px solid #8ef3ff}",
    "#gnum button.ghost{color:#a9bedb;background:rgba(96,214,255,.1);border-color:rgba(96,214,255,.3)}",
    "#gnum button:active{background:rgba(255,255,255,.92)}",
    "#gnum .gnote{margin-top:5px;font-size:10.5px;color:#7d94b8;line-height:1.45}",
    "#gnum .gnote b{color:#ffd79a;font-weight:600}",
    "#gkeys{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;",
    "background:rgba(4,8,18,.72);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}",
    "#gkeys.on{display:flex}",
    "#gkeys .card{width:min(420px,92vw);max-height:84vh;overflow:auto;padding:16px 18px;border-radius:16px;color:#cfe9f7;",
    "font:12.5px/1.7 ui-sans-serif,system-ui,sans-serif;background:linear-gradient(160deg,rgba(12,20,44,.97),rgba(8,12,28,.97));",
    "border:1px solid rgba(96,214,255,.3);box-shadow:0 20px 60px rgba(0,0,0,.6)}",
    "#gkeys h2{margin:0 0 10px;font:700 13px/1 Consolas,monospace;letter-spacing:2px;color:#8ef3ff}",
    "#gkeys table{width:100%;border-collapse:collapse}",
    "#gkeys td{padding:3px 0;border-bottom:1px solid rgba(96,214,255,.09)}",
    "#gkeys td:first-child{width:38%;color:#ffd79a;font:600 11.5px/1.6 Consolas,monospace;white-space:nowrap}",
    "#gkeys td:last-child{color:#a9bedb}",
    "#gkeys .close{margin-top:12px;width:100%}",
    "@media (max-width:1000px){#gnum{left:10px;right:10px;width:auto;top:auto;bottom:214px;max-height:calc(100vh - 250px);overflow:auto}}",
    "@media (max-width:1000px) and (orientation:landscape){#gnum{bottom:74px;max-height:calc(100vh - 120px)}}"
  ].join("");
  document.head.appendChild(css);

  /* ------------------------------ the panel ------------------------------- */
  var panel = document.createElement("div");
  panel.id = "gnum";
  panel.innerHTML =
    '<div class="gh"><span>أرقام الجراج</span><b id="gPeak">—</b></div>' +
    '<canvas id="gSpark" width="520" height="104"></canvas>' +
    '<div class="gl"><span>آخر 3 دقايق</span><span id="gNow">—</span></div>' +
    '<div class="gk"><div class="gr"><span>الدور الأرضي</span><b id="gL1">—</b></div><div class="gbar"><u id="gB1"></u></div></div>' +
    '<div class="gk"><div class="gr"><span>الدور العلوي</span><b id="gL2">—</b></div><div class="gbar"><u id="gB2"></u></div></div>' +
    '<div class="grow"><input id="gFind" type="text" inputmode="text" autocomplete="off" placeholder="اكتب رقم مكان مثل B7"></div>' +
    '<div class="grow"><button type="button" id="gNear">أقرب مكان فاضي</button><button type="button" class="ghost" id="gKeys">المفاتيح</button></div>' +
    '<div class="gnote" id="gNote">المكان الحالي: <b>—</b></div>';
  document.body.appendChild(panel);

  var elPeak = panel.querySelector("#gPeak"), elNow = panel.querySelector("#gNow");
  var elL1 = panel.querySelector("#gL1"), elL2 = panel.querySelector("#gL2");
  var elB1 = panel.querySelector("#gB1"), elB2 = panel.querySelector("#gB2");
  var elNote = panel.querySelector("#gNote"), input = panel.querySelector("#gFind");
  var spark = panel.querySelector("#gSpark");
  var sctx = spark.getContext("2d");

  /* --------------------------- the history line --------------------------- */
  var HIST = [], STEP = 2000, SPAN = 180000, peak = 0, total = 0;
  function sample() {
    if (typeof stats !== "function") return;
    var s = stats();
    total = s.total || bays.length;
    if (s.occ > peak) peak = s.occ;
    if (!HIST.length) HIST.push({ t: Date.now() - 6000, occ: s.occ, free: s.free });
    HIST.push({ t: Date.now(), occ: s.occ, free: s.free });
    var cut = Date.now() - SPAN;
    while (HIST.length && HIST[0].t < cut) HIST.shift();
    elPeak.textContent = "أعلى " + num(peak) + " من " + num(total);
    elNow.textContent = "مشغول " + num(s.occ) + " · فاضي " + num(s.free);
    var p1 = (s.total - s.total2) ? (s.occ - s.occ2) / (s.total - s.total2) : 0;
    var p2 = s.total2 ? s.occ2 / s.total2 : 0;
    elL1.textContent = num((s.total - s.total2) - (s.occ - s.occ2)) + " فاضي من " + num(s.total - s.total2);
    elL2.textContent = num(s.free2) + " فاضي من " + num(s.total2);
    elB1.style.width = Math.round(100 * p1) + "%";
    elB2.style.width = Math.round(100 * p2) + "%";
    draw();
  }

  function draw() {
    var w = spark.width, h = spark.height;
    sctx.clearRect(0, 0, w, h);
    sctx.strokeStyle = "rgba(96,214,255,.12)";
    sctx.lineWidth = 1;
    for (var gy = 1; gy < 4; gy++) {
      var y = Math.round(h * gy / 4) + .5;
      sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(w, y); sctx.stroke();
    }
    if (HIST.length < 2) return;
    /* while the page is younger than the window the line fills the box, so a
       visitor who just arrived still sees a chart instead of a stub on the right */
    var t1 = Date.now(), t0 = Math.min(HIST[0].t, t1 - 1000), mx = Math.max(total, 1);
    function px(p) { return ((p.t - t0) / Math.max(1, t1 - t0)) * w; }
    function py(p) { return h - (p.occ / mx) * (h - 6) - 3; }
    var g = sctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(110,231,255,.34)");
    g.addColorStop(1, "rgba(110,231,255,0)");
    sctx.beginPath();
    sctx.moveTo(px(HIST[0]), h);
    for (var i = 0; i < HIST.length; i++) sctx.lineTo(px(HIST[i]), py(HIST[i]));
    sctx.lineTo(px(HIST[HIST.length - 1]), h);
    sctx.closePath();
    sctx.fillStyle = g; sctx.fill();
    sctx.beginPath();
    for (var j = 0; j < HIST.length; j++) {
      if (j) sctx.lineTo(px(HIST[j]), py(HIST[j]));
      else sctx.moveTo(px(HIST[j]), py(HIST[j]));
    }
    sctx.strokeStyle = "#6ee7ff"; sctx.lineWidth = 2; sctx.lineJoin = "round"; sctx.stroke();
    var last = HIST[HIST.length - 1];
    sctx.beginPath(); sctx.arc(px(last), py(last), 3, 0, Math.PI * 2);
    sctx.fillStyle = "#8ef3ff"; sctx.fill();
  }

  /* ------------------------------ bay finder ------------------------------ */
  function byId(id) {
    id = String(id || "").toUpperCase().replace(/\s+/g, "");
    for (var i = 0; i < bays.length; i++) if (String(bays[i].id).toUpperCase() === id) return bays[i];
    return null;
  }

  function goBay(b, quiet) {
    if (!b) return;
    fly({ yaw: -0.95, pitch: 0.5, dist: 13.5,
          tx: b.x, ty: (b.row && b.row.y ? b.row.y : 0) + 1.0, tz: b.zc });
    var st = b.state ? "مشغول" : "فاضي";
    elNote.innerHTML = "المكان الحالي: <b>" + b.id + "</b> · " + st +
      " · الدور " + (lvl(b) === 2 ? "العلوي" : "الأرضي");
    if (!quiet) say("المكان " + b.id + " · " + st);
  }

  function nearestFree() {
    var best = null, bd = 1e9, tx = cam.target[0], tz = cam.target[2];
    for (var i = 0; i < bays.length; i++) {
      var b = bays[i];
      if (b.state !== 0) continue;
      var d = Math.hypot(b.x - tx, b.zc - tz) + (lvl(b) === 2 ? 4 : 0);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) { say("مفيش مكان فاضي دلوقتي"); return; }
    goBay(best, true);
    say("أقرب مكان فاضي: " + best.id + " · على بعد " + num(Math.round(bd)) + " وحدة");
  }

  input.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    var b = byId(input.value);
    if (!b) { say("مفيش مكان بالرقم " + (input.value || "—") + " · جرّب A1 أو B7 أو D10"); return; }
    goBay(b);
  });
  panel.querySelector("#gNear").addEventListener("click", nearestFree);

  /* --------------------------- the keys overlay --------------------------- */
  var keysCard = document.createElement("div");
  keysCard.id = "gkeys";
  keysCard.innerHTML =
    '<div class="card"><h2>المفاتيح والحركة</h2><table>' +
    "<tr><td>سحب بالماوس</td><td>لف الكاميرا حوالين الجراج</td></tr>" +
    "<tr><td>سحب بالزر اليمين</td><td>تحريك نقطة النظر</td></tr>" +
    "<tr><td>عجلة الماوس</td><td>تقريب وبعد</td></tr>" +
    "<tr><td>F</td><td>تتبّع عربية (اضغط تاني للعربية اللي بعدها)</td></tr>" +
    "<tr><td>G</td><td>كاميرا حرة</td></tr>" +
    "<tr><td>O</td><td>دوران تلقائي</td></tr>" +
    "<tr><td>V</td><td>طيران سينمائي</td></tr>" +
    "<tr><td>P</td><td>منظور / إسقاط متوازي</td></tr>" +
    "<tr><td>M</td><td>فاحص المصفوفات</td></tr>" +
    "<tr><td>1 - 8</td><td>مواضع الكاميرا الجاهزة</td></tr>" +
    "<tr><td>+ / -</td><td>سرعة المحاكاة</td></tr>" +
    "<tr><td>Space</td><td>إيقاف مؤقت</td></tr>" +
    "<tr><td>X</td><td>إخراج عربية</td></tr>" +
    "<tr><td>R</td><td>المطر</td></tr>" +
    "<tr><td>H</td><td>إخفاء اللوحات</td></tr>" +
    "<tr><td>I</td><td>لوحة الأرقام</td></tr>" +
    "<tr><td>الأسهم</td><td>تحريك نقطة النظر على الأرض</td></tr>" +
    "<tr><td>Z</td><td>رجوع لآخر حركة كاميرا</td></tr>" +
    "<tr><td>?</td><td>هذه القائمة</td></tr>" +
    "</table><button type=\"button\" class=\"close\" id=\"gKeysX\">إغلاق</button></div>";
  document.body.appendChild(keysCard);
  function keysOn(on) { keysCard.classList.toggle("on", on); }
  keysCard.querySelector("#gKeysX").addEventListener("click", function () { keysOn(false); });
  keysCard.addEventListener("click", function (e) { if (e.target === keysCard) keysOn(false); });
  panel.querySelector("#gKeys").addEventListener("click", function () { keysOn(true); });

  function togglePanel(force) {
    var on = typeof force === "boolean" ? force : !panel.classList.contains("on");
    panel.classList.toggle("on", on);
    if (on) sample();
  }

  addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "?" || (e.key === "/" && e.shiftKey)) { e.preventDefault(); keysOn(!keysCard.classList.contains("on")); }
    else if (e.key === "Escape") keysOn(false);
    else if (e.key === "i" || e.key === "I") togglePanel();
  });

  /* ------------------------------ the tour -------------------------------- */
  var tourTimer = 0, tourStep = 0;
  function tourOn() { return tourTimer !== 0; }
  function stopTour(silent) {
    if (!tourTimer) return;
    clearInterval(tourTimer); tourTimer = 0;
    if (btnTour) btnTour.classList.remove("rec");
    if (!silent) say("وقفت الجولة");
  }
  function startTour() {
    if (typeof preset !== "function") { say("الجولة محتاجة صفحة الجراج كاملة"); return; }
    stopTour(true);
    tourStep = 0;
    tourTimer = setInterval(function () {
      tourStep = (tourStep % 8) + 1;
      preset(tourStep);
    }, 6000);
    if (btnTour) btnTour.classList.add("rec");
    preset(1);
    say("جولة على 8 مواضع · كل 6 ثواني · اضغط تاني للإيقاف");
  }
  addEventListener("pointerdown", function (e) {
    if (e.target && e.target.closest && e.target.closest("#mtouch")) return;
    stopTour(true);
  }, true);
  addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (/^(Digit[1-8]|Key[FGOVPMXRHI])$/.test(e.code) || e.code === "Space") stopTour(true);
  }, true);

  /* --------------------------- the share link ----------------------------- */
  function shareLink() {
    var v = [cam.yaw, cam.pitch, cam.dist, cam.target[0], cam.target[1], cam.target[2]]
      .map(function (n) { return (Math.round(n * 100) / 100); }).join(",");
    var url = location.origin + location.pathname + "#v=" + v;
    var done = function () { say("اتنسخ لينك المنظر · افتحه يرجّع نفس الكاميرا"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { fallback(url); });
    } else fallback(url);
    function fallback(u) {
      var ta = document.createElement("textarea");
      ta.value = u; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { say(u); }
      document.body.removeChild(ta);
    }
  }

  function readHash() {
    var m = /(?:^|[#&])v=([-\d.,]+)/.exec(location.hash || "");
    if (!m) return;
    var p = m[1].split(",").map(Number);
    if (p.length !== 6 || p.some(function (n) { return !isFinite(n); })) return;
    setTimeout(function () {
      fly({ yaw: p[0], pitch: p[1], dist: p[2], tx: p[3], ty: p[4], tz: p[5] }, 1100);
      say("رجعت للمنظر اللي في اللينك");
    }, 700);
  }

  /* --------------------------- the strip buttons -------------------------- */
  var btnPanel = null, btnTour = null, btnShare = null;
  if (strip) {
    btnPanel = document.createElement("button");
    btnPanel.className = "mtbtn"; btnPanel.type = "button"; btnPanel.textContent = "أرقام";
    btnPanel.setAttribute("data-pad", "off");
    btnPanel.addEventListener("click", function () { togglePanel(); });
    strip.appendChild(btnPanel);

    btnTour = document.createElement("button");
    btnTour.className = "mtbtn"; btnTour.type = "button"; btnTour.textContent = "جولة";
    btnTour.setAttribute("data-pad", "tools");
    btnTour.addEventListener("click", function () { if (tourOn()) stopTour(); else startTour(); });
    strip.appendChild(btnTour);

    btnShare = document.createElement("button");
    btnShare.className = "mtbtn"; btnShare.type = "button"; btnShare.textContent = "انسخ الرابط";
    btnShare.setAttribute("data-pad", "tools");
    btnShare.addEventListener("click", shareLink);
    strip.appendChild(btnShare);
  }

  /* on a wide screen the panel is worth showing straight away; on a phone it
     stays behind the button so it never covers the garage */
  if (innerWidth >= 1000) panel.classList.add("on");

  sample();
  setInterval(sample, STEP);
  readHash();
  window.garageNumbers = { show: function () { togglePanel(true); }, tour: startTour, stopTour: stopTour, share: shareLink };
  window.garageCam = { fly: fly };
  /* the chart history, so the CSV export can carry the same numbers */
  window.garageHistory = function () { return HIST.slice(); };
})();

/* ==========================================================================
   City Garage - camera keys, an undo and a double tap that goes home
   The arrow keys walk the point the camera looks at, Z steps back through the
   last camera moves, and a double tap or double click on the canvas returns to
   the overview. Nothing here touches the simulation.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || !cam.target) return;
  var canvas = document.getElementById("glcanvas");
  var strip = document.getElementById("mtouch");
  function say(m) { if (typeof toast === "function") toast(m); }
  function home() { if (typeof preset === "function") preset(1); }

  /* every one of these moves the camera, so the intro and the auto orbit have
     to stand down first or they fight the visitor for the camera */
  function free() {
    if (typeof INTRO !== "undefined") INTRO.on = false;
    if (cam.car) { cam.car = null; cam.mode = "orbit"; }
    if (typeof setCine === "function") setCine(false);
    cam.auto = false; cam.idle = 0;
  }

  function snap() {
    return { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist,
             tx: cam.target[0], ty: cam.target[1], tz: cam.target[2] };
  }
  function same(a, b) {
    return !!a && !!b &&
      Math.abs(a.yaw - b.yaw) < 1e-4 && Math.abs(a.pitch - b.pitch) < 1e-4 &&
      Math.abs(a.dist - b.dist) < 1e-3 && Math.abs(a.tx - b.tx) < 1e-3 &&
      Math.abs(a.ty - b.ty) < 1e-3 && Math.abs(a.tz - b.tz) < 1e-3;
  }
  var fly = (window.garageCam && window.garageCam.fly) || function (v) {
    cam.yaw = v.yaw; cam.pitch = v.pitch; cam.dist = v.dist;
    cam.target[0] = v.tx; cam.target[1] = v.ty; cam.target[2] = v.tz;
  };

  /* ------------------------- the trail of camera moves -------------------- */
  var trail = [], last = null, flying = 0;
  setInterval(function () {
    if (flying) return;
    if (typeof INTRO !== "undefined" && INTRO.on) return;
    if (cam.car || cam.mode !== "orbit") return;
    var s = snap();
    if (!last) { last = s; return; }
    if (!same(s, last)) { trail.push(last); if (trail.length > 40) trail.shift(); }
    last = s;
  }, 600);

  function undo() {
    if (!trail.length) { say("مفيش حركة كاميرا أرجعلها"); return; }
    var v = trail.pop();
    last = v; flying = 1;
    free();
    fly(v, 700);
    setTimeout(function () { flying = 0; }, 900);
    say("رجعت للحركة اللي قبلها");
  }

  /* ------------------------------ the arrow keys -------------------------- */
  var STEP = 0.09;   /* of the camera distance, per press */
  addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    var k = e.key;
    if (k === "z" || k === "Z") { e.preventDefault(); undo(); return; }
    if (!/^Arrow(Up|Down|Left|Right)$/.test(k)) return;
    e.preventDefault();
    free();
    var y = cam.yaw, st = cam.dist * STEP;
    var fx = -Math.sin(y), fz = -Math.cos(y);   /* where the camera looks */
    var rx = Math.cos(y), rz = -Math.sin(y);    /* to the right of that */
    if (k === "ArrowUp") { cam.target[0] += fx * st; cam.target[2] += fz * st; }
    if (k === "ArrowDown") { cam.target[0] -= fx * st; cam.target[2] -= fz * st; }
    if (k === "ArrowRight") { cam.target[0] += rx * st; cam.target[2] += rz * st; }
    if (k === "ArrowLeft") { cam.target[0] -= rx * st; cam.target[2] -= rz * st; }
    cam.idle = 0;
  }, true);

  /* ---------------------- a double tap that goes home --------------------- */
  if (canvas) {
    var lastTap = 0, lx = 0, ly = 0, wentHome = 0;
    function goHome() {
      var now = Date.now();
      if (now - wentHome < 500) return;      /* one trip per double tap */
      wentHome = now;
      lastTap = 0;
      free();
      home();
      say("رجعت للمنظر العام · اضغط مرتين في أي وقت");
    }
    canvas.addEventListener("pointerup", function (e) {
      /* a second finger belongs to a pinch, not to a double tap */
      if (e.pointerType === "touch" && e.isPrimary === false) { lastTap = 0; return; }
      var now = Date.now();
      if (now - lastTap < 340 && Math.abs(e.clientX - lx) < 26 && Math.abs(e.clientY - ly) < 26) { goHome(); return; }
      lastTap = now; lx = e.clientX; ly = e.clientY;
    });
    /* the browser's own double click, which is what a mouse actually sends */
    canvas.addEventListener("dblclick", function (e) { e.preventDefault(); goHome(); });
  }

  /* ------------------------ the undo button in the panel ------------------ */
  var row = document.querySelector("#gnum .grow");
  if (row && !document.getElementById("gUndo")) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ghost";
    b.id = "gUndo";
    b.textContent = "رجوع";
    b.addEventListener("click", undo);
    row.appendChild(b);
  }

  window.garageKeys = { undo: undo, home: home };
})();

/* ==========================================================================
   City Garage - the session log, the exports and the warning line
   The panel already shows the live counts. This block adds what happened while
   the page was open, how long that has been, a warning when the garage fills
   up, and two buttons that take the numbers away as a file.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || !cam.target) return;
  var panel = document.getElementById("gnum");
  if (!panel || typeof stats !== "function") return;

  /* ---- below 1000px the numbers panel takes the free band -----------------
     Measured 24 Dec at 760 and 900: opened below 1000 the panel went full
     width and landed on the title panel (462x216 at 760, 602x216 at 900) and
     on the teaching note, and the note touched its bottom edge by 33px and
     12px. It now starts under the title panel and stops above the note, and
     scrolls inside that band, so nothing covers anything. Above 1000 nothing
     changes: the panel is a 286px column that overlaps nothing. */
  function band() {
    if (innerWidth >= 1000) { panel.style.top = ""; panel.style.bottom = ""; panel.style.maxHeight = ""; return; }
    if (!panel.classList.contains("on")) return;
    var hud = document.getElementById("hud"), note = document.getElementById("gwhy");
    var top = hud ? Math.round(hud.getBoundingClientRect().bottom) + 8 : 120;
    var floor = note ? Math.round(note.getBoundingClientRect().top) - 8 : innerHeight - 120;
    var h = Math.max(140, floor - top);
    panel.style.top = top + "px";
    panel.style.bottom = "auto";
    panel.style.maxHeight = h + "px";
  }
  try { new MutationObserver(band).observe(panel, { attributes: true, attributeFilter: ["class"] }); } catch (e) {}
  addEventListener("resize", band);
  band();

  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(m) { if (typeof toast === "function") toast(m); }

  var css = document.createElement("style");
  css.textContent = [
    "#gnum{box-sizing:border-box;max-height:calc(100vh - 470px);min-height:180px;overflow-y:auto;overflow-x:hidden}",
    "@media (max-width:1000px){#gnum{max-height:calc(100vh - 420px)}}",
    "#gnum canvas{box-sizing:border-box}",
    "#gnum .gwarn{margin-top:9px;padding:6px 9px;border-radius:8px;font-size:11.5px;display:none}",
    "#gnum .gwarn.on{display:block;color:#1a0505;font-weight:700;background:linear-gradient(90deg,#ffb340,#ff7a5a)}",
    "#gnum .glog{margin-top:5px;border-top:1px solid rgba(96,214,255,.16);padding-top:5px}",
    "#gnum .glog h4{margin:0 0 5px;font:600 9px/1 Consolas,monospace;letter-spacing:1.4px;color:#5d7fa8;text-transform:uppercase}",
    "#gnum .glog ul{margin:0;padding:0;list-style:none;max-height:58px;overflow:auto}",
    "#gnum .glog li{display:flex;justify-content:space-between;gap:8px;font-size:11px;color:#a9bedb;padding:2px 0;border-bottom:1px solid rgba(96,214,255,.07)}",
    "#gnum .glog li b{color:#cfe8ff;font:600 11px/1.5 Consolas,monospace}",
    "#gnum .glog li.fresh{color:#8ef3ff}",
    "#gnum .gexp{display:flex;gap:6px;margin-top:9px}",
    "#gnum .gexp button{flex:1}",
    "#gnum .gexp.inhead{margin:0;gap:4px}",
    "#gnum .gexp.inhead button{flex:0 0 auto;padding:2px 6px;font:600 9.5px/1.35 inherit;color:#a9bedb;background:rgba(96,214,255,.1);border-color:rgba(96,214,255,.3)}",
    "#gnum .glog h4 button{float:left;padding:2px 7px;border-radius:6px;cursor:pointer;font:600 10px/1.4 inherit;color:#a9bedb;background:rgba(96,214,255,.1);border:1px solid rgba(96,214,255,.3)}",
    "#gnum .gchips{display:flex;gap:3px;margin-bottom:5px;flex-wrap:nowrap}",
    "#gnum .gchips button{flex:1;padding:2px 3px;border-radius:6px;cursor:pointer;font:600 10px/1.35 inherit;color:#a9bedb;background:rgba(96,214,255,.08);border:1px solid rgba(96,214,255,.22);white-space:nowrap}",
    "#gnum .gchips button.on{color:#04121f;background:linear-gradient(180deg,rgba(126,234,255,.96),rgba(64,186,232,.96));border-color:#8ef3ff}",
    "#gnum .glegend{margin-top:3px;font-size:10px;color:#7d94b8;display:flex;align-items:center;gap:6px;white-space:nowrap}",
    "#gnum .glegend u{display:inline-block;width:16px;height:3px;border-radius:2px;background:#6ee7ff;text-decoration:none}"
  ].join("");
  document.head.appendChild(css);

  var warn = document.createElement("div");
  warn.className = "gwarn";
  panel.appendChild(warn);

  var logBox = document.createElement("div");
  logBox.className = "glog";
  logBox.innerHTML =
    '<h4>اللي حصل من ساعة ما فتحت <button type="button" id="gLogClear" title="يمسح اللوج">مسح</button></h4>' +
    '<div class="gchips" id="gChips">' +
      '<button type="button" data-k="all" class="on">الكل</button>' +
      '<button type="button" data-k="in">دخلت</button>' +
      '<button type="button" data-k="out">خرجت</button>' +
      '<button type="button" data-k="park">ركنت</button>' +
      '<button type="button" data-k="warn">تحذير</button>' +
    '</div>' +
    '<ul id="gLogList"></ul>';
  panel.appendChild(logBox);
  var logList = logBox.querySelector("#gLogList");

  var expBox = document.createElement("div");
  expBox.className = "gexp";
  expBox.innerHTML = '<button type="button" class="ghost" id="gCsv">CSV</button>' +
                     '<button type="button" class="ghost" id="gPng">الصورة</button>';
  var gh = panel.querySelector(".gh");
  if (gh) { expBox.classList.add("inhead"); gh.appendChild(expBox); }
  else panel.appendChild(expBox);

  /* --------------------------- the event log ------------------------------ */
  var events = [], prev = null, started = Date.now();

  function stamp(t) {
    var d = new Date(t);
    function two(n) { return (n < 10 ? "0" : "") + num(n); }
    return two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds());
  }

  var filter = "all";

  function push(kind, text) {
    events.unshift({ t: Date.now(), kind: kind, text: text });
    if (events.length > 40) events.pop();
    paintLog();
  }

  function paintLog() {
    var rows = events.filter(function (e) {
      return filter === "all" || e.kind === filter;
    }).slice(0, 8);
    if (!rows.length) {
      var msg = filter === "all" ? "اللوج فاضي · أي حاجة تحصل هتظهر هنا" : "مفيش حاجة من النوع ده لسه";
      logList.innerHTML = '<li><span style="color:#5d7fa8">' + msg + '</span><b></b></li>';
      return;
    }
    logList.innerHTML = rows.map(function (e, i) {
      return '<li' + (i === 0 ? ' class="fresh"' : "") + '><span>' + e.text +
        '</span><b>' + stamp(e.t) + '</b></li>';
    }).join("");
  }

  /* the page already counts what came in and what went out, so the log is read
     from those numbers instead of hooking the simulation */
  function tick() {
    var s = stats();
    var now = { occ: s.occ, free: s.free, inside: s.inside, entered: s.entered,
                exited: s.exited, waiting: s.waiting };
    if (prev) {
      if (now.entered > prev.entered) push("in", "عربية دخلت · بقى " + num(now.inside) + " جوه");
      if (now.exited > prev.exited) push("out", "عربية خرجت · بقى " + num(now.inside) + " جوه");
      if (now.occ > prev.occ && now.entered === prev.entered) push("park", "عربية ركنت · " + num(now.free) + " فاضي");
      if (now.occ < prev.occ && now.exited === prev.exited) push("free", "مكان فضى · " + num(now.free) + " فاضي");
      if (now.free === 0 && prev.free > 0) push("warn", "الجراج امتلا");
      if (now.free > 0 && prev.free === 0) push("warn", "فيه مكان فاضي تاني");
    } else {
      push("start", "فتحت الصفحة · " + num(now.free) + " مكان فاضي");
    }
    prev = now;

    /* the warning line: silent until the garage is nearly full */
    var ratio = s.total ? s.occ / s.total : 0;
    if (s.free === 0) {
      warn.textContent = "الجراج مليان · " + num(s.waiting) + " عربية مستنية بره";
      warn.classList.add("on");
    } else if (ratio >= 0.9) {
      warn.textContent = "قريب من الامتلاء · فاضل " + num(s.free) + " مكان بس";
      warn.classList.add("on");
    } else {
      warn.classList.remove("on");
    }

    /* how long the page has been open, in the note line */
    var mins = Math.floor((Date.now() - started) / 60000);
    var secs = Math.floor((Date.now() - started) / 1000) % 60;
    if (openLine) openLine.textContent = num(mins) + ":" + (secs < 10 ? "0" : "") + num(secs);
  }

  var openLine = null;
  var note = document.getElementById("gNote");
  if (note) {
    var line = document.createElement("div");
    line.style.marginTop = "6px";
    line.innerHTML = 'الصفحة مفتوحة من <b id="gUp">0:00</b>';
    note.parentNode.insertBefore(line, note.nextSibling);
    openLine = line.querySelector("#gUp");
  }

  /* ------------------------------ the exports ----------------------------- */
  function save(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function stampName() {
    var d = new Date();
    function two(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + two(d.getMonth() + 1) + two(d.getDate()) + "-" +
           two(d.getHours()) + two(d.getMinutes());
  }

  document.getElementById("gCsv").addEventListener("click", function () {
    var s = stats();
    var lines = ["city garage session", "taken," + new Date().toISOString()];
    lines.push("total," + s.total + ",occupied," + s.occ + ",free," + s.free);
    lines.push("inside," + s.inside + ",entered," + s.entered + ",exited," + s.exited);
    lines.push("upper deck," + s.total2 + ",occupied," + s.occ2 + ",free," + s.free2);
    lines.push("");
    lines.push("time,occupied,free");
    if (typeof window.garageHistory === "function") {
      window.garageHistory().forEach(function (h) {
        lines.push(new Date(h.t).toISOString() + "," + h.occ + "," + h.free);
      });
    }
    save(new Blob([lines.join("\n")], { type: "text/csv" }), "city-garage-" + stampName() + ".csv");
    say("اتنزّل ملف الأرقام");
  });

  document.getElementById("gPng").addEventListener("click", function () {
    var cv = document.getElementById("gSpark");
    if (!cv) return;
    cv.toBlob(function (b) {
      save(b, "city-garage-chart-" + stampName() + ".png");
      say("اتنزّلت صورة الرسم");
    }, "image/png");
  });

  /* the legend sits under the chart so the line is never a mystery */
  var gl = panel.querySelector(".gl");
  if (gl && !panel.querySelector(".glegend")) {
    var lg = document.createElement("div");
    lg.className = "glegend";
    lg.innerHTML = '<u></u><span>الخط = الأماكن المشغولة · آخر 3 دقايق</span>';
    gl.parentNode.insertBefore(lg, gl.nextSibling);
  }

  panel.querySelector("#gChips").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    filter = b.getAttribute("data-k") || "all";
    [].forEach.call(panel.querySelectorAll("#gChips button"), function (x) {
      x.classList.toggle("on", x === b);
    });
    paintLog();
  });

  panel.querySelector("#gLogClear").addEventListener("click", function () {
    events.length = 0;
    paintLog();
    say("اتمسح اللوج");
  });

  paintLog();
  tick();
  setInterval(tick, 1000);
  window.garageLog = { events: function () { return events.slice(); } };
})();

/* ==========================================================================
   City Garage - how long a car takes to find a bay
   The log already notices a car coming in and a bay being taken. This block
   pairs the two and keeps a running average, which is the number a real garage
   would care about most.
   ========================================================================== */
(function () {
  "use strict";

  var panel = document.getElementById("gnum");
  if (!panel || typeof stats !== "function") return;

  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }

  var row = document.createElement("div");
  row.className = "row gfind";
  row.innerHTML = '<span>وقت إيجاد مكان</span><b id="gFindAvg">—</b>';
  var css = document.createElement("style");
  css.textContent = "#gnum .gfind{display:flex;justify-content:space-between;gap:8px;white-space:nowrap;font-size:11px;color:#a9bedb;margin-top:5px}" +
    "#gnum .gfind b{color:#cfe8ff;font:600 11.5px/1 Consolas,monospace}";
  document.head.appendChild(css);

  /* put it under the uptime line, above the log */
  var logBox = panel.querySelector(".glog");
  if (logBox && logBox.parentNode === panel) panel.insertBefore(row, logBox);
  else panel.appendChild(row);

  var el = row.querySelector("#gFindAvg");
  var lastIn = 0, waiting = [], total = 0, count = 0, prev = null;

  setInterval(function () {
    var s = stats();
    var now = { occ: s.occ, entered: s.entered, exited: s.exited, inside: s.inside };
    if (prev) {
      /* a car came through the entry: start the clock for it */
      var cameIn = now.entered - prev.entered;
      for (var i = 0; i < cameIn; i++) waiting.push(Date.now());
      /* a bay got taken: the oldest car still looking is the one that found it */
      if (now.occ > prev.occ && now.entered === prev.entered && waiting.length) {
        var t0 = waiting.shift();
        var dt = (Date.now() - t0) / 1000;
        if (dt >= 0 && dt < 600) { total += dt; count++; }
      }
      /* a car left without parking: drop the oldest clock so the queue stays honest */
      var wentOut = now.exited - prev.exited;
      for (var j = 0; j < wentOut && waiting.length; j++) waiting.shift();
    }
    prev = now;
    if (count) {
      var avg = total / count;
      el.textContent = num(Math.round(avg)) + " ث · " + num(count) + " عربية";
    } else {
      el.textContent = waiting.length ? "مستنية · " + num(waiting.length) : "—";
    }
  }, 1000);
})();

/* ==========================================================================
   20) A SMALL CONTROL STRIP FOR THE SIMULATION ITSELF
       Rain strength, freezing the cars, stepping a single frame, filling the
       garage, emptying it, sending everybody home, jumping the camera to the
       car nearest the entry gate, and a real frame-rate readout.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof stats !== "function" || typeof cars === "undefined") return;

  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }

  var css = document.createElement("style");
  css.textContent =
    "#gsim{position:fixed;right:12px;bottom:12px;z-index:44;font-family:inherit;direction:rtl}" +
    "#gsim .bar{display:flex;align-items:center;gap:6px;background:rgba(8,16,28,.82);border:1px solid rgba(120,180,255,.28);border-radius:10px;padding:6px 8px;backdrop-filter:blur(6px);box-shadow:0 6px 18px rgba(0,0,0,.35)}" +
    "#gsim .chip{font:600 11px/1 Consolas,monospace;color:#9fc4ee;background:transparent;border:1px solid rgba(120,180,255,.3);border-radius:7px;padding:6px 9px;cursor:pointer}" +
    "#gsim .chip:hover{color:#dff0ff;border-color:rgba(140,200,255,.65)}" +
    "#gsim .chip.on{background:rgba(90,160,255,.22);color:#e8f4ff;border-color:rgba(140,200,255,.7)}" +
    "#gsim .fps{font:600 11px/1 Consolas,monospace;color:#7fd6a8;min-width:46px;text-align:center}" +
    "#gsim .body{display:none;flex-wrap:wrap;gap:6px;margin-bottom:6px;max-width:100%;max-height:min(56vh,460px);overflow-y:auto}" +
    "#gsim.open .body{display:flex}" +
    "#gsim .rng{display:flex;align-items:center;gap:7px;background:rgba(8,16,28,.82);border:1px solid rgba(120,180,255,.28);border-radius:10px;padding:6px 9px;margin-bottom:6px}" +
    "#gsim .rng span{font:600 11px/1 inherit;color:#9fc4ee;white-space:nowrap}" +
    "#gsim input[type=range]{width:110px;accent-color:#5aa0ff}" +
    "#gsim.open{background:rgba(6,12,22,.97);border:1px solid rgba(120,180,255,.3);border-radius:12px;padding:7px}@media(max-width:700px){#gsim{right:6px;top:58px;bottom:auto;max-width:calc(100vw - 12px)}#gsim .rng{display:none}#gsim.open .rng{display:flex}#gsim .body{max-width:100%;gap:5px}#gsim .chip{padding:6px 7px;font-size:10.5px}#gsim .rng input[type=range]{width:80px}}";
  document.head.appendChild(css);

  var root = document.createElement("div");
  root.id = "gsim";
  root.innerHTML =
    '<div class="rng"><span>شدة المطر</span><input id="gsimRain" type="range" min="0" max="100" step="5" value="100"><b id="gsimRainV" style="font:600 11px/1 Consolas,monospace;color:#cfe8ff;min-width:30px;text-align:left">100٪</b></div>' +
    '<div class="body">' +
      '<button class="chip" id="gsimFreeze" type="button">تجميد العربية</button>' +
      '<button class="chip" id="gsimStep" type="button">خطوة واحدة</button>' +
      '<button class="chip" id="gsimFill" type="button">املا الجراج</button>' +
      '<button class="chip" id="gsimEmpty" type="button">فضّي الجراج</button>' +
      '<button class="chip" id="gsimOut" type="button">خرّج الكل</button>' +
      '<button class="chip" id="gsimNear" type="button">أقرب عربية للبوابة</button>' +
    '</div>' +
    '<div class="bar"><button class="chip" id="gsimToggle" type="button">🎚 تحكم</button><span class="fps" id="gsimFps">—</span></div>';
  document.body.appendChild(root);

  var $ = function (id) { return root.querySelector("#" + id); };
  var btnToggle = $("gsimToggle"), btnFreeze = $("gsimFreeze"), btnStep = $("gsimStep");
  var btnFill = $("gsimFill"), btnEmpty = $("gsimEmpty"), btnOut = $("gsimOut"), btnNear = $("gsimNear");
  var rng = $("gsimRain"), rngV = $("gsimRainV"), fpsEl = $("gsimFps");

  /* it starts closed: with this many buttons an open sheet would cover the
     garage and the map, so it opens when it is asked for */

  btnToggle.addEventListener("click", function () {
    root.classList.toggle("open");
    btnToggle.classList.toggle("on", root.classList.contains("open"));
  });
  if (root.classList.contains("open")) btnToggle.classList.add("on");
  root.style.maxWidth = "min(360px,94vw)";

  function say(t) { if (typeof toast === "function") toast(t); }

  /* ---- rain strength: hide the tail of the drop list and slow what is left -- */
  function setRain(pct) {
    pct = Math.max(0, Math.min(100, pct));
    var keep = Math.round(NRAIN * pct / 100);
    for (var i = 0; i < NRAIN; i++) {
      if (i < keep) { rainFade[i * 2] = 0.0; rainFade[i * 2 + 1] = 0.17; }
      else { rainFade[i * 2] = 0.0; rainFade[i * 2 + 1] = 0.0; }
    }
    rainOn = pct > 0;
    rngV.textContent = num(pct) + "٪";
  }
  rng.addEventListener("input", function () { setRain(+rng.value); });
  setRain(100);

  /* ---- freeze only the cars: the camera and the orbit keys keep working ---- */
  btnFreeze.addEventListener("click", function () {
    paused = !paused;
    btnFreeze.classList.toggle("on", paused);
    say(paused ? "العربيات واقفة" : "العربيات ماشية");
  });

  /* ---- one frame while paused ---- */
  btnStep.addEventListener("click", function () {
    if (!paused) { say("شغّل التجميد الأول"); return; }
    paused = false;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { paused = true; });
    });
    say("خطوة");
  });

  /* ---- fill every free bay, the same way the page's own prefill does ---- */
  btnFill.addEventListener("click", function () {
    var before = stats().occ;
    if (typeof prefill === "function") prefill(999);
    var after = stats().occ;
    say(after > before ? "دخلت " + num(after - before) + " عربية" : "الجراج مليان");
  });

  /* ---- empty it: parked cars vanish, the bays go free again ---- */
  btnEmpty.addEventListener("click", function () {
    var n = 0;
    /* a parked car has no leg, so it cannot be flagged "gone" and left for the
       simulation to step: it would be stepped once with an empty leg. Take it
       straight out of the list instead, and let go of anything holding it. */
    for (var i = cars.length - 1; i >= 0; i--) {
      var c = cars[i];
      if (c.state !== "parked") continue;
      if (c.bay) { c.bay.state = 0; c.bay.car = null; c.bay = null; }
      if (cam.car === c) { cam.car = null; cam.mode = "orbit"; }
      if (typeof LIFT !== "undefined" && LIFT.car === c) LIFT.car = null;
      cars.splice(i, 1); n++;
    }
    say(n ? "خرجت " + num(n) + " عربية" : "مفيش عربيات راكنة");
  });

  /* ---- send everybody out through the normal exit path ---- */
  btnOut.addEventListener("click", function () {
    var n = 0;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state !== "parked") continue;
      c.dwell = 0.01; n++;
    }
    say(n ? num(n) + " عربية طالعة" : "مفيش عربيات راكنة");
  });

  /* ---- fly to the car nearest the entry gate ---- */
  btnNear.addEventListener("click", function () {
    var best = null, bd = 1e9;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "gone") continue;
      var d = Math.abs(c.x - GATE_X);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) { say("مفيش عربية جوه"); return; }
    if (window.garageCam && window.garageCam.fly) {
      window.garageCam.fly({ yaw: cam.yaw, pitch: 0.42, dist: 20,
        tx: best.x, ty: (best.y || 0) + 1.1, tz: best.z }, 700);
    }
    say("عربية رقم " + num(best.id));
  });

  /* ---- a real frame rate, measured here rather than guessed ---- */
  var frames = 0, t0 = performance.now();
  (function tick(now) {
    frames++;
    if (now - t0 >= 2000) {
      var f = Math.round(frames * 1000 / (now - t0));
      fpsEl.textContent = f > 0 ? num(f) + " إطار" : "—";
      fpsEl.title = f > 0 ? "القياس من المتصفح نفسه" : "المتصفح واقف مش بيرسم";
      frames = 0; t0 = now;
    }
    requestAnimationFrame(tick);
  })(performance.now());
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) fpsEl.textContent = "—";
    frames = 0; t0 = performance.now();
  });

  /* ---- three fingers on the canvas: rain on or off (item 8) ---- */
  var touches = 0;
  window.addEventListener("touchstart", function (e) {
    touches = e.touches.length;
    if (touches === 3) {
      rainOn = !rainOn;
      setRain(rainOn ? 100 : 0);
      rng.value = rainOn ? 100 : 0;
      say(rainOn ? "المطر شغال" : "المطر وقف");
    }
  }, { passive: true });

  window.garageSim = {
    rain: setRain,
    freeze: function (v) { paused = !!v; btnFreeze.classList.toggle("on", paused); },
    fill: function () { if (typeof prefill === "function") prefill(999); },
    empty: function () { btnEmpty.click(); }
  };
})();

/* ==========================================================================
   21) VIEW HELPERS: smooth preset changes, a 16:9 frame, a locked height,
       straight-to-the-ramp and straight-to-the-lift views, a reset that also
       puts the field of view back, and two guards for a broken canvas.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || typeof preset !== "function") return;

  function say(t) { if (typeof toast === "function") toast(t); }
  function here() {
    return { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist,
             tx: cam.target[0], ty: cam.target[1], tz: cam.target[2] };
  }
  function go(v, dur) {
    if (window.garageCam && window.garageCam.fly) window.garageCam.fly(v, dur || 800);
  }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");

  function addBtn(label, id) {
    if (!body) return null;
    var b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.id = id; b.textContent = label;
    body.appendChild(b);
    return b;
  }

  /* ---- 23: a preset change glides instead of cutting ---- */
  var PRESET_KEYS = { Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4",
                      Digit5: "5", Digit6: "6", Digit7: "7", Digit8: "8",
                      Numpad1: "1", Numpad2: "2", Numpad3: "3", Numpad4: "4",
                      Numpad5: "5", Numpad6: "6", Numpad7: "7", Numpad8: "8" };
  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    var k = PRESET_KEYS[e.code];
    if (!k) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (window.garageCaption) window.garageCaption(k);
    var before = here();
    preset(k);                       /* let the page work out where it wants to be */
    var after = here();
    /* put the camera back, then glide to the answer */
    cam.yaw = before.yaw; cam.pitch = before.pitch; cam.dist = before.dist;
    cam.target[0] = before.tx; cam.target[1] = before.ty; cam.target[2] = before.tz;
    go(after, 850);
  }, true);

  /* ---- 25: a 16:9 frame for recording ---- */
  var bars = null;
  function buildBars() {
    if (bars) return bars;
    bars = {};
    ["top", "bottom", "left", "right"].forEach(function (side) {
      var d = document.createElement("div");
      d.style.cssText = "position:fixed;background:#000;z-index:41;pointer-events:none;display:none;" +
        (side === "top" ? "left:0;right:0;top:0" : side === "bottom" ? "left:0;right:0;bottom:0" :
         side === "left" ? "top:0;bottom:0;left:0" : "top:0;bottom:0;right:0");
      document.body.appendChild(d);
      bars[side] = d;
    });
    return bars;
  }
  var letterOn = false;
  function sizeBars() {
    if (!bars || !letterOn) return;
    var w = window.innerWidth, h = window.innerHeight, want = 16 / 9;
    var bh = 0, bw = 0;
    if (w / h > want) bw = Math.round((w - h * want) / 2);
    else bh = Math.round((h - w / want) / 2);
    bars.top.style.height = bh + "px"; bars.top.style.width = "100%"; bars.top.style.display = bh ? "block" : "none";
    bars.bottom.style.height = bh + "px"; bars.bottom.style.width = "100%"; bars.bottom.style.display = bh ? "block" : "none";
    bars.left.style.width = bw + "px"; bars.left.style.height = "100%"; bars.left.style.display = bw ? "block" : "none";
    bars.right.style.width = bw + "px"; bars.right.style.height = "100%"; bars.right.style.display = bw ? "block" : "none";
  }
  var btnLetter = addBtn("إطار 9:16", "gviewLetter");
  if (btnLetter) btnLetter.addEventListener("click", function () {
    letterOn = !letterOn;
    buildBars();
    btnLetter.classList.toggle("on", letterOn);
    if (!letterOn) { ["top", "bottom", "left", "right"].forEach(function (s) { bars[s].style.display = "none"; }); }
    else sizeBars();
    say(letterOn ? "إطار 9:16" : "الإطار اتشال");
  });
  window.addEventListener("resize", sizeBars);

  /* ---- 30: keep the camera at one height for teaching ---- */
  var lockY = null;
  var btnLock = addBtn("ثبّت الارتفاع", "gviewLock");
  if (btnLock) btnLock.addEventListener("click", function () {
    if (lockY === null) { lockY = cam.target[1]; btnLock.classList.add("on"); say("الارتفاع ثابت"); }
    else { lockY = null; btnLock.classList.remove("on"); say("الارتفاع حر"); }
  });
  (function holdHeight() {
    if (lockY !== null && cam.mode !== "follow") cam.target[1] = lockY;
    requestAnimationFrame(holdHeight);
  })();

  /* ---- 31 and 32: straight to the ramp and straight to the lift ---- */
  var btnRamp = addBtn("الرامب", "gviewRamp");
  if (btnRamp) btnRamp.addEventListener("click", function () {
    if (typeof RAMP === "undefined") return;
    go({ yaw: -1.15, pitch: 0.42, dist: 34,
         tx: RAMP.cx - RAMP.r * 0.6, ty: DECK_Y * 0.5, tz: RAMP.cz }, 900);
    say("الرامب الحلزوني");
  });
  var btnLift = addBtn("المصعد", "gviewLift");
  if (btnLift) btnLift.addEventListener("click", function () {
    if (typeof LIFT === "undefined") return;
    go({ yaw: -0.55, pitch: 0.5, dist: 26, tx: LIFT.x, ty: LIFT.y * 0.6, tz: LIFT.z }, 900);
    say("مصعد العربيات");
  });

  /* ---- 33: a reset that puts the field of view back too ---- */
  var btnReset = addBtn("إعادة الضبط", "gviewReset");
  if (btnReset) btnReset.addEventListener("click", function () {
    cam.fov = Math.PI / 3;
    lockY = null;
    if (btnLock) btnLock.classList.remove("on");
    go({ yaw: -0.75, pitch: 0.52, dist: 56, tx: -8, ty: 2, tz: 2 }, 900);
    say("رجعت للوضع الأصلي");
  });

  /* ---- 48: a lost WebGL context gets an offer to reload ---- */
  var canvasEl = document.querySelector("canvas");
  if (canvasEl) {
    canvasEl.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      if (document.getElementById("glLost")) return;
      var box = document.createElement("div");
      box.id = "glLost";
      box.style.cssText = "position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;" +
        "background:rgba(4,8,14,.92);color:#dff0ff;font:600 14px/1.6 inherit;direction:rtl;text-align:center;padding:20px";
      box.innerHTML = '<div>الرسم اتوقف لأن المتصفح فقد سياق WebGL.<br>' +
        '<button id="glLostBtn" style="margin-top:12px;padding:9px 16px;border-radius:9px;border:1px solid rgba(120,180,255,.5);' +
        'background:rgba(90,160,255,.2);color:#e8f4ff;font:600 13px inherit;cursor:pointer">إعادة تحميل الصفحة</button></div>';
      document.body.appendChild(box);
      document.getElementById("glLostBtn").addEventListener("click", function () { location.reload(); });
    });
    canvasEl.addEventListener("webglcontextrestored", function () {
      var b = document.getElementById("glLost");
      if (b) b.remove();
    });

    /* ---- 49: a canvas that collapses to nothing on a rotate ---- */
    function checkSize() {
      setTimeout(function () {
        if (canvasEl.clientWidth < 2 || canvasEl.clientHeight < 2) {
          window.dispatchEvent(new Event("resize"));
          say("المقاس اتصفّر، جرّبت أصلحه");
        }
      }, 320);
    }
    window.addEventListener("orientationchange", checkSize);
    window.addEventListener("resize", checkSize);
  }

  /* ---- 46: does this browser even allow localStorage? ---- */
  var lsOk = true;
  try { window.localStorage.setItem("garage.probe", "1"); window.localStorage.removeItem("garage.probe"); }
  catch (err) { lsOk = false; }
  if (!lsOk && strip) {
    var warn = document.createElement("div");
    warn.style.cssText = "font:600 10.5px/1.4 inherit;color:#ffb4a2;background:rgba(8,16,28,.9);" +
      "border:1px solid rgba(255,140,120,.35);border-radius:8px;padding:5px 7px;margin-bottom:5px";
    warn.textContent = "المتصفح مانع التخزين المحلي، الحفظ بيتصرف كأنه مش موجود";
    strip.insertBefore(warn, strip.firstChild);
  }

  window.garageView = {
    preset: function (k) { var b = here(); preset(k); var a = here();
      cam.yaw = b.yaw; cam.pitch = b.pitch; cam.dist = b.dist;
      cam.target[0] = b.tx; cam.target[1] = b.ty; cam.target[2] = b.tz; go(a, 850); },
    letterbox: function (v) { if (btnLetter) { if (!!v !== letterOn) btnLetter.click(); } },
    lockHeight: function (v) { if (btnLock && (lockY === null) !== !!v) btnLock.click(); }
  };
})();

/* ==========================================================================
   22) THE TEACHING AND ACCESSIBILITY LAYER
       A button for the matrix inspector, a printable command sheet, the
       matrices as text, live counters (average parked time, cars turned away,
       longest wait at the gate, the clock, how many are inside, the followed
       car's heading and speed), and the small things that make the page usable
       with a keyboard, a screen reader or a projector.
   ========================================================================== */
(function () {
  "use strict";

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  var bar = strip && strip.querySelector(".bar");
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }

  /* ---- keyboard focus, phone sizes, a high contrast mode ---- */
  var css = document.createElement("style");
  css.textContent =
    "#gsim .chip:focus-visible,#gnum button:focus-visible,#gsim input:focus-visible{outline:2px solid #7fd6ff;outline-offset:2px}" +
    "#gskip{position:fixed;top:-60px;left:12px;z-index:70;background:#0b1626;color:#dff0ff;padding:10px 14px;border-radius:0 0 10px 10px;" +
      "font:600 12px inherit;text-decoration:none;border:1px solid rgba(120,180,255,.5);transition:top .15s}" +
    "#gskip:focus{top:0}" +
    "#gprint{display:none}" +
    "@media print{body>*{display:none!important}#gprint{display:block!important;color:#000;background:#fff;" +
      "font:12px/1.6 Georgia,serif;padding:18mm 16mm}#gprint h1{font-size:18pt;margin:0 0 4pt}" +
      "#gprint h2{font-size:12pt;margin:14pt 0 4pt}#gprint table{border-collapse:collapse;width:100%}" +
      "#gprint td{border-bottom:1px solid #bbb;padding:3pt 6pt;vertical-align:top}#gprint td:first-child{width:34%;font-weight:700}}" +
    "@media(max-width:700px){#gsim .chip{min-height:44px;font-size:11px;padding:0 9px}" +
      "#gsim .rng{min-height:44px}#gsim .rng span{font-size:11px}#gsim .fps{font-size:11px}}" +
    "body.ghc #gnum,body.ghc #gsim .bar,body.ghc #gsim .body,body.ghc #gsim .rng{background:#000!important}" +
    "body.ghc #gnum .row,body.ghc #gnum span,body.ghc #gsim span{color:#fff!important}" +
    "body.ghc #gnum b,body.ghc #gsim b{color:#fff700!important}" +
    "body.ghc #gsim .chip{color:#fff!important;border-color:#fff!important;background:#000!important}";
  document.head.appendChild(css);

  /* ---- a skip link and a described canvas ---- */
  var skip = document.createElement("a");
  skip.id = "gskip"; skip.href = "#gsim"; skip.textContent = "تخطَّ للتحكم";
  document.body.insertBefore(skip, document.body.firstChild);
  var cv = document.querySelector("canvas");
  if (cv) {
    cv.setAttribute("role", "img");
    cv.setAttribute("aria-label",
      "محاكاة جراج سيارات ثلاثية الأبعاد: طابقان، بوابة دخول وبوابة خروج، " +
      "رامب حلزوني ومصعد. كل الأرقام والتحكم موجودة في اللوحات الجانبية.");
  }

  function addBtn(label, id, aria) {
    if (!body) return null;
    var b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.id = id; b.textContent = label;
    b.setAttribute("aria-label", aria || label);
    body.appendChild(b);
    return b;
  }

  /* ---- 52: the matrix inspector, opened from a button ---- */
  var btnMat = addBtn("المصفوفات", "gviewMat", "افتح فاحص المصفوفات");
  if (btnMat) btnMat.addEventListener("click", function () {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyM", key: "m", bubbles: true }));
  });

  /* ---- 60: the same matrices as plain text, copyable ---- */
  function fmt(name, m) {
    /* the renderer keeps its matrices as one flat 16-number array, so take it
       four at a time; a nested 4x4 array would print the same way */
    var flat = [];
    if (m && m.length === 16 && typeof m[0] === "number") {
      for (var k = 0; k < 16; k++) flat.push(m[k]);
    } else if (m) {
      for (var r = 0; r < m.length; r++) for (var c = 0; c < (m[r] || []).length; c++) flat.push(m[r][c]);
    }
    var out = name + ":\n";
    for (var i = 0; i < flat.length; i += 4) {
      var rowv = [];
      for (var j = 0; j < 4 && i + j < flat.length; j++) rowv.push((+flat[i + j]).toFixed(3).padStart(9));
      out += rowv.join(" ") + "\n";
    }
    return out;
  }
  var btnMatText = addBtn("المصفوفات نص", "gviewMatText", "اعرض المصفوفات كنص");
  if (btnMatText) btnMatText.addEventListener("click", function () {
    if (!lastMatrices) { say("لسه مفيش إطار مرسوم"); return; }
    var box = document.getElementById("gmat");
    if (box) { box.remove(); return; }
    box = document.createElement("div");
    box.id = "gmat";
    box.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:58;max-width:min(680px,92vw);" +
      "max-height:70vh;overflow:auto;background:rgba(6,12,22,.97);border:1px solid rgba(120,180,255,.4);border-radius:12px;" +
      "padding:12px 14px;direction:ltr;text-align:left";
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px">' +
      '<b style="color:#9fc4ee;font:600 12px Consolas,monospace">PROJECTION / VIEW</b>' +
      '<button id="gmatX" style="background:none;border:1px solid rgba(120,180,255,.4);color:#cfe8ff;border-radius:7px;' +
      'padding:4px 9px;cursor:pointer;font:600 11px inherit">إغلاق</button></div>' +
      '<pre style="margin:0;color:#dff0ff;font:11px/1.5 Consolas,monospace;white-space:pre-wrap">' +
      fmt("proj", lastMatrices.proj) + "\n\n" + fmt("view", lastMatrices.view) + "</pre>";
    document.body.appendChild(box);
    document.getElementById("gmatX").addEventListener("click", function () { box.remove(); });
  });

  /* ---- 57: a command sheet that prints cleanly ---- */
  function row(a, b) { return "<tr><td>" + a + "</td><td>" + b + "</td></tr>"; }
  var sheet = document.createElement("div");
  sheet.id = "gprint";
  sheet.innerHTML =
    '<h1>City Garage · محاكاة جراج سيارات</h1>' +
    '<p>Computer Graphics course project · Mohamed Ibrahem · WebGL خام بدون مكتبات</p>' +
    '<h2>لوحة المفاتيح</h2><table>' +
    row("F", "متابعة عربية (وبعدها التالية)") +
    row("G", "كاميرا حرة") + row("0", "دوران تلقائي") +
    row("V", "مرور سينمائي") + row("P", "منظور / مسقط") +
    row("M", "فاحص المصفوفات") + row("1 – 8", "مناظر جاهزة") +
    row("+ / -", "سرعة المحاكاة") + row("Space", "إيقاف مؤقت") +
    row("X", "إخراج عربية") + row("R", "المطر") + row("H", "إخفاء الواجهة") +
    row("K / L", "تسجيل وإعادة") + row("S / A / E", "حفظ منظر، المنظر التالي، تصدير") +
    row("Z", "رجوع خطوة للكاميرا") + row("?", "اختصارات") +
    '</table><h2>الأرقام</h2><table>' +
    row("السعة", "60 مكان في الطابق الأرضي و20 في الدور العلوي") +
    row("الطوابق", "أرضي وعلوي، يوصل بينهما رامب حلزوني ومصعد") +
    row("القياس", "كل الأرقام من المحاكاة نفسها، مش أرقام مكتوبة") + '</table>';
  document.body.appendChild(sheet);
  var btnPrint = addBtn("طباعة الورقة", "gviewPrint", "اطبع ورقة الأوامر");
  if (btnPrint) btnPrint.addEventListener("click", function () { window.print(); });

  /* ---- 86 and 87: the counters can be zeroed and exported ---- */
  var btnZero = addBtn("صفر العدّادات", "gviewZero", "ارجع عدادات الدخول والخروج للصفر");
  if (btnZero) btnZero.addEventListener("click", function () {
    entered = 0; exited = 0; simClock = 0;
    say("العدّادات اتصفّرت");
  });
  var btnCsv = addBtn("عدّادات CSV", "gviewCsv", "نزّل العدادات كملف CSV");
  if (btnCsv) btnCsv.addEventListener("click", function () {
    var s = stats();
    var rows = [["counter", "value"],
      ["free", s.free], ["occupied", s.occ], ["total", s.total],
      ["free_upper", s.free2], ["occupied_upper", s.occ2], ["total_upper", s.total2],
      ["inside", s.inside], ["entered", s.entered], ["exited", s.exited],
      ["sim_seconds", Math.round(simClock)]];
    var csv = rows.map(function (r) { return r.join(","); }).join("\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "garage-counters.csv";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    say("نزل ملف العدادات");
  });

  /* ---- 97: a high contrast mode for a projector ---- */
  var btnHc = addBtn("تباين عالي", "gviewHc", "شغّل وضع التباين العالي");
  if (btnHc) btnHc.addEventListener("click", function () {
    document.body.classList.toggle("ghc");
    btnHc.classList.toggle("on", document.body.classList.contains("ghc"));
  });

  /* ---- 59: how many cars are inside, on the bar itself ---- */
  var chipInside = null;
  if (bar) {
    chipInside = document.createElement("span");
    chipInside.className = "fps";
    chipInside.style.color = "#9fc4ee";
    chipInside.textContent = "داخل —";
    bar.appendChild(chipInside);
  }

  /* ---- 82, 84, 85, 88: live counters from the simulation itself ---- */
  var stat = document.createElement("div");
  stat.className = "gstat";
  stat.style.cssText = "width:100%;display:flex;flex-wrap:wrap;gap:4px 10px;font:600 10.5px/1.5 inherit;" +
    "color:#9fc4ee;border-top:1px solid rgba(120,180,255,.2);margin-top:2px;padding-top:5px;direction:rtl";
  if (body) body.appendChild(stat);

  var seen = {}, everParked = {}, queueAt = {}, parkedAt = {};
  var stayTotal = 0, stayCount = 0, turnedAway = 0, maxWait = 0;

  setInterval(function () {
    var now = Date.now(), live = {}, list = (typeof cars !== "undefined") ? cars : [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      live[c.id] = 1;
      if (c.state === "parked") {
        everParked[c.id] = 1;
        if (!parkedAt[c.id]) parkedAt[c.id] = now;
        if (queueAt[c.id]) { maxWait = Math.max(maxWait, (now - queueAt[c.id]) / 1000); delete queueAt[c.id]; }
      } else {
        if (parkedAt[c.id]) { stayTotal += (now - parkedAt[c.id]) / 1000; stayCount++; delete parkedAt[c.id]; }
        if ((c.state === "queue" || c.state === "arrive") && !queueAt[c.id]) queueAt[c.id] = now;
      }
      seen[c.id] = 1;
    }
    for (var id in seen) {
      if (live[id]) continue;
      if (parkedAt[id]) { stayTotal += (now - parkedAt[id]) / 1000; stayCount++; delete parkedAt[id]; }
      if (!everParked[id]) turnedAway++;
      delete seen[id]; delete queueAt[id];
    }

    var s = stats();
    if (chipInside) chipInside.textContent = "داخل " + num(s.inside);
    var bits = [];
    bits.push("ركن متوسط " + (stayCount ? num(Math.round(stayTotal / stayCount)) + " ث" : "—"));
    bits.push("اتردّوا " + num(turnedAway));
    bits.push("أطول انتظار " + (maxWait ? num(Math.round(maxWait)) + " ث" : "—"));
    /* 85: the simulation clock as a time of day, starting at eight */
    var mins = 8 * 60 + Math.floor(simClock / 60);
    var hh = Math.floor(mins / 60) % 24, mm = mins % 60;
    bits.push("الساعة " + num(("0" + hh).slice(-2)) + ":" + num(("0" + mm).slice(-2)));
    /* 61: the followed car, heading and speed */
    if (cam.mode === "follow" && cam.car) {
      var deg = Math.round((cam.car.heading * 180 / Math.PI + 360) % 360);
      bits.push("متابعة: اتجاه " + num(deg) + "° · " + num((cam.car.v || 0).toFixed(1)) + " م/ث");
    }
    stat.textContent = bits.join(" · ");
  }, 1000);

  /* ---- 68: open the page already in cinematic mode ---- */
  if (/[?&]cine=1/.test(location.search) && typeof setCine === "function") {
    setTimeout(function () { setCine(true); }, 900);
  }

  window.garageTeach = { matrices: function () { if (btnMatText) btnMatText.click(); },
    print: function () { window.print(); }, zero: function () { if (btnZero) btnZero.click(); } };
})();

/* ==========================================================================
   23) SOUND, OFF BY DEFAULT
       A whisper-quiet engine hum that follows the simulation speed, a beep at
       the barrier when a car comes in, a click when a bay fills, and a mute
       button that remembers the answer.
   ========================================================================== */
(function () {
  "use strict";

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  if (!body) return;

  var KEY = "garage.sound.v1";
  var muted = true;                      /* silent until he asks for sound */
  try { if (window.localStorage.getItem(KEY) === "1") muted = false; } catch (e) {}

  var ctx = null, master = null, hum = null, humGain = null;

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.06;   /* a whisper, never a blast */
    master.connect(ctx.destination);
    hum = ctx.createOscillator();
    hum.type = "sine";
    hum.frequency.value = 58;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    hum.connect(humGain); humGain.connect(master);
    hum.start();
    return ctx;
  }

  function blip(freq, dur, level) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = "triangle";
    o.frequency.value = freq;
    g.gain.value = 0;
    o.connect(g); g.connect(master);
    var t = c.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level || 0.5, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }

  var btn = document.createElement("button");
  btn.className = "chip"; btn.type = "button"; btn.id = "gsound";
  btn.textContent = muted ? "🔇 صوت مقفول" : "🔊 الصوت شغال";
  btn.setAttribute("aria-label", "تشغيل أو قفل الصوت");
  body.appendChild(btn);
  btn.addEventListener("click", function () {
    muted = !muted;
    try { window.localStorage.setItem(KEY, muted ? "0" : "1"); } catch (e) {}
    btn.textContent = muted ? "🔇 صوت مقفول" : "🔊 الصوت شغال";
    btn.classList.toggle("on", !muted);
    if (!muted) { ensure(); if (ctx && ctx.state === "suspended") ctx.resume(); blip(660, 0.09, 0.3); }
    if (master) master.gain.value = muted ? 0 : 0.06;
  });
  if (!muted) btn.classList.add("on");

  /* the hum follows the speed; the two events follow the counters */
  var prev = null;
  setInterval(function () {
    var s = stats();
    if (humGain && ctx) {
      var want = muted ? 0 : Math.min(0.035, 0.008 * (typeof simSpeed !== "undefined" ? simSpeed : 1));
      humGain.gain.value += (want - humGain.gain.value) * 0.2;
      hum.frequency.value = 52 + 6 * (typeof simSpeed !== "undefined" ? simSpeed : 1);
    }
    if (prev) {
      if (s.entered > prev.entered) blip(880, 0.07, 0.35);        /* the barrier */
      if (s.occ > prev.occ) blip(1240, 0.05, 0.25);               /* a bay filled */
    }
    prev = s;
  }, 700);

  window.garageBeep = function (freq, dur, level) { blip(freq || 440, dur || 0.09, level || 0.3); };
  window.garageSound = {
    muted: function () { return muted; },
    toggle: function () { btn.click(); return muted; },
    state: function () { return ctx ? ctx.state : "none"; }
  };
})();

/* ==========================================================================
   24) TOUCH, CAPTIONS AND THE SMALL VIEW EXTRAS
       A thumb pad for a phone (orbit with one finger, the pinch zoom is
       mobile.js), a stop button inside the follow banner, a slow orbit for a
       background loop, an orthographic view of the deck, a caption that names
       the view you just moved to, an explanation of why a square is two
       triangles, and respect for a device that asks for less motion.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function stopIntro() {
    if (typeof INTRO !== "undefined") INTRO.on = false;
    if (typeof setCine === "function") setCine(false);
  }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  function addBtn(label, id, aria) {
    if (!body) return null;
    var b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.id = id; b.textContent = label;
    b.setAttribute("aria-label", aria || label);
    body.appendChild(b);
    return b;
  }

  /* ---- 3 and 19: a thumb pad that orbits the camera ---- */
  var touchy = ("ontouchstart" in window) || navigator.maxTouchPoints > 0;
  if (touchy) {
    var padCss = document.createElement("style");
    padCss.textContent =
      "#gpad{position:fixed;left:10px;bottom:214px;width:96px;height:96px;border-radius:50%;z-index:43;" +
      "background:rgba(8,16,28,.55);border:1px solid rgba(120,180,255,.35);touch-action:none}" +
      "#gpad .knob{position:absolute;left:50%;top:50%;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;" +
      "background:rgba(140,200,255,.5);border:1px solid rgba(200,230,255,.8)}" +
      "#gpad span{position:absolute;left:0;right:0;bottom:-17px;text-align:center;font:600 10px inherit;color:#9fc4ee}" +
      "@media(min-width:760px){#gpad{display:none}}";
    document.head.appendChild(padCss);
    var pad = document.createElement("div");
    pad.id = "gpad";
    pad.innerHTML = '<div class="knob"></div><span>حرّك الكاميرا</span>';
    document.body.appendChild(pad);
    var knob = pad.querySelector(".knob");
    var drag = null;
    pad.addEventListener("pointerdown", function (e) {
      drag = { x: e.clientX, y: e.clientY };
      pad.setPointerCapture(e.pointerId);
      stopIntro();
      e.preventDefault();
    });
    pad.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      cam.yaw -= dx * 0.008;
      cam.pitch = clamp(cam.pitch + dy * 0.006, 0.04, 1.54);
      cam.auto = false; cam.idle = 0;
      knob.style.transform = "translate(" + clamp(dx, -28, 28) + "px," + clamp(dy, -28, 28) + "px)";
      drag = { x: e.clientX, y: e.clientY };
    });
    function release() { drag = null; knob.style.transform = ""; }
    pad.addEventListener("pointerup", release);
    pad.addEventListener("pointercancel", release);
  }

  /* ---- 10: a stop button inside the follow banner ---- */
  var fl = document.getElementById("follow");
  if (fl) {
    var stopBtn = document.createElement("button");
    stopBtn.type = "button";
    stopBtn.textContent = "توقّف";
    stopBtn.setAttribute("aria-label", "توقّف عن متابعة العربية");
    stopBtn.style.cssText = "margin-right:10px;padding:3px 9px;border-radius:7px;cursor:pointer;" +
      "border:1px solid rgba(200,230,255,.7);background:rgba(90,160,255,.25);color:#eaf6ff;font:600 10px inherit";
    stopBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      cam.mode = "orbit"; cam.car = null; fl.style.opacity = 0;
      say("وقفت المتابعة");
    });
    fl.appendChild(stopBtn);
  }

  /* ---- 29: a slow orbit for a background loop ---- */
  var orbitOn = false;
  var btnOrbit = addBtn("دوران بطيء", "gviewOrbit", "دوران بطيء للكاميرا للخلفية");
  if (btnOrbit) btnOrbit.addEventListener("click", function () {
    orbitOn = !orbitOn;
    btnOrbit.classList.toggle("on", orbitOn);
    if (orbitOn) { stopIntro(); cam.auto = false; say("دوران بطيء"); }
    else say("الدوران وقف");
  });
  (function spin() {
    if (orbitOn) { cam.yaw += 0.0016; cam.idle = 0; }
    requestAnimationFrame(spin);
  })();
  window.addEventListener("pointerdown", function () { if (orbitOn) { orbitOn = false; if (btnOrbit) btnOrbit.classList.remove("on"); } }, true);

  /* ---- 34: an orthographic view of the deck ---- */
  var btnOrtho = addBtn("مسقط علوي", "gviewOrtho", "منظر مسقط عمودي على الدور العلوي");
  if (btnOrtho) btnOrtho.addEventListener("click", function () {
    stopIntro();
    cam.ortho = true; cam.yaw = 0; cam.pitch = 1.52; cam.dist = 52;
    cam.target[0] = (GX0 + GX1) / 2; cam.target[1] = 0; cam.target[2] = (GZ0 + GZ1) / 2;
    say("مسقط علوي على الجراج");
  });

  /* ---- 56: a caption that names the view you just moved to ---- */
  var cap = document.createElement("div");
  cap.id = "gcap";
  cap.style.cssText = "position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:42;padding:7px 14px;" +
    "border-radius:9px;background:rgba(8,16,28,.86);border:1px solid rgba(120,180,255,.3);color:#dff0ff;" +
    "font:600 12px inherit;opacity:0;transition:opacity .25s;pointer-events:none;direction:rtl;white-space:nowrap";
  function placeCap() { cap.style.bottom = window.innerWidth < 760 ? "208px" : "74px"; }
  placeCap();
  window.addEventListener("resize", placeCap);
  document.body.appendChild(cap);
  var capTimer = null;
  function caption(t) {
    cap.textContent = t;
    cap.style.opacity = 1;
    clearTimeout(capTimer);
    capTimer = setTimeout(function () { cap.style.opacity = 0; }, 2600);
  }
  var NAMES = { "1": "نظرة عامة", "2": "مسقط علوي", "3": "بوابة الدخول", "4": "بوابة الخروج",
                "5": "مستوى الممر", "6": "الدور العلوي", "7": "الرامب الحلزوني", "8": "مصعد العربيات" };
  /* the preset handler above stops the event, so it calls this instead of a
     second keydown listener that would never see it */
  window.garageCaption = function (k) {
    if (NAMES[k]) caption("منظر " + k + " · " + NAMES[k]);
  };

  /* ---- 64: why a square is two triangles ---- */
  var note = document.createElement("div");
  note.id = "gwhy";
  note.title = "اضغط للمزيد";
  note.style.cssText = "position:fixed;left:50%;bottom:0;transform:translateX(-50%);z-index:39;max-width:min(720px,94vw);" +
    "padding:6px 12px;border-radius:9px 9px 0 0;background:rgba(8,16,28,.72);border:1px solid rgba(120,180,255,.18);" +
    "border-bottom:0;color:#9fc4eb;font:600 10.5px/1.6 inherit;direction:rtl;text-align:center";
  note.innerHTML = "ليه المربع بيتقسم لمثلثين؟ كل مثلث بيترسم بـ3 رؤوس، وWebGL مابيرسمش مربع مباشرة: " +
    "بنقسم المربع قطر واحد فيطلع مسطّحين، وكل مسطّح مثلث برؤوسه. الأرضية كلها والحيطان مبنيين كده.";
  document.body.appendChild(note);
  /* on a phone it is a one-line chip; a tap opens it over the scene */
  note.addEventListener("click", function () { note.classList.toggle("open"); });

  /* ---- 91: a device that asks for less motion gets no intro sweep ---- */
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stopIntro();
      if (typeof INTRO !== "undefined") INTRO.on = false;
    }
  } catch (e) {}

  window.garageTouch = { orbit: function () { if (btnOrbit) btnOrbit.click(); },
    ortho: function () { if (btnOrtho) btnOrtho.click(); },
    caption: caption };
})();

/* ==========================================================================
   25) THE BAY GRID AS NUMBERS, A CAMERA WATCHDOG, AND A NOTE WHEN THE
       BROWSER REFUSES TO MAKE SOUND.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  function addBtn(label, id, aria) {
    if (!body) return null;
    var b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.id = id; b.textContent = label;
    b.setAttribute("aria-label", aria || label);
    body.appendChild(b);
    return b;
  }

  /* ---- 63: every bay as a number, grouped by row ---- */
  var grid = null;
  var btnGrid = addBtn("شبكة الأرقام", "gviewGrid", "اعرض كل مكان برقمه وحالته");
  if (btnGrid) btnGrid.addEventListener("click", function () {
    if (grid) { grid.remove(); grid = null; btnGrid.classList.remove("on"); return; }
    btnGrid.classList.add("on");
    grid = document.createElement("div");
    grid.id = "gbays";
    grid.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:57;" +
      "max-width:min(720px,94vw);max-height:74vh;overflow:auto;background:rgba(6,12,22,.97);" +
      "border:1px solid rgba(120,180,255,.4);border-radius:12px;padding:12px 14px;direction:rtl";
    document.body.appendChild(grid);
    paint();
  });
  function paint() {
    if (!grid) return;
    var rows = {};
    var all = bays;
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      var key = (b.row && b.row.id) || (b.row && b.row.y ? "علوي" : "أرضي");
      (rows[key] = rows[key] || []).push(b);
    }
    var free = 0, taken = 0;
    var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px">' +
      '<b style="color:#9fc4ee;font:600 12px Consolas,monospace">BAY GRID</b>' +
      '<button id="gbaysX" style="background:none;border:1px solid rgba(120,180,255,.4);color:#cfe8ff;' +
      'border-radius:7px;padding:4px 9px;cursor:pointer;font:600 11px inherit">إغلاق</button></div>';
    for (var k in rows) {
      html += '<div style="color:#9fc4ee;font:600 11px inherit;margin:7px 0 3px">' + k + '</div><div style="display:flex;flex-wrap:wrap;gap:4px">';
      for (var j = 0; j < rows[k].length; j++) {
        var bb = rows[k][j], on = !!bb.state;
        if (on) taken++; else free++;
        html += '<span style="font:600 10px Consolas,monospace;padding:3px 5px;border-radius:5px;' +
          (on ? "background:rgba(255,110,110,.22);color:#ffd0d0;border:1px solid rgba(255,140,140,.4)"
              : "background:rgba(90,220,160,.16);color:#c8ffe6;border:1px solid rgba(120,230,180,.35)") + '">' +
          (bb.label || bb.id || "?") + '</span>';
      }
      html += '</div>';
    }
    html += '<div style="margin-top:10px;color:#9fc4ee;font:600 11px inherit">فاضي ' + num(free) +
      ' · مشغول ' + num(taken) + ' · الإجمالي ' + num(free + taken) + '</div>';
    grid.innerHTML = html;
    var x = document.getElementById("gbaysX");
    if (x) x.addEventListener("click", function () { if (btnGrid) btnGrid.click(); });
  }
  setInterval(paint, 1500);

  /* ---- 50: a camera that goes to NaN after a rough pinch gets put back ---- */
  var bad = 0;
  setInterval(function () {
    var v = [cam.yaw, cam.pitch, cam.dist, cam.target[0], cam.target[1], cam.target[2]];
    var isBad = v.some(function (n) { return typeof n !== "number" || !isFinite(n); });
    if (isBad) {
      bad++;
      cam.yaw = -0.75; cam.pitch = 0.52; cam.dist = 56;
      cam.target[0] = -8; cam.target[1] = 2; cam.target[2] = 2;
      if (typeof INTRO !== "undefined") INTRO.on = false;
      say("الكاميرا اتلخبطت، رجّعتها");
    }
  }, 900);

  /* ---- 47: no sound device, no crash, just a line that says so ---- */
  var AC = window.AudioContext || window.webkitAudioContext;
  var blocked = false;
  if (!AC) blocked = true;
  else {
    try { var probe = new AC(); if (probe.state === "closed") blocked = true; probe.close && probe.close(); }
    catch (e) { blocked = true; }
  }
  if (blocked && strip) {
    var w = document.createElement("div");
    w.style.cssText = "font:600 10.5px/1.4 inherit;color:#ffd9a2;background:rgba(8,16,28,.9);" +
      "border:1px solid rgba(255,200,120,.3);border-radius:8px;padding:5px 7px;margin-bottom:5px";
    w.textContent = "المتصفح رافض الصوت، كل حاجة تانية شغالة عادي";
    strip.insertBefore(w, strip.firstChild);
  }

  window.garageGrid = { toggle: function () { if (btnGrid) btnGrid.click(); },
    bad: function () { return bad; } };
})();

/* ==========================================================================
   26) TRAFFIC MODES, TIME INSIDE, AND THE PICTURE SWITCHES
       Rush hour and a quiet night by steering the spawn timer, rain that slows
       the traffic, the average time a car spends inside, a fill bar for every
       row, a colour grade, a vignette, a screenshot mode that hides the
       furniture, and a frame-time graph.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || typeof stats !== "function") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  var bar = strip && strip.querySelector(".bar");
  if (!body) return;

  function addBtn(label, id, aria) {
    var b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.id = id; b.textContent = label;
    b.setAttribute("aria-label", aria || label);
    body.appendChild(b);
    return b;
  }

  /* ---- 112 and 113: the traffic mode ---- */
  var mode = "normal";
  var btnMode = addBtn("ساعة زحمة", "gtraffic", "بدّل بين الزحمة والهدوء والوضع العادي");
  var LABEL = { normal: "ساعة زحمة", rush: "ليلة هادية", quiet: "الوضع عادي" };
  btnMode.addEventListener("click", function () {
    mode = mode === "normal" ? "rush" : mode === "rush" ? "quiet" : "normal";
    btnMode.textContent = LABEL[mode];
    btnMode.classList.toggle("on", mode !== "normal");
    say(mode === "rush" ? "زحمة لمدة دقيقة" : mode === "quiet" ? "ليلة هادية" : "رجعنا للعادي");
    if (mode === "rush") setTimeout(function () { if (mode === "rush") { mode = "normal"; btnMode.textContent = LABEL.normal; btnMode.classList.remove("on"); say("الزحمة خلصت"); } }, 60000);
  });
  setInterval(function () {
    if (typeof spawnTimer === "undefined") return;
    if (mode === "rush") spawnTimer = Math.min(spawnTimer, 0.25);
    else if (mode === "quiet") spawnTimer = Math.max(spawnTimer, 1200);
  }, 120);

  /* ---- 114: rain that slows the traffic ---- */
  var wetOn = false, savedSpeed = 1;
  var btnWet = addBtn("المطر يهدّي", "gwet", "خلي العربيات تهدي وقت المطر");
  btnWet.addEventListener("click", function () {
    wetOn = !wetOn;
    btnWet.classList.toggle("on", wetOn);
    if (wetOn) { savedSpeed = simSpeed; if (typeof rainOn === "undefined" || !rainOn) say("شغّل المطر الأول"); }
    simSpeed = wetOn ? Math.min(savedSpeed, 0.6) : savedSpeed;
    say(wetOn ? "العربيات هديت" : "السرعة رجعت");
  });

  /* ---- 111: how long a car spends inside, on average ---- */
  var insideAt = {}, insideTotal = 0, insideCount = 0, known = {};
  setInterval(function () {
    var now = Date.now(), live = {};
    for (var i = 0; i < cars.length; i++) {
      var id = cars[i].id;
      live[id] = 1;
      if (!insideAt[id]) insideAt[id] = now;
      known[id] = 1;
    }
    for (var k in insideAt) {
      if (live[k]) continue;
      insideTotal += (now - insideAt[k]) / 1000;
      insideCount++;
      delete insideAt[k];
    }
  }, 1000);

  /* ---- 111: the average time a car spends inside, on one line ---- */
  var insideLine = document.createElement("div");
  insideLine.style.cssText = "width:100%;font:600 10.5px/1.5 inherit;color:#9fc4ee";
  body.appendChild(insideLine);
  setInterval(function () {
    insideLine.textContent = "مدة العربية جوه الجراج: " +
      (insideCount ? num(Math.round(insideTotal / insideCount)) + " ث · " + num(insideCount) + " عربية" : "لسه مفيش عربية خرجت");
  }, 1500);

  /* ---- 137: a fill bar for every row ---- */
  var rowBox = document.createElement("div");
  rowBox.style.cssText = "width:100%;display:flex;flex-direction:column;gap:2px;font:600 10px/1.5 inherit;color:#9fc4ee;" +
    "border-top:1px solid rgba(120,180,255,.2);margin-top:2px;padding-top:4px";
  body.appendChild(rowBox);
  setInterval(function () {
    if (!rowBox.offsetParent) return;
    var rows = {}, order = [];
    var all = bays;
    for (var i = 0; i < all.length; i++) {
      var b = all[i], key = (b.row && b.row.id) || "?";
      if (!rows[key]) { rows[key] = { n: 0, on: 0 }; order.push(key); }
      rows[key].n++;
      if (b.state) rows[key].on++;
    }
    var html = "";
    for (var j = 0; j < order.length; j++) {
      var r = rows[order[j]], pct = Math.round(100 * r.on / r.n);
      html += '<div style="display:flex;align-items:center;gap:6px"><span style="width:14px">' + order[j] + '</span>' +
        '<span style="flex:1;height:5px;background:rgba(120,180,255,.16);border-radius:3px;overflow:hidden;display:block">' +
        '<i style="display:block;height:100%;width:' + pct + '%;background:' + (pct > 85 ? "#ff8a7a" : "#5aa0ff") + '"></i></span>' +
        '<span style="width:34px;text-align:left">' + num(pct) + '٪</span></div>';
    }
    rowBox.innerHTML = html;
  }, 1200);

  /* ---- 166: a colour grade on the picture ---- */
  var GRADES = [["محايد", "none"], ["دافي", "saturate(1.15) sepia(.12) contrast(1.05)"],
                ["بارد", "saturate(1.1) hue-rotate(-12deg) brightness(1.03)"]];
  var gi = 0;
  var btnGrade = addBtn("درجة اللون: محايد", "ggrade", "بدّل درجة حرارة الصورة");
  btnGrade.addEventListener("click", function () {
    gi = (gi + 1) % GRADES.length;
    var cv = document.querySelector("canvas");
    if (cv) cv.style.filter = GRADES[gi][1];
    btnGrade.textContent = "درجة اللون: " + GRADES[gi][0];
    btnGrade.classList.toggle("on", gi !== 0);
  });

  /* ---- 167: a vignette that can be turned off ---- */
  var vig = document.createElement("div");
  vig.style.cssText = "position:fixed;inset:0;z-index:38;pointer-events:none;opacity:0;transition:opacity .2s;" +
    "background:radial-gradient(ellipse at center,rgba(0,0,0,0) 45%,rgba(0,0,0,.55) 100%)";
  document.body.appendChild(vig);
  var btnVig = addBtn("تظليل الحواف", "gvig", "شغّل أو اقفل تظليل الحواف");
  btnVig.addEventListener("click", function () {
    var on = vig.style.opacity === "1";
    vig.style.opacity = on ? "0" : "1";
    btnVig.classList.toggle("on", !on);
  });

  /* ---- 168: a screenshot mode that hides every overlay ---- */
  var shotCss = document.createElement("style");
  shotCss.textContent = "body.gshot #gnum,body.gshot #gsim,body.gshot #gpad,body.gshot #gcap," +
    "body.gshot #follow,body.gshot #hud,body.gshot .hud,body.gshot #gskip{display:none!important}";
  document.head.appendChild(shotCss);
  var btnShot = addBtn("وضع الصورة", "gshot", "خفي كل الواجهة عشان لقطة نضيفة");
  btnShot.addEventListener("click", function () {
    document.body.classList.toggle("gshot");
    btnShot.classList.toggle("on", document.body.classList.contains("gshot"));
    say(document.body.classList.contains("gshot") ? "الواجهة اتخفت · أي مفتاح يرجّعها" : "الواجهة رجعت");
  });
  window.addEventListener("keydown", function (e) {
    if (document.body.classList.contains("gshot") && e.key !== "Shift") {
      document.body.classList.remove("gshot");
      if (btnShot) btnShot.classList.remove("on");
    }
  });

  /* ---- 170: a frame-time graph ---- */
  if (bar) {
    var g = document.createElement("canvas");
    g.width = 116; g.height = 30;
    g.title = "زمن الإطار";
    g.style.cssText = "border-radius:5px;background:rgba(6,12,22,.6);border:1px solid rgba(120,180,255,.2)";
    bar.appendChild(g);
    var gx = g.getContext("2d"), hist = [], last = performance.now();
    (function frame(now) {
      hist.push(Math.min(120, now - last));
      last = now;
      if (hist.length > 58) hist.shift();
      gx.clearRect(0, 0, g.width, g.height);
      gx.strokeStyle = "#5aa0ff"; gx.lineWidth = 1;
      gx.beginPath();
      for (var i = 0; i < hist.length; i++) {
        var x = i * (g.width / 58), y = g.height - Math.min(g.height - 2, hist[i] / 2);
        if (i) gx.lineTo(x, y); else gx.moveTo(x, y);
      }
      gx.stroke();
      gx.strokeStyle = "rgba(255,255,255,.18)";
      gx.beginPath(); gx.moveTo(0, g.height - 8); gx.lineTo(g.width, g.height - 8); gx.stroke();
      requestAnimationFrame(frame);
    })(performance.now());
  }

  /* the average time inside joins the counter line */
  window.garageTraffic = {
    mode: function () { return mode; },
    insideAvg: function () { return insideCount ? Math.round(insideTotal / insideCount) : null; },
    grade: function () { btnGrade.click(); return GRADES[gi][0]; },
    shot: function () { btnShot.click(); }
  };
})();

/* ==========================================================================
   27) THE NUMBERS A GRAPHICS CLASS ASKS FOR
       Draw calls and triangles counted by wrapping the two draw functions,
       the shader source on screen, an antialiasing note when the context came
       back without it, and a resolution scale for a slow machine.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof gl === "undefined") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  var bar = strip && strip.querySelector(".bar");

  /* ---- 171 and 172: count what the renderer actually asked for ---- */
  var calls = 0, tris = 0, lastCalls = 0, lastTris = 0;
  var dA = gl.drawArrays.bind(gl), dE = gl.drawElements.bind(gl);
  gl.drawArrays = function (mode, first, count) { calls++; tris += count / 3; return dA(mode, first, count); };
  gl.drawElements = function (mode, count, type, offset) { calls++; tris += count / 3; return dE(mode, count, type, offset); };

  var chip = null;
  if (bar) {
    chip = document.createElement("span");
    chip.className = "fps";
    chip.style.color = "#b6a8ff";
    chip.textContent = "— نداء";
    bar.appendChild(chip);
  }
  setInterval(function () {
    lastCalls = calls; lastTris = Math.round(tris);
    calls = 0; tris = 0;
    if (chip) chip.textContent = window.innerWidth < 760
      ? "مثال: " + num(lastTris) + " مثلث"
      : num(lastCalls) + " نداء · " + num(lastTris) + " مثلث";
  }, 1000);

  /* ---- 173: the shader source, on screen ---- */
  if (body) {
    var btn = document.createElement("button");
    btn.className = "chip"; btn.type = "button"; btn.id = "gshader"; btn.textContent = "كود الشيدر";
    btn.setAttribute("aria-label", "اعرض كود الشيدر");
    body.appendChild(btn);
    btn.addEventListener("click", function () {
      var old = document.getElementById("gshbox");
      if (old) { old.remove(); return; }
      var src = "";
      try {
        src = "// VERTEX\n" + (typeof VS_OBJ !== "undefined" ? VS_OBJ : "?") +
              "\n\n// FRAGMENT\n" + (typeof FS_OBJ !== "undefined" ? FS_OBJ : "?");
      } catch (e) { src = "الشيدر مش متاح في الصفحة دي"; }
      var box = document.createElement("div");
      box.id = "gshbox";
      box.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:59;" +
        "max-width:min(760px,94vw);max-height:76vh;overflow:auto;background:rgba(4,9,16,.98);" +
        "border:1px solid rgba(120,180,255,.4);border-radius:12px;padding:12px 14px;direction:ltr;text-align:left";
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<b style="color:#9fc4ee;font:600 12px Consolas,monospace">SHADERS</b>' +
        '<button id="gshX" style="background:none;border:1px solid rgba(120,180,255,.4);color:#cfe8ff;' +
        'border-radius:7px;padding:4px 9px;cursor:pointer;font:600 11px inherit">إغلاق</button></div>' +
        '<pre style="margin:0;color:#dff0ff;font:10.5px/1.5 Consolas,monospace;white-space:pre-wrap">' +
        src.replace(/[<>&]/g, function (c) { return ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]; }) + '</pre>';
      document.body.appendChild(box);
      document.getElementById("gshX").addEventListener("click", function () { box.remove(); });
    });
  }

  /* ---- 156: say so when the context came back without antialiasing ---- */
  try {
    var at = gl.getContextAttributes();
    if (at && at.antialias === false && strip && /[?&]debug\b/.test(location.search)) {
      var w = document.createElement("div");
      w.style.cssText = "font:600 10.5px/1.4 inherit;color:#ffd9a2;background:rgba(8,16,28,.9);" +
        "border:1px solid rgba(255,200,120,.3);border-radius:8px;padding:5px 7px;margin-bottom:5px";
      w.textContent = "المتصفح شغّل الرسم من غير تنعيم حواف (antialias)، الحواف هتبان مسننة";
      strip.insertBefore(w, strip.firstChild);
    }
  } catch (e) {}

  /* ---- 169: a resolution scale for a slow machine ---- */
  var scales = [1, 0.75, 0.5];
  var si = 0;
  var btnR = null;
  if (body) {
    btnR = document.createElement("button");
    btnR.className = "chip"; btnR.type = "button"; btnR.id = "gres";
    btnR.textContent = "الدقة: كاملة";
    btnR.setAttribute("aria-label", "بدّل دقة الرسم");
    body.appendChild(btnR);
    btnR.addEventListener("click", function () {
      si = (si + 1) % scales.length;
      var cv = document.querySelector("canvas");
      if (!cv) return;
      var s = scales[si];
      cv.width = Math.round(window.innerWidth * s);
      cv.height = Math.round(window.innerHeight * s);
      cv.style.width = "100%";
      cv.style.height = "100%";
      btnR.textContent = "الدقة: " + (s === 1 ? "كاملة" : num(Math.round(s * 100)) + "٪");
      btnR.classList.toggle("on", s !== 1);
      say(s === 1 ? "الدقة كاملة" : "الدقة " + num(Math.round(s * 100)) + "٪");
    });
  }

  window.garageGL = { calls: function () { return lastCalls; }, tris: function () { return lastTris; },
    scale: function () { if (btnR) btnR.click(); return scales[si]; } };
})();

/* ==========================================================================
   28) THE BAY MAP, THE SESSION FIGURES AND THE LAST ACCESSIBILITY PASS
       A dot map of the bays that flies the camera where you click and warms up
       where cars park most, the bays sorted by how long they have been taken,
       a table of the cars inside, the average and busiest hour, the two decks
       on one bar, a demo-day preset, safe-area and pinch guards, a larger-font
       switch, colour-blind colours, a reduce-motion switch, a live caption for
       screen readers, a text alternative for the chart and a skip to the canvas.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || typeof stats !== "function") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  if (!body) return;

  /* ---- the small CSS the rest of this block needs ---- */
  var css = document.createElement("style");
  css.textContent =
    "#gsim{padding-bottom:env(safe-area-inset-bottom,0)}" +
    "#gsim .bar{padding-bottom:calc(6px + env(safe-area-inset-bottom,0))}" +
    "canvas{touch-action:none;-webkit-user-select:none;user-select:none}" +
    "#gnum,body{-webkit-user-select:none;user-select:none}" +
    "body.gbig #gnum .row,body.gbig #gsim .chip,body.gbig #gsim .gstat{font-size:13px!important}" +
    "body.gbig #gnum b{font-size:14px!important}" +
    "body.gcb .gl{color:#4aa3ff!important}body.gcb .go{color:#ff9f1c!important}" +
    "#gbmap{display:block;margin:2px auto 6px;border-radius:8px;background:rgba(6,12,22,.6);" +
      "border:1px solid rgba(120,180,255,.25);cursor:crosshair}" +
    "#gbmapNote{font:600 9.5px/1.4 inherit;color:#7d93ad;text-align:center;margin-bottom:4px}";
  document.head.appendChild(css);

  function addBtn(label, id, aria) {
    var b = document.createElement("button");
    b.className = "chip"; b.type = "button"; b.id = id; b.textContent = label;
    b.setAttribute("aria-label", aria || label);
    body.appendChild(b);
    return b;
  }

  /* ---- 176, 177, 189, 192: session figures ---- */
  var occSamples = 0, occSum = 0, hourBuckets = {}, hourPeak = { h: 0, v: 0 };
  var figLine = document.createElement("div");
  figLine.style.cssText = "width:100%;font:600 10.5px/1.5 inherit;color:#9fc4ee";
  body.appendChild(figLine);
  var deckBar = document.createElement("div");
  deckBar.style.cssText = "width:100%;font:600 10px/1.5 inherit;color:#9fc4ee";
  body.appendChild(deckBar);
  setInterval(function () {
    var s = stats();
    occSamples++; occSum += s.occ;
    var mins = Math.floor((typeof simClock !== "undefined" ? simClock : 0) / 60);
    var h = Math.floor(mins / 60) % 24;
    hourBuckets[h] = (hourBuckets[h] || 0) + s.occ;
    if (hourBuckets[h] > hourPeak.v) hourPeak = { h: h, v: hourBuckets[h] };
    figLine.textContent = "متوسط الإشغال " + num(Math.round(occSum / Math.max(1, occSamples))) + "/" + num(s.total) +
      " · أزحم ساعة " + num(("0" + hourPeak.h).slice(-2)) + ":00 · مستنية بره " + num(s.waiting);

    var a = s.total ? s.occ / s.total : 0, b2 = s.total2 ? s.occ2 / s.total2 : 0;
    deckBar.innerHTML = '<div style="display:flex;align-items:center;gap:6px">' +
      '<span style="width:46px">أرضي</span>' +
      '<span style="flex:1;height:6px;background:rgba(120,180,255,.16);border-radius:3px;display:block;overflow:hidden">' +
      '<i class="gl" style="display:block;height:100%;width:' + Math.round(a * 100) + '%;background:#5aa0ff"></i></span>' +
      '<span style="width:40px;text-align:left">' + num(s.occ) + "/" + num(s.total) + '</span></div>' +
      '<div style="display:flex;align-items:center;gap:6px">' +
      '<span style="width:46px">علوي</span>' +
      '<span style="flex:1;height:6px;background:rgba(120,180,255,.16);border-radius:3px;display:block;overflow:hidden">' +
      '<i class="go" style="display:block;height:100%;width:' + Math.round(b2 * 100) + '%;background:#ff9f1c"></i></span>' +
      '<span style="width:40px;text-align:left">' + num(s.occ2) + "/" + num(s.total2) + '</span></div>';
  }, 1500);

  /* ---- 193, 194, 195: a dot map that flies and shows where cars park ---- */
  var parkedCount = {}, parkedSince = {};
  var mapBox = document.createElement("div");
  mapBox.style.cssText = "width:100%";
  mapBox.innerHTML = '<canvas id="gbmap" width="260" height="130"></canvas>' +
    '<div id="gbmapNote">اضغط على نقطة تروح للعربية · الغامق أكتر مكان بيتشغل</div>';
  body.appendChild(mapBox);
  var mapCv = mapBox.querySelector("#gbmap"), mapCtx = mapCv.getContext("2d");
  var MAP = null;
  function drawMap() {
    var all = bays;
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (var i = 0; i < all.length; i++) {
      var b = all[i];
      if (b.x < minX) minX = b.x; if (b.x > maxX) maxX = b.x;
      if (b.zc < minZ) minZ = b.zc; if (b.zc > maxZ) maxZ = b.zc;
    }
    var pad = 10, w = mapCv.width - pad * 2, h = mapCv.height - pad * 2;
    var sx = w / Math.max(1, maxX - minX), sz = h / Math.max(1, maxZ - minZ);
    MAP = { minX: minX, minZ: minZ, sx: sx, sz: sz, pad: pad, all: all };
    var maxCount = 1;
    for (var k in parkedCount) maxCount = Math.max(maxCount, parkedCount[k]);
    mapCtx.clearRect(0, 0, mapCv.width, mapCv.height);
    for (var j = 0; j < all.length; j++) {
      var bb = all[j];
      var x = pad + (bb.x - minX) * sx, y = pad + (bb.zc - minZ) * sz;
      var heat = (parkedCount[bb.id] || 0) / maxCount;
      mapCtx.beginPath();
      mapCtx.arc(x, y, 2.4, 0, Math.PI * 2);
      mapCtx.fillStyle = bb.state
        ? "rgba(255,120,110," + (0.55 + 0.45 * heat) + ")"
        : "rgba(120,200,255," + (0.18 + 0.35 * heat) + ")";
      mapCtx.fill();
    }
  }
  setInterval(drawMap, 1400);
  mapCv.addEventListener("click", function (e) {
    if (!MAP) return;
    var r = mapCv.getBoundingClientRect();
    var mx = (e.clientX - r.left) * (mapCv.width / r.width);
    var my = (e.clientY - r.top) * (mapCv.height / r.height);
    var best = null, bd = 1e9;
    for (var i = 0; i < MAP.all.length; i++) {
      var b = MAP.all[i];
      var x = MAP.pad + (b.x - MAP.minX) * MAP.sx, y = MAP.pad + (b.zc - MAP.minZ) * MAP.sz;
      var d = (x - mx) * (x - mx) + (y - my) * (y - my);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best || bd > 400) return;
    if (window.garageCam && window.garageCam.fly) {
      window.garageCam.fly({ yaw: cam.yaw, pitch: 0.45, dist: 16,
        tx: best.x, ty: (best.row && best.row.y) || 0, tz: best.zc }, 750);
    }
    say("مكان " + best.id);
  });

  /* ---- 179 and 180: the bays by time taken, and the cars inside ---- */
  var btnList = addBtn("الركنة الأطول", "gblist", "رتب الأماكن بالمدة اللي واقفة فيها");
  btnList.addEventListener("click", function () {
    var old = document.getElementById("gblistBox");
    if (old) { old.remove(); return; }
    var now = Date.now(), rows = [];
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state !== "parked" || !c.bay) continue;
      var since = parkedSince[c.id] ? Math.round((now - parkedSince[c.id]) / 1000) : 0;
      rows.push({ bay: c.bay.id, car: c.id, secs: since });
    }
    rows.sort(function (a, b) { return b.secs - a.secs; });
    var html = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<b style="color:#9fc4ee;font:600 12px Consolas,monospace">CARS INSIDE</b>' +
      '<button id="gblistX" style="background:none;border:1px solid rgba(120,180,255,.4);color:#cfe8ff;' +
      'border-radius:7px;padding:4px 9px;cursor:pointer;font:600 11px inherit">إغلاق</button></div>' +
      '<table style="width:100%;border-collapse:collapse;font:600 10.5px inherit;color:#dff0ff">' +
      '<tr style="color:#9fc4ee"><td style="padding:3px 5px">العربية</td><td>المكان</td><td>قاعدة</td></tr>';
    for (var j = 0; j < rows.length; j++) {
      html += '<tr><td style="padding:3px 5px;border-top:1px solid rgba(120,180,255,.15)">#' + num(rows[j].car) +
        '</td><td style="border-top:1px solid rgba(120,180,255,.15)">' + rows[j].bay +
        '</td><td style="border-top:1px solid rgba(120,180,255,.15)">' + num(rows[j].secs) + ' ث</td></tr>';
    }
    if (!rows.length) html += '<tr><td colspan="3" style="padding:8px;color:#7d93ad">مفيش عربيات راكنة دلوقتي</td></tr>';
    html += '</table>';
    var box = document.createElement("div");
    box.id = "gblistBox";
    box.style.cssText = "position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:57;max-width:min(560px,94vw);" +
      "max-height:74vh;overflow:auto;background:rgba(6,12,22,.97);border:1px solid rgba(120,180,255,.4);" +
      "border-radius:12px;padding:12px 14px;direction:rtl";
    box.innerHTML = html;
    document.body.appendChild(box);
    document.getElementById("gblistX").addEventListener("click", function () { box.remove(); });
  });

  /* ---- 197: a demo-day preset ---- */
  var btnDemo = addBtn("يوم العرض", "gdemo", "جراج مليان وكاميرا حلوة للعرض");
  btnDemo.addEventListener("click", function () {
    if (typeof prefill === "function") prefill(999);
    if (typeof rainOn !== "undefined") rainOn = true;
    if (typeof INTRO !== "undefined") INTRO.on = false;
    if (window.garageCam && window.garageCam.fly) {
      window.garageCam.fly({ yaw: -0.62, pitch: 0.62, dist: 48, tx: 1, ty: 0, tz: 0 }, 900);
    }
    say("يوم العرض جاهز");
  });

  /* ---- 219: a reduce-motion switch ---- */
  var stillOn = false;
  var btnStill = addBtn("وقّف الحركة", "gstill", "اقفل الحركة التلقائية واللف");
  btnStill.addEventListener("click", function () {
    stillOn = !stillOn;
    btnStill.classList.toggle("on", stillOn);
    if (stillOn) {
      if (typeof INTRO !== "undefined") INTRO.on = false;
      cam.auto = false;
      var orb = document.getElementById("gviewOrbit");
      if (orb && orb.classList.contains("on")) orb.click();
      say("الحركة وقفت");
    } else say("الحركة رجعت");
  });

  /* ---- 223: colour-blind safe colours ---- */
  var btnCb = addBtn("ألوان آمنة", "gcb", "بدّل ألوان فاضي ومشغول لألوان واضحة لكل النظر");
  btnCb.addEventListener("click", function () {
    document.body.classList.toggle("gcb");
    btnCb.classList.toggle("on", document.body.classList.contains("gcb"));
  });

  /* ---- 224: a larger font for the HUD ---- */
  var btnBig = addBtn("خط أكبر", "gbig", "كبّر خط الواجهة");
  btnBig.addEventListener("click", function () {
    document.body.classList.toggle("gbig");
    btnBig.classList.toggle("on", document.body.classList.contains("gbig"));
  });

  /* ---- 220 and 222: a caption screen readers hear, and the chart in words ---- */
  var cap = document.getElementById("gcap");
  if (cap) { cap.setAttribute("aria-live", "polite"); cap.setAttribute("role", "status"); }
  var chart = document.getElementById("gSpark");
  if (chart) {
    chart.setAttribute("role", "img");
    setInterval(function () {
      var s = stats();
      chart.setAttribute("aria-label",
        "مخطط الإشغال لآخر ثلاث دقايق: " + num(s.occ) + " مكان مشغول من " + num(s.total) + " في الطابق الأرضي، و" +
        num(s.occ2) + " من " + num(s.total2) + " في العلوي.");
    }, 4000);
  }

  /* ---- 225: a skip link that jumps to the scene ---- */
  var skip2 = document.createElement("a");
  skip2.href = "#glcanvas";
  skip2.textContent = "تخطَّ للمشهد";
  skip2.style.cssText = "position:fixed;top:-60px;left:12px;z-index:70;background:#0b1626;color:#dff0ff;" +
    "padding:10px 14px;border-radius:0 0 10px 10px;font:600 12px inherit;text-decoration:none;" +
    "border:1px solid rgba(120,180,255,.5)";
  skip2.addEventListener("focus", function () { skip2.style.top = "0"; });
  skip2.addEventListener("blur", function () { skip2.style.top = "-60px"; });
  document.body.insertBefore(skip2, document.body.firstChild);
  var cvEl = document.querySelector("canvas");
  if (cvEl) { if (!cvEl.id) cvEl.id = "glcanvas"; cvEl.setAttribute("tabindex", "0"); }

  /* ---- 210: an audit of tap targets under 40 pixels ---- */
  var btnAudit = addBtn("قياس الزراير", "gaudit", "افحص كل زرار وأصغر من 40 بكسل");
  btnAudit.addEventListener("click", function () {
    var small = [], nodes = document.querySelectorAll("button, a[href], input[type=range]");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], r = n.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.height < 40 || r.width < 40) small.push((n.id || n.textContent.trim().slice(0, 12) || n.tagName) +
        " (" + Math.round(r.width) + "×" + Math.round(r.height) + ")");
    }
    say(small.length ? num(small.length) + " زرار أصغر من 40 · " + small.slice(0, 2).join("، ") : "كل الزراير 40 بكسل أو أكتر");
    window.__gSmall = small;
  });

  /* ---- 213: show the strip once on a first visit, then stay quiet ---- */
  try {
    if (!window.localStorage.getItem("garage.seenStrip")) {
      strip.classList.add("open");
      say("تحت فيه شريط تحكم، دوس 🎚");
      window.localStorage.setItem("garage.seenStrip", "1");
    }
  } catch (e) {}

  /* ---- 208: a pinch on the canvas must not zoom the page ---- */
  document.addEventListener("gesturestart", function (e) { e.preventDefault(); }, { passive: false });
  window.addEventListener("touchmove", function (e) {
    if (e.touches.length > 1 && e.target === cvEl) e.preventDefault();
  }, { passive: false });

  /* ---- the parking history that feeds the heat map ---- */
  setInterval(function () {
    var now = Date.now(), live = {};
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state !== "parked" || !c.bay) continue;
      live[c.id] = 1;
      if (!parkedSince[c.id]) { parkedSince[c.id] = now; parkedCount[c.bay.id] = (parkedCount[c.bay.id] || 0) + 1; }
    }
    for (var k in parkedSince) if (!live[k]) delete parkedSince[k];
  }, 2000);

  window.garageMore = { demo: function () { btnDemo.click(); }, still: function () { btnStill.click(); },
    audit: function () { btnAudit.click(); return window.__gSmall; } };
})();

/* ==========================================================================
   29) A DEVICE CAP, A HIDDEN-TAB PAUSE, A CAR CAP, A VERSION STAMP AND A
       LIVE CAMERA READOUT.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  var bar = strip && strip.querySelector(".bar");

  /* ---- 247: a version stamp ----
     It used to sit in the dock bar, where a visitor could read it on the
     canvas. It now only goes on the page when it is asked for with ?debug,
     because a version string is for me, not for him. */
  var VERSION = "v.71";
  if (bar && /[?&]debug\b/.test(location.search)) {
    var v = document.createElement("span");
    v.id = "gver";
    v.className = "fps";
    v.style.color = "#7d93ad";
    v.textContent = VERSION;
    v.title = "نسخة ملف الإضافات، لو الرقم قديم يبقى المتصفح لسه على نسخة قديمة";
    bar.appendChild(v);
  }

  /* ---- 226: a device pixel ratio cap on a phone ---- */
  try {
    if (window.innerWidth < 760 && window.devicePixelRatio > 1.5) {
      var cv = document.querySelector("canvas");
      if (cv) {
        var s = Math.min(1, 1.5 / window.devicePixelRatio);
        cv.width = Math.round(window.innerWidth * s);
        cv.height = Math.round(window.innerHeight * s);
        cv.style.width = "100%"; cv.style.height = "100%";
      }
    }
  } catch (e) {}

  /* ---- 228: nothing to compute while the tab is hidden ---- */
  var wasRunning = false;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      wasRunning = !paused;
      if (wasRunning) paused = true;
    } else if (wasRunning) {
      paused = false;
      wasRunning = false;
    }
  });

  /* ---- 230: a cap on cars so the frame rate holds ---- */
  var CAR_CAP = 80;   /* above the 60 bays plus a queue, so it only guards a runaway count */
  setInterval(function () {
    if (typeof cars === "undefined" || cars.length <= CAR_CAP) return;
    /* drop the oldest car that is still waiting, never a parked one */
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "queue" || c.state === "arrive") {
        cars.splice(i, 1);
        break;
      }
    }
  }, 2500);

  /* ---- 252: the camera numbers, live, for a debug view ---- */
  if (body) {
    var btn = document.createElement("button");
    btn.className = "chip"; btn.type = "button"; btn.id = "gcamdbg"; btn.textContent = "أرقام الكاميرا";
    btn.setAttribute("aria-label", "اعرض أرقام الكاميرا");
    body.appendChild(btn);
    var line = document.createElement("div");
    line.style.cssText = "width:100%;font:600 10px/1.5 Consolas,monospace;color:#9fc4ee;direction:ltr;text-align:left;display:none";
    body.appendChild(line);
    var on = false;
    btn.addEventListener("click", function () {
      on = !on;
      line.style.display = on ? "block" : "none";
      btn.classList.toggle("on", on);
    });
    setInterval(function () {
      if (!on) return;
      line.textContent = "yaw " + cam.yaw.toFixed(2) + "  pitch " + cam.pitch.toFixed(2) +
        "  dist " + cam.dist.toFixed(1) + "  target " + cam.target.map(function (n) { return n.toFixed(1); }).join(", ") +
        (cam.ortho ? "  ortho" : "");
    }, 400);
  }

  window.garagePerf = { version: VERSION, cap: CAR_CAP };
})();

/* ==========================================================================
   30) A SELF-CHECK AND A SEED CONTROL
       A button that runs the small checks that are worth running before a
       defence: the bay id parser, a camera fly that must land where it was
       told, the numbers panel against the HUD, and that every script file
       declares strict mode. Plus a seed box, so a run can be reproduced.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || typeof stats !== "function") return;
  var AR = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  function num(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function say(t) { if (typeof toast === "function") toast(t); }
  function digits(t) {
    return String(t || "").replace(/[0-9]/g, function (d) { return String("0123456789".indexOf(d)); });
  }

  var strip = document.getElementById("gsim");
  var body = strip && strip.querySelector(".body");
  if (!body) return;

  /* the bay id parser, in one place, so it can be tested */
  function parseBay(text) {
    var m = /^\s*([A-Za-z])\s*-?\s*(\d{1,2})\s*$/.exec(String(text || ""));
    if (!m) return null;
    var id = m[1].toUpperCase() + Number(m[2]);
    for (var i = 0; i < bays.length; i++) if (bays[i].id === id) return bays[i];
    return null;
  }

  var results = [];
  function check(name, ok, detail) {
    results.push({ name: name, ok: !!ok, detail: detail || "" });
  }

  function runChecks() {
    results = [];

    /* 241: the bay id parser */
    check("bay parser: B7", parseBay("B7") && parseBay("B7").id === "B7");
    check("bay parser: spaces and case", parseBay("  b7 ") && parseBay("  b7 ").id === "B7");
    check("bay parser: rejects Z9", parseBay("Z9") === null);
    check("bay parser: rejects empty", parseBay("") === null);

    /* 243: the panel against the HUD */
    var s = stats();
    var hudFree = document.getElementById("sFree");
    var hudOcc = document.getElementById("sOcc");
    if (hudFree && hudOcc) {
      var f = Number(digits(hudFree.textContent).replace(/\D/g, ""));
      var o = Number(digits(hudOcc.textContent).replace(/\D/g, ""));
      check("panel free equals HUD free", f === s.free, f + " / " + s.free);
      check("panel occupied equals HUD occupied", o === s.occ, o + " / " + s.occ);
    } else {
      check("HUD counters found", false, "sFree / sOcc missing");
    }

    /* 245: every script file declares strict mode */
    var files = ["script.js", "framing.js", "mobile.js", "drive.js", "minimap.js", "replay.js", "views.js"];
    var pending = files.length;
    files.forEach(function (f) {
      fetch(f + "?check=" + Date.now()).then(function (r) { return r.text(); }).then(function (t) {
        var head = t.split("\n").slice(0, 6).join("\n");
        check("strict mode: " + f, /['"]use strict['"]/.test(head));
      }).catch(function () { check("strict mode: " + f, false, "could not read"); })
        .then(function () { pending--; if (pending === 0) paint(); });
    });

    paint();
  }

  function flyCheck() {
    if (typeof INTRO !== "undefined") INTRO.on = false;
    cam.auto = false;
    var before = { tx: cam.target[0], ty: cam.target[1], tz: cam.target[2] };
    if (!window.garageCam || !window.garageCam.fly) return;
    window.garageCam.fly({ yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, tx: 4, ty: 1, tz: -3 }, 220);
    setTimeout(function () {
      var ok = Math.abs(cam.target[0] - 4) < 0.6 && Math.abs(cam.target[2] + 3) < 0.6;
      check("camera fly lands on its target", ok,
        cam.target.map(function (n) { return n.toFixed(1); }).join(", "));
      paint();
    }, 500);
  }

  var box = document.createElement("div");
  box.id = "gchecks";
  box.style.cssText = "width:100%;font:600 10.5px/1.5 inherit;color:#9fc4ee;display:none";
  body.appendChild(box);

  var btn = document.createElement("button");
  btn.className = "chip"; btn.type = "button"; btn.id = "gcheck";
  btn.textContent = "افحص نفسك";
  btn.setAttribute("aria-label", "شغّل الفحوصات السريعة");
  body.appendChild(btn);
  btn.addEventListener("click", function () {
    box.style.display = "block";
    box.textContent = "بجرّب…";
    runChecks();
    flyCheck();
  });

  function paint() {
    if (!results.length) return;
    var pass = results.filter(function (r) { return r.ok; }).length;
    var html = '<div style="color:' + (pass === results.length ? "#7fe0a8" : "#ffb4a2") + '">' +
      num(pass) + " من " + num(results.length) + " نجحوا</div>";
    results.forEach(function (r) {
      html += '<div style="color:' + (r.ok ? "#8fd6a8" : "#ff9f8a") + '">' +
        (r.ok ? "✓ " : "✗ ") + r.name + (r.detail ? " · " + r.detail : "") + '</div>';
    });
    box.innerHTML = html;
  }

  /* ---- 253: a seed, so a run can be reproduced ---- */
  var seedRow = document.createElement("div");
  seedRow.style.cssText = "width:100%;display:flex;gap:5px;align-items:center;font:600 10.5px inherit;color:#9fc4ee";
  seedRow.innerHTML = '<span>البذرة</span><input id="gseed" type="number" value="4242" ' +
    'style="width:76px;padding:4px 6px;border-radius:6px;border:1px solid rgba(120,180,255,.35);' +
    'background:rgba(6,12,22,.9);color:#dff0ff;font:600 10.5px Consolas,monospace">' +
    '<button class="chip" id="gseedGo" type="button" style="padding:4px 8px">طبّق</button>';
  body.appendChild(seedRow);
  seedRow.querySelector("#gseedGo").addEventListener("click", function () {
    var v = Number(seedRow.querySelector("#gseed").value) || 4242;
    try { seed = v; } catch (e) { say("البذرة مش متاحة"); return; }
    say("البذرة بقت " + num(v) + " · نفس التسلسل هيتكرر");
  });

  window.garageTests = { run: function () { btn.click(); return results; }, parseBay: parseBay };
})();

/* ==========================================================================
   31) RAIN OFF ON A WEAK DEVICE
       Watch the frame rate for the first few seconds; if the machine cannot
       hold a usable rate, drop the rain rather than the whole scene.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof rainOn === "undefined") return;
  var samples = [], done = false, started = performance.now();
  (function watch(now) {
    if (done) return;
    /* ignore the first second and a half: texture upload and the first paint
       make any device look slow, and the rain should not be blamed for it */
    if (now - started < 1500 || document.hidden) { requestAnimationFrame(watch); return; }
    samples.push(now);
    if (samples.length > 12) {
      var span = samples[samples.length - 1] - samples[0];
      var fps = (samples.length - 1) * 1000 / Math.max(1, span);
      if (fps < 24) {
        rainOn = false;
        if (typeof toast === "function") toast("الجهاز بطيء، قفلت المطر");
        window.garageWeak = { fps: Math.round(fps), rain: false };
        done = true;
        return;
      }
      if (samples.length > 90) { window.garageWeak = { fps: Math.round(fps), rain: true }; done = true; return; }
    }
    requestAnimationFrame(watch);
  })(performance.now());
})();

/* ==========================================================================
   32) A DEFENCE MODE
       One chip that hides everything this layer added, so the page shows the
       graded work and nothing else. The chip stays on screen; everything else
       goes, including the numbers panel and the control sheet.
   ========================================================================== */
(function () {
  "use strict";

  var css = document.createElement("style");
  css.textContent =
    "body.gdefence #gnum,body.gdefence #gsim,body.gdefence #gpad,body.gdefence #gcap," +
    "body.gdefence #gskip,body.gdefence #gbays,body.gdefence #gblistBox,body.gdefence #gmat," +
    "body.gdefence #gshbox{display:none!important}" +
    "#gdefence{position:fixed;left:12px;bottom:12px;z-index:62;padding:8px 13px;border-radius:9px;cursor:pointer;" +
    "background:rgba(8,16,28,.9);border:1px solid rgba(120,180,255,.45);color:#cfe8ff;font:600 11.5px inherit;" +
    "direction:rtl}";
  document.head.appendChild(css);

  var chip = document.createElement("button");
  chip.id = "gdefence";
  chip.type = "button";
  chip.textContent = "وضع المناقشة";
  chip.setAttribute("aria-label", "اخفي الإضافات واعرض الشغل الأساسي");
  document.body.appendChild(chip);

  chip.addEventListener("click", function () {
    var on = document.body.classList.toggle("gdefence");
    chip.textContent = on ? "رجوع للإضافات" : "وضع المناقشة";
    chip.style.left = on ? "12px" : "12px";
  });

  window.garageDefence = { toggle: function () { chip.click(); return document.body.classList.contains("gdefence"); } };
})();

/* ==========================================================================
   33) A HORN WHEN TWO CARS MEET ON THE RAMP
       Two cars inside the ramp area and close to each other get a short
       two-tone horn, at most once every three seconds.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof RAMP === "undefined") return;
  var last = 0;
  setInterval(function () {
    var now = Date.now();
    if (now - last < 3000) return;
    var onRamp = cars.filter(function (c) {
      return c.state !== "gone" && Math.abs(c.x - RAMP.cx) < RAMP.r + 4 && Math.abs(c.z - RAMP.cz) < RAMP.r + 4;
    });
    for (var i = 0; i < onRamp.length; i++) {
      for (var j = i + 1; j < onRamp.length; j++) {
        var a = onRamp[i], b = onRamp[j];
        var d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < 5) {
          last = now;
          if (window.garageBeep) { window.garageBeep(392, 0.12, 0.32); setTimeout(function () { window.garageBeep(523, 0.14, 0.3); }, 150); }
          if (typeof toast === "function") toast("عربيتين على الرامب · كلاكس");
          return;
        }
      }
    }
  }, 500);
  window.garageHorn = { last: function () { return last; } };
})();

/* ==========================================================================
   34) A CONTRAST CHECK ON THE COUNTERS
       Reads the colours the HUD actually uses and reports the contrast ratio
       of each counter against its card, so the projector question has a number
       instead of an opinion.
   ========================================================================== */
(function () {
  "use strict";

  function rgb(str) {
    var m = String(str || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function lum(c) {
    var a = c.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function ratio(fg, bg) {
    var a = lum(fg), b = lum(bg);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  function run() {
    var out = [];
    ["sFree", "sOcc"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var card = el.closest ? (el.closest(".card") || el.parentElement) : el.parentElement;
      var fg = rgb(getComputedStyle(el).color);
      var bg = rgb(getComputedStyle(card || document.body).backgroundColor);
      if (!fg || !bg) return;
      var r = ratio(fg, bg);
      out.push({ id: id, ratio: +r.toFixed(1), pass: r >= 4.5 });
    });
    return out;
  }

  var btn = document.createElement("button");
  btn.className = "chip"; btn.type = "button"; btn.id = "gcontrast";
  btn.textContent = "فحص التباين";
  btn.setAttribute("aria-label", "افحص تباين أرقام العدادات");
  var body = document.querySelector("#gsim .body");
  if (!body) return;
  body.appendChild(btn);
  btn.addEventListener("click", function () {
    var res = run();
    var msg = res.map(function (x) { return x.id + " " + x.ratio + (x.pass ? " ✓" : " ✗"); }).join(" · ");
    if (typeof toast === "function") toast(msg || "مفيش عدادات");
    window.__gContrast = res;
  });
  window.garageContrast = { run: run };
})();
