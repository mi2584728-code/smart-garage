/* ==========================================================================
   extras-engine.js
   The additions that need the 3D scene itself, so they live next to the
   engine instead of in the HUD. Loaded after script.js, it reads the
   engine's own globals (cars, bays, RAMP, LIFT, drawMesh, box, drawSoft ...)
   and wraps four of its functions:

     stepCar   -> a car may hesitate before it crosses the barrier
     drawCar   -> the car pitches as it rolls over the speed bump
     updateSim -> the new per-frame state (tickets, tyre tracks, charger)
     drawWorld -> one extra pass that draws the new objects

   Nothing here changes the camera or the existing car behaviour.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof bays === "undefined" ||
      typeof drawWorld !== "function" || typeof M === "undefined") return;

  var EXTRA = { tickets: [], tracks: [], hesit: 0, ticketsTotal: 0, charge: 0, flick: 0, lampT: 0, lampOn: 1 };

  function bayById(id) {
    for (var i = 0; i < bays.length; i++) if (bays[i].id === id) return bays[i];
    return null;
  }
  function hash(n) { var x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }

  /* ---------------------------------------------------------------------
     106) A car that hesitates at the gate
     The car edges up to the barrier, stops for a moment as if it is not
     sure the gate is open, then goes. Implemented by slowing its own step.
     --------------------------------------------------------------------- */
  var stepCarBase = stepCar;
  stepCar = function (c, dt) {
    var L = c.leg;
    if (L && L.gate && !c.passed && !c.rev) {
      var from = Math.max(0, L.stopS - 2.4);
      if (!c.hesDone && c.s >= from && c.s <= L.stopS + 0.4 && c.v < 3.6 && srnd() < 0.10) {
        c.hesDone = 1;
        c.hesT = 0.6 + srnd() * 1.0;
        EXTRA.hesit++;
      }
      if (c.hesT > 0) {
        c.hesT -= dt;
        stepCarBase(c, dt * 0.12);          // a slow crawl, then it commits
        return;
      }
    }
    stepCarBase(c, dt);
  };

  /* ---------------------------------------------------------------------
     128) A speed bump: the car pitches as it rolls over it
     --------------------------------------------------------------------- */
  var BUMP = { x: -14.2, z: ENTRY_Z, half: 1.2 };
  function bumpPitch(c) {
    if (Math.abs(c.y || 0) > 1) return 0;
    if (Math.abs(c.z - BUMP.z) > 2.8) return 0;
    var u = (c.x - BUMP.x) / BUMP.half;
    if (u < -1 || u > 1) return 0;
    return 0.11 * Math.sin((u + 1) * Math.PI) * (c.v > 0.4 ? 1 : 0.4);
  }
  var drawCarBase = drawCar;
  drawCar = function (c) {
    var add = bumpPitch(c);
    if (!add) { drawCarBase(c); return; }
    var old = c.pitch;
    c.pitch = old + add;
    drawCarBase(c);
    c.pitch = old;
  };

  /* ---------------------------------------------------------------------
     115) Wet tyres leaving a short dark track on the floor
     Two marks are dropped behind the rear wheels while it rains; each one
     fades out over seven seconds.
     --------------------------------------------------------------------- */
  var trackT = 0;
  function stepTracks(dt) {
    for (var i = EXTRA.tracks.length - 1; i >= 0; i--) {
      EXTRA.tracks[i].t += dt;
      if (EXTRA.tracks[i].t > 7) EXTRA.tracks.splice(i, 1);
    }
    trackT += dt;
    if (trackT < 0.1 || !rainOn) return;
    trackT = 0;
    for (var k = 0; k < cars.length; k++) {
      var c = cars[k];
      if (c.state === "parked" || c.state === "gone" || c.v < 1.2) continue;
      var fx = Math.sin(c.heading), fz = Math.cos(c.heading), rx = fz, rz = -fx;
      var back = (c.type ? c.type.len : 4.4) * 0.42;
      for (var s = -1; s <= 1; s += 2) {
        EXTRA.tracks.push({ x: c.x - fx * back + rx * s * 0.62, y: (c.y || 0) + 0.021,
          z: c.z - fz * back + rz * s * 0.62, h: c.heading, t: 0 });
      }
    }
    while (EXTRA.tracks.length > 240) EXTRA.tracks.shift();
  }

  /* ---------------------------------------------------------------------
     122) A ticket printed at the entry, drawn as a small sprite
     --------------------------------------------------------------------- */
  function stepTickets(dt) {
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.tk) continue;
      if (c.state === "enter" && c.x > GATE_X - 0.5 && c.x < GATE_X + 5 && Math.abs(c.z - ENTRY_Z) < 6) {
        c.tk = 1;
        EXTRA.tickets.push({ x: c.x + 0.4, y: 1.05, z: c.z + 1.6, t: 0, r: (hash(c.id) - 0.5) * 0.8 });
        EXTRA.ticketsTotal++;
      }
    }
    for (var j = EXTRA.tickets.length - 1; j >= 0; j--) {
      var k = EXTRA.tickets[j];
      k.t += dt; k.y += dt * 0.45;
      if (k.t > 2.2) EXTRA.tickets.splice(j, 1);
    }
    while (EXTRA.tickets.length > 14) EXTRA.tickets.shift();
  }

  /* ---------------------------------------------------------------------
     130/131) One bay stays reserved: a cone on the floor and its own colour
     The bay is taken out of the pool the sim hands out, so a car never
     parks there.
     --------------------------------------------------------------------- */
  function freeBay(b) {
    if (!b) return;
    if (b.car) {
      for (var i = cars.length - 1; i >= 0; i--) if (cars[i] === b.car) cars.splice(i, 1);
    }
    b.state = 0; b.car = null;
  }
  var RESERVED = bayById("B5");
  freeBay(RESERVED);
  var pickBayBase = pickBay;
  pickBay = function (level) {
    var b = pickBayBase(level), guard = 0;
    while (b && RESERVED && b.id === RESERVED.id && guard++ < 6) b = pickBayBase(level);
    return b;
  };

  /* ---------------------------------------------------------------------
     133) An electric car charging in one bay, with a cable
     --------------------------------------------------------------------- */
  var EVBAY = bayById("A2");
  function stepCharger(dt) {
    if (!EVBAY) return;
    var c = EVBAY.state === 2 ? EVBAY.car : null;
    if (c) { c.charge = Math.min(100, (c.charge || 0) + dt * 1.6); EXTRA.charge = c.charge; }
  }

  /* ---------------------------------------------------------------------
     126) One lamp that flickers now and then
     --------------------------------------------------------------------- */
  function stepLamp(dt) {
    EXTRA.lampT -= dt;
    if (EXTRA.lampT <= 0) {
      if (EXTRA.lampOn > 0.5) { EXTRA.lampOn = 0.22 + hash(EXTRA.flick++) * 0.2; EXTRA.lampT = 0.06 + hash(EXTRA.flick) * 0.18; }
      else { EXTRA.lampOn = 1; EXTRA.lampT = 2.2 + hash(EXTRA.flick) * 4.5; }
    }
    EXTRA.flick = EXTRA.lampOn;
  }

  /* ---------------------------------------------------------------------
     139) A big car that needs two bays (and the two bays stay taken)
     --------------------------------------------------------------------- */
  var VAN_BAYS = [bayById("D9"), bayById("D10")].filter(Boolean);
  if (VAN_BAYS.length === 2) {
    VAN_BAYS.forEach(function (b) { freeBay(b); b.state = 2; b.car = { state: "parked", van: 1 }; });
  }

  /* ---------------------------------------------------------------------
     140) A motorcycle row in the corner spaces
     --------------------------------------------------------------------- */
  var BIKES = [];
  for (var bi = 0; bi < 5; bi++) BIKES.push({ x: 15.6 + bi * 1.35, z: 13.4, a: 0.12 * (hash(bi) - 0.5) });

  /* ---------------------------------------------------------------------
     123) A clock on the wall that follows the simulation clock
     The sim starts at eight in the morning, so the hands do too.
     --------------------------------------------------------------------- */
  function clockAngles() {
    var mins = 8 * 60 + (typeof simClock === "number" ? simClock / 60 : 0);
    return { h: ((mins / 60) % 12) / 12 * Math.PI * 2, m: (mins % 60) / 60 * Math.PI * 2, mins: mins };
  }

  /* ---------------------------------------------------------------------
     120) The ramp height readout: how high the car on the spiral is
     --------------------------------------------------------------------- */
  function rampCar() {
    var best = null;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "gone" || !(c.y > 0.25) || c.y > DECK_Y - 0.3) continue;
      if (!best || c.y > best.y) best = c;
    }
    return best;
  }
  var rampEl = document.createElement("div");
  rampEl.id = "gramp";
  rampEl.style.cssText = "position:fixed;left:12px;bottom:74px;z-index:40;font:12px/1.4 system-ui,sans-serif;" +
    "background:rgba(6,10,18,.82);color:#cfe6ff;border:1px solid #24405e;border-radius:8px;padding:6px 8px;display:none";
  document.body.appendChild(rampEl);
  var rampTxt = document.createElement("span");
  rampEl.appendChild(rampTxt);
  var rampBar = document.createElement("i");
  rampBar.style.cssText = "display:block;height:4px;background:#58ff9a;border-radius:2px;margin-top:4px;width:0";
  rampEl.appendChild(rampBar);
  setInterval(function () {
    var c = rampCar();
    if (!c) { rampEl.style.display = "none"; return; }
    var h = Math.max(0, c.y), pct = Math.min(100, Math.round(h / DECK_Y * 100));
    rampEl.style.display = "block";
    rampTxt.textContent = "المنحدر · " + h.toFixed(1) + " م";
    rampBar.style.width = pct + "%";
  }, 250);

  /* ---------------------------------------------------------------------
     THE UPDATE HOOK
     --------------------------------------------------------------------- */
  var errs = 0;
  function trip(e, where) {
    errs++;
    if (window.console && console.warn) console.warn("extras " + where, e);
    if (errs > 4) { drawWorld = drawWorldBase; updateSim = updateSimBase; }
  }
  var updateSimBase = updateSim;
  updateSim = function (dt) {
    updateSimBase(dt);
    try { stepTracks(dt); stepTickets(dt); stepCharger(dt); stepLamp(dt); } catch (e) { trip(e, "update"); }
  };

  /* ---------------------------------------------------------------------
     THE DRAW PASS
     --------------------------------------------------------------------- */
  function drawExtras(t) {
    var i, m;
    /* 115: the wet tyre tracks */
    for (i = 0; i < EXTRA.tracks.length; i++) {
      var k = EXTRA.tracks[i], a = Math.max(0, 1 - k.t / 7) * 0.5;
      m = M.mul(M.translate(k.x, k.y, k.z), M.mul(M.rotY(k.h), M.scale(0.24, 0.012, 0.62)));
      drawMesh(cubeMesh, m, { color: [0.03, 0.03, 0.04], alpha: a, spec: 0.4, noShadow: true });
    }
    /* 122: the tickets */
    for (i = 0; i < EXTRA.tickets.length; i++) {
      var tk = EXTRA.tickets[i], fade = Math.max(0, 1 - tk.t / 2.2);
      m = M.mul(M.translate(tk.x, tk.y, tk.z), M.mul(M.rotY(tk.r + tk.t * 0.8), M.scale(0.30, 0.02, 0.17)));
      drawMesh(cubeMesh, m, { color: [0.96, 0.96, 0.9], emissive: 0.9, alpha: fade, noShadow: true });
      drawHalo([tk.x, tk.y, tk.z], 0.5, [0.7, 0.95, 1], 0.35 * fade);
    }
    /* 128: the speed bump itself */
    m = M.mul(M.translate(BUMP.x, 0.06, BUMP.z), M.scale(2.4, 0.12, 6.4));
    drawMesh(cubeMesh, m, { color: [0.85, 0.72, 0.12], spec: 0.5, tex: hazardTex, uvScale: [1, 3] });
    /* 130/131: the reserved bay, its colour and the cone */
    if (RESERVED) {
      m = M.mul(M.translate(RESERVED.x, 0.03, RESERVED.zc), M.scale(BAYW - 0.3, 0.02, Math.abs(RESERVED.row.z1 - RESERVED.row.z0) - 0.4));
      drawMesh(cubeMesh, m, { color: [0.95, 0.62, 0.10], emissive: 0.35, alpha: 0.30, noShadow: true });
      var cx = RESERVED.x, cz = RESERVED.zc + (RESERVED.row.hz > 0 ? -1.6 : 1.6);
      drawMesh(cylY, M.mul(M.translate(cx, 0.30, cz), M.scale(0.42, 0.60, 0.42)), { color: [0.95, 0.42, 0.08], spec: 0.5 });
      drawMesh(cylY, M.mul(M.translate(cx, 0.34, cz), M.scale(0.30, 0.16, 0.30)), { color: [0.95, 0.95, 0.95], emissive: 0.25 });
      drawMesh(cubeMesh, M.mul(M.translate(cx, 0.02, cz), M.scale(0.9, 0.02, 0.9)), { color: [0.95, 0.42, 0.08], noShadow: true });
    }
    /* 133: the charger post and its cable */
    if (EVBAY) {
      var px = EVBAY.x + (BAYW / 2) - 0.15, pz = EVBAY.zc + (EVBAY.row.hz > 0 ? -1.1 : 1.1);
      drawMesh(cubeMesh, M.mul(M.translate(px, 0.75, pz), M.scale(0.26, 1.5, 0.34)), { color: [0.10, 0.13, 0.17], spec: 0.6 });
      var on = EVBAY.state === 2 ? 0.55 + 0.45 * Math.sin(clock * 4) : 0.12;
      drawMesh(cubeMesh, M.mul(M.translate(px - 0.15, 1.35, pz), M.scale(0.06, 0.10, 0.12)), { color: [0.2, 1, 0.5], emissive: 1.6 * on, noShadow: true });
      drawHalo([px - 0.2, 1.35, pz], 0.5, [0.25, 1, 0.55], 0.35 * on);
      var ev = EVBAY.state === 2 ? EVBAY.car : null;
      if (ev && ev.x !== undefined) {
        /* the cable: three short boxes from the post down to the car's nose */
        drawMesh(cubeMesh, M.mul(M.translate((px + ev.x) / 2, 0.55, (pz + ev.z) / 2), M.scale(0.10, 0.10, Math.abs(px - ev.x) + 0.2)), { color: [0.08, 0.08, 0.09], noShadow: true });
      }
    }
    /* 139: the big car over two bays */
    if (VAN_BAYS.length === 2) {
      var vx = (VAN_BAYS[0].x + VAN_BAYS[1].x) / 2, vz = VAN_BAYS[0].zc, vy = VAN_BAYS[0].row.y || 0;
      var vbase = M.mul(M.translate(vx, vy, vz), M.rotY(0));
      drawMesh(cubeMesh, M.mul(vbase, M.mul(M.translate(0, 1.15, 0), M.scale(2.5, 1.9, 6.0))), { color: [0.90, 0.90, 0.88], spec: 0.7, shininess: 70 });
      drawMesh(cubeMesh, M.mul(vbase, M.mul(M.translate(0, 2.28, 0.6), M.scale(2.3, 0.5, 4.2))), { color: [0.06, 0.10, 0.14], spec: 1.2 });
      drawMesh(cubeMesh, M.mul(vbase, M.mul(M.translate(0, 0.42, 0), M.scale(2.55, 0.5, 6.05))), { color: [0.12, 0.12, 0.14] });
      for (var w = 0; w < 4; w++) {
        var wx = w % 2 ? 1.05 : -1.05, wz = w < 2 ? 2.0 : -2.0;
        drawMesh(cylX, M.mul(M.mul(vbase, M.translate(wx, 0.48, wz)), M.scale(0.34, 0.96, 0.96)), { color: [1, 1, 1], tex: tireTex, uvScale: [1, 3] });
      }
    }
    /* 140: the motorcycle row in the corner */
    for (i = 0; i < BIKES.length; i++) {
      var bk = BIKES[i], bm = M.mul(M.translate(bk.x, 0, bk.z), M.rotY(bk.a));
      drawMesh(cubeMesh, M.mul(bm, M.mul(M.translate(0, 0.02, 0), M.scale(0.75, 0.02, 2.0))), { color: [0.30, 0.34, 0.40], noShadow: true });
      drawMesh(cylX, M.mul(M.mul(bm, M.translate(0, 0.34, 0.72)), M.scale(0.10, 0.66, 0.66)), { color: [0.06, 0.06, 0.07], tex: tireTex });
      drawMesh(cylX, M.mul(M.mul(bm, M.translate(0, 0.34, -0.72)), M.scale(0.10, 0.66, 0.66)), { color: [0.06, 0.06, 0.07], tex: tireTex });
      drawMesh(cubeMesh, M.mul(bm, M.mul(M.translate(0, 0.62, 0), M.scale(0.34, 0.34, 1.0))), { color: [0.55, 0.10, 0.12], spec: 0.9 });
      drawMesh(cubeMesh, M.mul(bm, M.mul(M.translate(0, 0.86, -0.35), M.scale(0.5, 0.06, 0.10))), { color: [0.9, 0.9, 0.9] });
    }
    /* 123: the clock on the wall */
    var a = clockAngles(), cwx = 4.5, cwy = 3.5, cwz = GZ0 + 0.12;
    drawMesh(cylY, M.mul(M.translate(cwx, cwy, cwz), M.mul(M.rotX(Math.PI / 2), M.scale(1.05, 0.10, 1.05))),
      { color: [0.92, 0.92, 0.88], emissive: 0.22, spec: 0.3 });
    var hand = function (len, wid, ang, col, off) {
      var hm = M.mul(M.translate(cwx, cwy, cwz + 0.09 + off), M.mul(M.rotZ(-ang), M.translate(0, len / 2, 0)));
      drawMesh(cubeMesh, M.mul(hm, M.scale(wid, len, 0.03)), { color: col, emissive: 0.5, noShadow: true });
    };
    hand(0.62, 0.07, a.h, [0.10, 0.10, 0.12], 0);
    hand(0.92, 0.05, a.m, [0.10, 0.10, 0.12], 0.02);
    /* 126: the lamp that flickers (the fourth mast) */
    var lp = (typeof lampPos !== "undefined" && lampPos[3]) ? lampPos[3] : [2.8, MAST_H, 0];
    var fl = EXTRA.lampOn;
    drawHalo([lp[0], lp[1] - 0.15, lp[2]], 3.4, [1, 0.86, 0.62], 0.55 * fl);
    drawSoft(M.mul(M.translate(lp[0], 0.06, lp[2]), M.scale(15, 1, 15)), blobTex, [1, 0.85, 0.6], 0.42 * fl);
  }

  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try { drawExtras(t); } catch (e) { trip(e, "draw"); }
  };

  /* ---------------------------------------------------------------------
     A small hook so the page can be checked without a screenshot
     --------------------------------------------------------------------- */
  window.garageExtras = {
    version: 1,
    hesitations: function () { return EXTRA.hesit; },
    tracks: function () { return EXTRA.tracks.length; },
    tickets: function () { return EXTRA.tickets.length; },
    ticketsTotal: function () { return EXTRA.ticketsTotal; },
    charge: function () { return +EXTRA.charge.toFixed(1); },
    reserved: function () { return RESERVED ? RESERVED.id : null; },
    reservedPicked: function () {
      var hits = 0;
      for (var i = 0; i < 40; i++) { var b = pickBay(); if (b && RESERVED && b.id === RESERVED.id) hits++; }
      return hits;
    },
    lamp: function () { return +EXTRA.lampOn.toFixed(2); },
    clock: function () { return clockAngles(); },
    bumpPitch: function () { return +bumpPitch({ x: BUMP.x - BUMP.half * 0.5, z: BUMP.z, y: 0, v: 3 }).toFixed(3); },
    /* the browser here paints a frame every second or so, which makes a drive-in
       take minutes of wall time. This steps the simulation on its own so the
       new behaviour can be checked quickly. */
    advance: function (secs) {
      var n = Math.round((secs || 30) * 20);
      for (var i = 0; i < n; i++) updateSim(0.05);
      return n;
    },
    van: function () { return VAN_BAYS.map(function (b) { return b.id + ":" + b.state; }).join(" "); },
    bikes: function () { return BIKES.length; },
    rampHeight: function () { var c = rampCar(); return c ? +c.y.toFixed(2) : null; },
    rampVisible: function () { return rampEl.style.display !== "none"; }
  };
})();
