/* ==========================================================================
   City Garage - record and replay
   Records what the camera does for up to twenty seconds, plus every key that
   was pressed, then plays the whole thing back. Loaded after minimap.js.
   It only reads and writes the camera object the page already uses, so if
   this file is missing the garage works exactly as before.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof cam === "undefined" || !cam.target) return;

  var MAX_MS = 20000;      // the longest clip
  var STEP_MS = 50;        // twenty samples a second

  var clip = null;         // the finished recording
  var playing = false;
  var recTimer = 0;

  function say(msg) {
    if (typeof toast === "function") toast(msg);
  }

  function snap() {
    return {
      yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist,
      tx: cam.target[0], ty: cam.target[1], tz: cam.target[2]
    };
  }

  /* --------------------------- the two buttons --------------------------- */
  var strip = document.getElementById("mtouch");
  var btnRec = document.createElement("button");
  btnRec.className = "mtbtn";
  btnRec.type = "button";
  btnRec.textContent = "تسجيل";

  var btnPlay = document.createElement("button");
  btnPlay.className = "mtbtn";
  btnPlay.type = "button";
  btnPlay.textContent = "تشغيل";

  if (strip) {
    strip.insertBefore(btnPlay, strip.firstChild);
    strip.insertBefore(btnRec, strip.firstChild);
  }

  /* the same two actions from the keyboard, so a desktop visitor gets them too */
  var hudList = document.querySelector("#hud ul");
  if (hudList) {
    var li = document.createElement("li");
    li.className = "key";
    li.innerHTML = '<kbd>K</kbd><span>record a clip</span><kbd>L</kbd><span>replay it</span>';
    hudList.appendChild(li);
  }

  /* ------------------------------ recording ------------------------------ */
  function onKeyDown(e) {
    if (clip && clip.recording && clip.keys.length < 400) clip.keys.push({ t: performance.now() - clip.t0, code: e.code, down: true });
  }
  function onKeyUp(e) {
    if (clip && clip.recording && clip.keys.length < 400) clip.keys.push({ t: performance.now() - clip.t0, code: e.code, down: false });
  }

  function startRec() {
    if (playing || (clip && clip.recording)) return;
    clip = { t0: performance.now(), frames: [], keys: [], recording: true };
    btnRec.textContent = "إيقاف";
    btnRec.classList.add("down");
    say("Recording · move the camera, press keys");
    recTimer = setInterval(function () {
      if (!clip || !clip.recording) return;
      var t = performance.now() - clip.t0;
      clip.frames.push({ t: t, s: snap() });
      if (t > MAX_MS) stopRec();
    }, STEP_MS);
    addEventListener("keydown", onKeyDown, true);
    addEventListener("keyup", onKeyUp, true);
  }

  function stopRec() {
    if (!clip || !clip.recording) return;
    clip.recording = false;
    clearInterval(recTimer);
    removeEventListener("keydown", onKeyDown, true);
    removeEventListener("keyup", onKeyUp, true);
    btnRec.textContent = "تسجيل";
    btnRec.classList.remove("down");
    var secs = clip.frames.length * STEP_MS / 1000;
    say("Clip saved · " + secs.toFixed(1) + " s");
  }

  /* ------------------------------- replay -------------------------------- */
  function startPlay() {
    if (playing || !clip || clip.recording || clip.frames.length < 2) {
      if (!playing) say("Record a clip first");
      return;
    }
    if (typeof INTRO !== "undefined") INTRO.on = false;
    cam.mode = "orbit";
    cam.auto = false;
    cam.car = null;

    var frames = clip.frames;
    var keys = clip.keys;
    var t0 = performance.now();
    var ki = 0;
    var end = frames[frames.length - 1].t + 400;

    playing = true;
    btnPlay.textContent = "إيقاف";
    btnPlay.classList.add("down");
    say("Replaying the clip");

    requestAnimationFrame(function step(now) {
      if (!playing) return;
      var t = now - t0;

      var i = 0;
      while (i < frames.length - 2 && t > frames[i + 1].t) i++;
      var a = frames[i];
      var b = frames[Math.min(i + 1, frames.length - 1)];
      var u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1;

      cam.yaw = a.s.yaw + (b.s.yaw - a.s.yaw) * u;
      cam.pitch = a.s.pitch + (b.s.pitch - a.s.pitch) * u;
      cam.dist = a.s.dist + (b.s.dist - a.s.dist) * u;
      cam.target[0] = a.s.tx + (b.s.tx - a.s.tx) * u;
      cam.target[1] = a.s.ty + (b.s.ty - a.s.ty) * u;
      cam.target[2] = a.s.tz + (b.s.tz - a.s.tz) * u;
      cam.idle = 0;

      while (ki < keys.length && keys[ki].t <= t) {
        var k = keys[ki];
        ki++;
        dispatchEvent(new KeyboardEvent(k.down ? "keydown" : "keyup", { code: k.code, bubbles: true }));
      }

      if (t < end) requestAnimationFrame(step);
      else stopPlay();
    });
  }

  function stopPlay() {
    playing = false;
    btnPlay.textContent = "تشغيل";
    btnPlay.classList.remove("down");
    say("Clip finished");
  }

  /* ------------------------------- wiring -------------------------------- */
  btnRec.addEventListener("click", function () {
    if (clip && clip.recording) stopRec();
    else startRec();
  });

  btnPlay.addEventListener("click", function () {
    if (playing) stopPlay();
    else startPlay();
  });

  addEventListener("keydown", function (e) {
    if (e.code === "KeyK") {
      e.preventDefault();
      if (clip && clip.recording) stopRec();
      else startRec();
    } else if (e.code === "KeyL") {
      e.preventDefault();
      if (playing) stopPlay();
      else startPlay();
    }
  });

  /* the saved-views file drives the same recorder: it asks whether a clip is
     playing before it moves the camera, and starts one before it exports */
  window.garageReplay = {
    hasClip: function () { return !!(clip && !clip.recording && clip.frames.length > 1); },
    isPlaying: function () { return playing; },
    start: function () { startPlay(); },
    stop: function () { if (playing) stopPlay(); }
  };

  /* a clip made on a phone can be replayed after a rotation, so nothing here
     depends on the window size */
})();
