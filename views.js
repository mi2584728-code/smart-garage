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
  var NUM = ["١", "٢", "٣", "٤"];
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
        b.setAttribute("aria-label", "view " + (i + 1));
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
    if (btnExp) { btnExp.textContent = "٠"; btnExp.classList.add("rec"); }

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
    say("يسجل ٦ ثوانٍ من المشهد");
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
    li.innerHTML = '<kbd>S</kbd><span>save a view</span><kbd>A</kbd><span>next view</span><kbd>E</kbd><span>export a clip</span>';
    hudList.appendChild(li);
  }
})();
