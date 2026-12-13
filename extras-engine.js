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
    if (!c.leg && c.state !== "parked" && c.state !== "queue") return;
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

/* ==========================================================================
   BATCH 2 - a second pass over the same engine, loaded after batch 1.
   Everything here wraps a function again, so batch 1 keeps working.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof drawWorld !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});

  function bayById(id) {
    for (var i = 0; i < bays.length; i++) if (bays[i].id === id) return bays[i];
    return null;
  }
  function freeBay(b) {
    if (!b) return;
    if (b.car) for (var i = cars.length - 1; i >= 0; i--) if (cars[i] === b.car) cars.splice(i, 1);
    b.state = 0; b.car = null;
  }
  function chip(label, aria) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = label;
    if (aria) b.setAttribute("aria-label", aria);
    var body = document.querySelector("#gsim .body");
    if (body) body.appendChild(b);
    return b;
  }

  /* ---- 116: one car parks badly, as a joke ---------------------------- */
  var badParked = false, badInfo = null;
  var placeParkedBase = placeParked;
  placeParked = function (c, bay) {
    placeParkedBase(c, bay);
    if (!badParked && bay && bay.row && !bay.row.y) {
      badParked = true;
      c.x += 0.7; c.heading += 0.28; c.badPark = 1;
      badInfo = { id: c.id, bay: bay.id, x: +c.x.toFixed(2), h: +c.heading.toFixed(2) };
      if (typeof toast === "function") toast("العربية دي واقفة بالعرض");
    }
  };

  /* ---- 132: a disabled bay next to the lift, marked on the floor ------ */
  var DISABLED = bayById("A1");
  if (DISABLED) freeBay(DISABLED);
  var pickBayBase = pickBay;
  pickBay = function (level) {
    var b = pickBayBase(level), guard = 0;
    while (b && DISABLED && b.id === DISABLED.id && guard++ < 6) b = pickBayBase(level);
    return b;
  };

  /* ---- 136: the queue length, floating above the gate ------------------ */
  var qEl = document.createElement("div");
  qEl.id = "gqlen";
  qEl.style.cssText = "position:absolute;left:0;top:0;transform:translate(-50%,-50%);z-index:35;" +
    "font:600 13px/1 system-ui,sans-serif;color:#e9f6ff;background:rgba(6,12,20,.82);" +
    "border:1px solid #2a4a6a;border-radius:999px;padding:5px 9px;pointer-events:none;display:none";
  document.body.appendChild(qEl);
  function project(x, y, z) {
    var m = viewProj;
    var cx = m[0]*x + m[4]*y + m[8]*z + m[12];
    var cy = m[1]*x + m[5]*y + m[9]*z + m[13];
    var cw = m[3]*x + m[7]*y + m[11]*z + m[15];
    if (cw <= 0.0001) return null;
    return [(cx / cw * 0.5 + 0.5) * canvas.clientWidth, (1 - (cy / cw * 0.5 + 0.5)) * canvas.clientHeight];
  }
  function placeQueueLabel() {
    var p = project(GATE_X + 1.0, 3.6, ENTRY_Z + 2.6);
    var n = 0;
    for (var i = 0; i < cars.length; i++) if (cars[i].state === "queue" || cars[i].state === "arrive") n++;
    if (!p || !n) { qEl.style.display = "none"; return; }
    qEl.style.display = "block";
    qEl.textContent = String(n).replace(/[0-9]/g, function (d) { return "0123456789"[+d]; }) + " في الطابور";
    qEl.style.left = p[0] + "px";
    qEl.style.top = p[1] + "px";
  }

  /* ---- 138: the car type mix, chosen from the page --------------------- */
  var MIX = "mix";
  var newCarBase = newCar;
  newCar = function () {
    var c = newCarBase();
    if (MIX !== "mix" && CAR_TYPES[MIX]) c.type = CAR_TYPES[MIX];
    return c;
  };
  var sel = document.createElement("select");
  sel.id = "gmix";
  sel.style.cssText = "margin:4px 6px 4px 0;font:12px system-ui,sans-serif;background:#0b1420;color:#cfe6ff;" +
    "border:1px solid #24405e;border-radius:6px;padding:3px 4px";
  [["mix", "خليط"], ["sedan", "سيدان"], ["hatch", "هاتشباك"], ["suv", "دفع رباعي"]].forEach(function (o) {
    var op = document.createElement("option");
    op.value = o[0]; op.textContent = o[1];
    sel.appendChild(op);
  });
  (function () {
    var body = document.querySelector("#gsim .body");
    if (body) body.appendChild(sel);
  })();
  sel.addEventListener("change", function () {
    MIX = sel.value;
    if (typeof toast === "function") toast("نوع العربيات: " + sel.options[sel.selectedIndex].text);
  });

  /* ---- 117: a tow truck that clears a bay ------------------------------ */
  var TOW = { on: false, t: 0, car: null, x0: 0, z0: 0, laneZ: 0, seg: 0 };
  function towPick() {
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "parked" && c.bay && !c.bay.row.y && !c.towed) return c;
    }
    return null;
  }
  function towStart() {
    if (TOW.on) return false;
    var c = towPick();
    if (!c) return false;
    c.towed = 1; c.dwell = 1e9;
    TOW.on = true; TOW.t = 0; TOW.car = c; TOW.seg = 0;
    TOW.x0 = c.x; TOW.z0 = c.z; TOW.laneZ = c.bay.row.laneZ;
    if (c.bay) { c.bay.state = 0; c.bay.car = null; }
    if (typeof toast === "function") toast("ونش بيسحب عربية من الحوش");
    return true;
  }
  function towStep(dt) {
    if (!TOW.on || !TOW.car) return;
    var c = TOW.car;
    TOW.t += dt;
    var x = TOW.x0, z = TOW.z0;
    if (TOW.seg === 0) {
      var k = Math.min(1, TOW.t / 3.2);
      z = TOW.z0 + (TOW.laneZ - TOW.z0) * k;
      c.heading = TOW.laneZ > TOW.z0 ? 0 : Math.PI;
      if (k >= 1) { TOW.seg = 1; TOW.t = 0; }
    } else {
      var k2 = Math.min(1, TOW.t / 10);
      x = TOW.x0 + (-42 - TOW.x0) * k2;
      c.heading = -Math.PI / 2;
      if (k2 >= 1) {
        for (var j = cars.length - 1; j >= 0; j--) if (cars[j] === c) cars.splice(j, 1);
        TOW.on = false; TOW.car = null;
      }
    }
    c.x = x; c.z = z; c.y = 0; c.v = 0;
    TOW.x = x; TOW.z = z;
  }
  var towBtn = chip("ونش", "اسحب عربية من الحوش بونش");
  towBtn.id = "gtow";
  towBtn.addEventListener("click", function () { if (!towStart()) toast("مفيش عربية واقفة"); });

  /* ---- 134: a car wash as an extra building ---------------------------- */
  var WASH = { x: 27.5, z: -6.0, w: 5.2, d: 8.4, h: 3.4, brush: 0, t: 0, in: false };
  function washStep(dt) {
    WASH.brush += dt * 2.6;
    WASH.t += dt;
    if (!WASH.in && WASH.t > 26) { WASH.in = true; WASH.t = 0; }
    else if (WASH.in && WASH.t > 12) { WASH.in = false; WASH.t = 0; }
  }

  /* ---- 124/125: dusk, and the lamps coming on one at a time ------------ */
  var DUSK = { t: 0, on: false, lamps: 6 };
  function duskStep(dt) {
    var target = DUSK.on ? 1 : 0;
    DUSK.t += (target - DUSK.t) * Math.min(1, dt * 0.7);
    if (DUSK.t < 0.02) DUSK.t = 0;
    DUSK.lamps = Math.max(0, Math.min(6, Math.round(DUSK.t * 6.4)));
  }
  var setLightsBase = setLights;
  setLights = function () {
    setLightsBase();
    var k = 1 - 0.5 * DUSK.t, u = progObj.u;
    gl.uniform3fv(u.uKeyColor, new Float32Array([0.40 * k, 0.46 * k, 0.72 * k]));
    gl.uniform3fv(u.uFog, new Float32Array([0.07 * (1 - 0.35 * DUSK.t), 0.08 * (1 - 0.35 * DUSK.t), 0.17]));
    if (typeof WARM !== "undefined") {
      var w = 1 + 1.1 * DUSK.t;
      gl.uniform3fv(u.uLampColor, new Float32Array([WARM[0] * w, WARM[1] * w, WARM[2] * w]));
    }
  };
  var duskBtn = chip("وقت الغروب", "بدّل بين النهار والغروب وإضاءة اللمبات");
  duskBtn.id = "gdusk";
  duskBtn.addEventListener("click", function () {
    DUSK.on = !DUSK.on;
    duskBtn.classList.toggle("on", DUSK.on);
    toast(DUSK.on ? "الغروب: اللمبات بتولّع واحدة واحدة" : "النهار رجع");
  });

  /* ---- the draw pass for batch 2 -------------------------------------- */
  function drawBatch2(t) {
    var i, m;
    /* 132: the disabled bay, blue patch and a white symbol */
    if (DISABLED) {
      var dz = DISABLED.zc;
      m = M.mul(M.translate(DISABLED.x, 0.03, dz), M.scale(BAYW - 0.4, 0.02, Math.abs(DISABLED.row.z1 - DISABLED.row.z0) - 0.5));
      drawMesh(cubeMesh, m, { color: [0.10, 0.30, 0.85], emissive: 0.28, alpha: 0.55, noShadow: true });
      drawMesh(cubeMesh, M.mul(M.translate(DISABLED.x, 0.05, dz), M.scale(0.34, 0.02, 0.9)), { color: [0.95, 0.97, 1], emissive: 0.3, noShadow: true });
      drawMesh(sphereMesh, M.mul(M.translate(DISABLED.x + 0.42, 0.10, dz + 0.55), M.scale(0.42, 0.12, 0.42)), { color: [0.95, 0.97, 1], emissive: 0.3, noShadow: true });
    }
    /* 117: the tow truck */
    if (TOW.on && TOW.car) {
      var c = TOW.car, dir = TOW.seg === 0 ? (TOW.laneZ > TOW.z0 ? -1 : 1) : 1;
      var tx = TOW.seg === 0 ? c.x : c.x - 4.6, tz = TOW.seg === 0 ? c.z + dir * 4.4 : c.z;
      var tb = M.mul(M.translate(tx, 0, tz), M.rotY(c.heading));
      drawMesh(cubeMesh, M.mul(tb, M.mul(M.translate(0, 0.95, 0), M.scale(2.2, 1.5, 4.6))), { color: [0.92, 0.55, 0.10], spec: 0.8 });
      drawMesh(cubeMesh, M.mul(tb, M.mul(M.translate(0, 1.95, -0.9), M.scale(2.0, 1.1, 1.8))), { color: [0.06, 0.09, 0.13], spec: 1.2 });
      drawMesh(cubeMesh, M.mul(tb, M.mul(M.translate(0, 1.75, 1.5), M.scale(0.18, 0.5, 2.6))), { color: [0.85, 0.85, 0.9], spec: 0.6 });
      drawHalo([tx, 2.2, tz], 1.2, [1, 0.55, 0.1], 0.5);
      for (var w = 0; w < 4; w++) {
        var wx = w % 2 ? 0.95 : -0.95, wz = w < 2 ? 1.5 : -1.5;
        drawMesh(cylX, M.mul(M.mul(tb, M.translate(wx, 0.45, wz)), M.scale(0.30, 0.9, 0.9)), { color: [1, 1, 1], tex: tireTex, uvScale: [1, 3] });
      }
    }
    /* 134: the car wash building, its brush and the car inside */
    var W = WASH, hw = W.w / 2, hd = W.d / 2;
    drawMesh(cubeMesh, M.mul(M.translate(W.x, 0.02, W.z), M.scale(W.w + 1.2, 0.06, W.d + 1.2)), { color: [0.30, 0.32, 0.36], tex: concreteTex, uvScale: [2, 3] });
    for (var s = -1; s <= 1; s += 2) {
      drawMesh(cubeMesh, M.mul(M.translate(W.x + s * hw, W.h / 2, W.z), M.scale(0.25, W.h, W.d)), { color: [0.42, 0.48, 0.55], spec: 0.5 });
    }
    drawMesh(cubeMesh, M.mul(M.translate(W.x, W.h, W.z), M.scale(W.w + 0.6, 0.22, W.d + 0.4)), { color: [0.16, 0.20, 0.26], spec: 0.4 });
    drawMesh(cubeMesh, M.mul(M.translate(W.x, W.h + 0.35, W.z + hd - 0.2), M.scale(W.w, 0.5, 0.14)), { color: [0.10, 0.75, 0.95], emissive: 1.1, noShadow: true });
    drawHalo([W.x, W.h + 0.4, W.z + hd], 2.4, [0.15, 0.8, 1], 0.5);
    /* the brush: a tall cylinder turning in the middle of the bay */
    drawMesh(cylY, M.mul(M.mul(M.translate(W.x, 1.7, W.z), M.rotY(W.brush)), M.scale(1.5, 2.6, 1.5)),
      { color: [0.95, 0.35, 0.55], spec: 0.4 });
    drawMesh(cylY, M.mul(M.translate(W.x, 3.15, W.z), M.scale(1.6, 0.3, 1.6)), { color: [0.12, 0.14, 0.18] });
    if (WASH.in) {
      var wz = W.z + hd - (WASH.t / 12) * (W.d - 1);
      var cb = M.mul(M.translate(W.x, 0, wz), M.rotY(0));
      drawMesh(cubeMesh, M.mul(cb, M.mul(M.translate(0, 0.75, 0), M.scale(1.9, 1.1, 4.3))), { color: [0.75, 0.78, 0.82], spec: 0.9 });
      drawMesh(cubeMesh, M.mul(cb, M.mul(M.translate(0, 1.5, -0.2), M.scale(1.7, 0.7, 2.2))), { color: [0.06, 0.10, 0.14], spec: 1.2 });
      for (var q = 0; q < 3; q++) drawHalo([W.x + (q - 1) * 0.9, 1.2, wz], 1.1, [0.6, 0.9, 1], 0.35);
    }
    /* 124/125: the six lamps, coming on one at a time as the light goes */
    var lit = DUSK.t > 0.02 ? DUSK.lamps : 6;
    for (i = 0; i < 6; i++) {
      if (i >= lit) continue;
      var lp = lampPos[i];
      var strength = 0.30 + 0.55 * (DUSK.t > 0.02 ? 1 : 0.4);
      drawHalo([lp[0], lp[1] - 0.2, lp[2]], 3.0, [1, 0.87, 0.62], strength);
      drawSoft(M.mul(M.translate(lp[0], 0.07, lp[2]), M.scale(13, 1, 13)), blobTex, [1, 0.86, 0.62], 0.30 + 0.35 * DUSK.t);
    }
  }

  var errs = 0;
  function trip(e) { errs++; if (window.console && console.warn) console.warn("extras2", e); if (errs > 4) { drawWorld = drawWorldBase; updateSim = updateSimBase; } }
  var updateSimBase = updateSim;
  updateSim = function (dt) {
    updateSimBase(dt);
    try { towStep(dt); duskStep(dt); washStep(dt); placeQueueLabel(); } catch (e) { trip(e); }
  };
  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try { drawBatch2(t); } catch (e) { trip(e); }
  };

  E.badPark = function () { return badInfo; };
  E.disabled = function () { return DISABLED ? DISABLED.id : null; };
  E.queueLabel = function () { return qEl.style.display === "none" ? null : qEl.textContent; };
  E.mix = function (v) { if (v) { MIX = v; sel.value = v; } return MIX; };
  E.tow = function () { return towStart(); };
  E.towState = function () { return TOW.on ? +TOW.t.toFixed(1) : null; };
  E.dusk = function (on) { DUSK.on = on === undefined ? !DUSK.on : !!on; return { on: DUSK.on, t: +DUSK.t.toFixed(2), lamps: DUSK.lamps }; };
  E.wash = function () { return { x: WASH.x, z: WASH.z, brush: +WASH.brush.toFixed(2), in: WASH.in }; };
})();

/* ==========================================================================
   BATCH 3 - two changes to the way cars behave.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof updateGate !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});

  /* ---- 121: the barrier lifts only after the car has stopped at it ----- */
  var stopped = 0, lifted = 0;
  updateGate = function (g, dt) {
    var want = false;
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "gone") continue;
      if (c.leg && c.leg.gate === g && !c.passed) {
        var d = c.leg.gateS - c.s;
        if (d < 13 && d > -4) {
          if (c.v < 0.45) { want = true; if (g.open < 0.2) stopped++; }
        }
      } else if (Math.abs(c.x - GATE_X) < 4.2 && Math.abs(c.z - g.z) < 3.2) {
        want = true;
      }
    }
    if (playerCar && Math.abs(playerCar.x - GATE_X) < 4.2 && Math.abs(playerCar.z - g.z) < 3.2) want = true;
    if (want) { g.timer = 1.0; g.target = 1; if (g.open < 0.2) lifted++; }
    else { g.timer -= dt; if (g.timer <= 0) g.target = 0; }
    g.open += clamp(g.target - g.open, -dt * 0.9, dt * 0.9);
  };

  /* ---- 129: every third car backs into its bay ------------------------- */
  var backed = 0;
  var startEnteringBase = startEntering;
  startEntering = function (c, bay) {
    var r = bay.row;
    if (r.y || c.id % 3 !== 0) { startEnteringBase(c, bay); return; }
    bay.state = 1; bay.car = c; c.bay = bay;
    var ap = approachPts(bay), S = { x: QUEUE_X, z: ENTRY_Z };
    var pass = { x: bay.x + r.laneDir * 7.0, z: r.laneZ };
    var run = r.laneZ > 0
      ? [S, ap.C, pass]
      : [S, { x: EAST_X, z: ENTRY_Z, r: 3.2 }, { x: EAST_X, z: EXIT_Z, r: 3.2 }, ap.C, pass];
    c.state = "enter";
    c.legs = [legFor([pass, ap.C, ap.B], 2.0, 0, { rev: true, then: "park" })];
    setLeg(c, legFor(run, 4.6, 0, { gate: entryGate, then: "chain" }));
    c.backsIn = 1;
    backed++;
  };

  E.gateStops = function () { return stopped; };
  E.gateLifts = function () { return lifted; };
  E.backedIn = function () { return backed; };
  E.backing = function () {
    return cars.filter(function (c) { return c.backsIn && c.rev; }).length;
  };
  E.stuck = function () {
    return cars.filter(function (c) { return (c.blockT || 0) > 4; }).length;
  };
})();

/* ==========================================================================
   BATCH 4 - the badly parked car, and a way to check the queue line.
   The engine parks a car inline in stepCar (not through placeParked), so the
   joke has to be applied when the state changes to "parked".
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof stepCar !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var done = false, info = null;

  var stepCarBase = stepCar;
  stepCar = function (c, dt) {
    var was = c.state;
    stepCarBase(c, dt);
    if (!done && was !== "parked" && c.state === "parked" && c.bay && !c.bay.row.y) {
      done = true;
      c.x += 0.7; c.heading += 0.28; c.badPark = 1;
      info = { id: c.id, bay: c.bay.id, x: +c.x.toFixed(2), h: +c.heading.toFixed(2) };
      if (typeof toast === "function") toast("العربية دي واقفة بالعرض");
    }
  };

  E.badPark = function () { return info; };

  /* the queue line: four cars sent at the gate at once must keep a car length
     between them instead of sitting on top of each other */
  E.queueTest = function () {
    for (var i = 0; i < 4; i++) {
      var c = newCar();
      setLeg(c, legFor([{ x: -74 - i * 7.5, z: ENTRY_Z }, { x: QUEUE_X, z: ENTRY_Z }], 7.5, 0, { then: "queue" }));
      c.v = 6;
    }
    for (var k = 0; k < 120; k++) updateSim(0.05);
    var q = cars.filter(function (x) { return x.state === "queue" || x.state === "arrive"; });
    var min = 99;
    for (var a = 0; a < q.length; a++) for (var b = a + 1; b < q.length; b++) {
      var d = Math.hypot(q[a].x - q[b].x, q[a].z - q[b].z);
      if (d < min) min = d;
    }
    return { waiting: q.length, minGap: +min.toFixed(2) };
  };
})();

/* ==========================================================================
   BATCH 5 - picture controls and two small touches.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof setLights !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});

  function slider(id, label, min, max, step, val, onInput) {
    var wrap = document.createElement("label");
    wrap.id = id + "w";
    wrap.style.cssText = "display:inline-flex;align-items:center;gap:6px;margin:4px 8px 4px 0;font:12px system-ui,sans-serif;color:#cfe6ff";
    var span = document.createElement("span");
    span.textContent = label;
    var inp = document.createElement("input");
    inp.type = "range"; inp.id = id; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
    inp.style.cssText = "width:96px;accent-color:#58ff9a";
    inp.addEventListener("input", function () { onInput(parseFloat(inp.value)); });
    wrap.appendChild(span); wrap.appendChild(inp);
    var body = document.querySelector("#gsim .body");
    if (body) body.appendChild(wrap);
    return inp;
  }

  /* ---- 145: fog distance ------------------------------------------------ */
  slider("gfog", "المسافة", 0, 2, 0.1, 1, function (v) { window.__fogK = v; });

  /* ---- 146/147: bloom strength, and a switch to turn it off ------------- */
  slider("gbloom", "الإضاءة", 0, 2, 0.1, 1, function (v) { window.__bloomK = v; });
  var noBloom = document.createElement("button");
  noBloom.type = "button"; noBloom.className = "chip"; noBloom.id = "gnobloom"; noBloom.textContent = "بدون توهج";
  noBloom.setAttribute("aria-label", "اقفل التوهج على الأجهزة البطيئة");
  (function () { var b = document.querySelector("#gsim .body"); if (b) b.appendChild(noBloom); })();
  noBloom.addEventListener("click", function () {
    var off = !noBloom.classList.contains("on");
    noBloom.classList.toggle("on", off);
    window.__bloomK = off ? 0 : 1;
    document.getElementById("gbloom").value = off ? 0 : 1;
    if (typeof toast === "function") toast(off ? "التوهج مقفول" : "التوهج رجع");
  });

  /* ---- 141: the light follows the simulation clock --------------------- */
  var sunAngle = 0;
  var setLightsBase = setLights;
  setLights = function () {
    setLightsBase();
    var u = progObj.u;
    sunAngle = (simClock / 360) * Math.PI * 2;          // one full turn every six minutes
    var elev = 0.35 + 0.55 * Math.abs(Math.cos(sunAngle));
    var dir = norm3([Math.cos(sunAngle) * 0.75, elev, -0.46]);
    gl.uniform3fv(u.uKeyDir, new Float32Array(dir));
    var warm = 0.55 + 0.45 * Math.max(0, Math.cos(sunAngle));
    gl.uniform3fv(u.uKeyColor, new Float32Array([0.40 * (0.7 + warm), 0.46 * (0.7 + warm * 0.8), 0.72 * (1.1 - warm * 0.5)]));
  };

  /* ---- 164: a small camera shake when a car passes close -------------- */
  var shake = 0;
  var updateCameraBase = updateCamera;
  updateCamera = function (dt) {
    updateCameraBase(dt);
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "parked" || c.state === "gone" || c.v < 2.5) continue;
      var d = Math.hypot(c.x - eye[0], c.z - eye[2]);
      if (d < 7 && Math.abs((c.y || 0) - eye[1]) < 6) { shake = Math.max(shake, (7 - d) / 7); break; }
    }
    if (shake > 0.001) {
      eye[0] += Math.sin(clock * 31) * shake * 0.18;
      eye[1] += Math.sin(clock * 27) * shake * 0.12;
      shake *= 0.9;
    }
  };

  /* ---- 165: a cheap darkening in the bay corners ---------------------- */
  function drawAO() {
    var i;
    for (i = 0; i < bays.length; i++) {
      var b = bays[i], y = (b.row.y || 0) + 0.015;
      var half = BAYW / 2 - 0.15, dz = Math.abs(b.row.z1 - b.row.z0) / 2 - 0.2;
      for (var s = -1; s <= 1; s += 2) {
        drawMesh(cubeMesh, M.mul(M.translate(b.x + s * half, y, b.zc), M.scale(0.35, 0.01, dz * 2)),
          { color: [0, 0, 0], alpha: 0.22, noShadow: true, spec: 0 });
      }
    }
  }

  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try { drawAO(); } catch (e) { if (window.console) console.warn("ao", e); }
  };

  E.picture = function () { return { fogK: window.__fogK === undefined ? 1 : window.__fogK, bloomK: window.__bloomK === undefined ? 1 : window.__bloomK, sunAngle: +sunAngle.toFixed(2), shake: +shake.toFixed(3) }; };
  E.setFog = function (v) { window.__fogK = v; document.getElementById("gfog").value = v; return v; };
  E.setBloom = function (v) { window.__bloomK = v; document.getElementById("gbloom").value = v; return v; };
  E.shakeNow = function () { shake = 0.8; return shake; };
})();

/* ==========================================================================
   BATCH 6 - three teaching views: the wireframe, the camera frustum and the
   lamp helper. They draw on top of the normal picture.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof drawMesh !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var wire = false, frustum = false, lamps = false;

  var buf = gl.createBuffer(), pts = [];
  function line(a, b) { pts.push(a[0], a[1], a[2], 0.9, b[0], b[1], b[2], 0.9); }
  function flush(color) {
    if (!pts.length) return;
    gl.useProgram(progLine.program);
    gl.uniformMatrix4fv(progLine.u.uVP, false, new Float32Array(viewProj));
    gl.uniform3fv(progLine.u.uColor, color);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(progLine.a.aPos);
    gl.vertexAttribPointer(progLine.a.aPos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(progLine.a.aFade);
    gl.vertexAttribPointer(progLine.a.aFade, 1, gl.FLOAT, false, 16, 12);
    gl.drawArrays(gl.LINES, 0, pts.length / 4);
    gl.useProgram(progObj.program);
    pts.length = 0;
  }

  var drawMeshBase = drawMesh;
  drawMesh = function (mesh, model, opts) {
    drawMeshBase(mesh, model, opts);
    if (!wire || shadowPass || mirrorPass) return;
    /* the lines sit exactly on the triangles, so they would z-fight with them:
       the wireframe pass ignores depth and draws over the picture instead */
    gl.disable(gl.DEPTH_TEST);
    gl.drawElements(gl.LINES, mesh.count, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.DEPTH_TEST);
  };

  function drawFrustum() {
    var fov = cam.fov, asp = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    var fwd = norm3([camT[0] - eye[0], camT[1] - eye[1], camT[2] - eye[2]]);
    var right = norm3([fwd[2], 0, -fwd[0]]);
    var up = cross3(fwd, right);
    var near = 2, far = Math.max(20, cam.dist || 40);
    function corner(d, sx, sy) {
      var h = Math.tan(fov / 2) * d, w = h * asp;
      return [eye[0] + fwd[0] * d + right[0] * sx * w + up[0] * sy * h,
              eye[1] + fwd[1] * d + right[1] * sx * w + up[1] * sy * h,
              eye[2] + fwd[2] * d + right[2] * sx * w + up[2] * sy * h];
    }
    var n1 = corner(near, -1, -1), n2 = corner(near, 1, -1), n3 = corner(near, 1, 1), n4 = corner(near, -1, 1);
    var f1 = corner(far, -1, -1), f2 = corner(far, 1, -1), f3 = corner(far, 1, 1), f4 = corner(far, -1, 1);
    line(n1, n2); line(n2, n3); line(n3, n4); line(n4, n1);
    line(f1, f2); line(f2, f3); line(f3, f4); line(f4, f1);
    line(n1, f1); line(n2, f2); line(n3, f3); line(n4, f4);
    line(eye, f1); line(eye, f2); line(eye, f3); line(eye, f4);
    flush([1, 0.85, 0.3]);
  }

  function drawLampHelper() {
    for (var i = 0; i < 6; i++) {
      var p = lampPos[i];
      line(p, [p[0], 0.05, p[2]]);
      line([p[0] - 1.2, 0.05, p[2]], [p[0] + 1.2, 0.05, p[2]]);
      line([p[0], 0.05, p[2] - 1.2], [p[0], 0.05, p[2] + 1.2]);
    }
    flush([0.4, 1, 0.7]);
  }

  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try { if (frustum) drawFrustum(); if (lamps) drawLampHelper(); } catch (e) { if (window.console) console.warn("lines", e); }
  };

  function chip(id, label, aria, on) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.id = id; b.textContent = label;
    if (aria) b.setAttribute("aria-label", aria);
    var body = document.querySelector("#gsim .body");
    if (body) body.appendChild(b);
    b.addEventListener("click", function () { var v = on(); b.classList.toggle("on", v); });
    return b;
  }
  chip("gwire", "شبكة سلكية", "اعرض الرسم كخطوط", function () { wire = !wire; return wire; });
  chip("gfrust", "إطار الكاميرا", "ارسم حدود مجال الرؤية", function () { frustum = !frustum; return frustum; });
  chip("glamphelp", "أعمدة النور", "ارسم خط من كل عمود نور للأرض", function () { lamps = !lamps; return lamps; });

  E.views = function () { return { wire: wire, frustum: frustum, lamps: lamps }; };
  E.toggleView = function (which, v) {
    if (which === "wire") wire = v === undefined ? !wire : !!v;
    if (which === "frustum") frustum = v === undefined ? !frustum : !!v;
    if (which === "lamps") lamps = v === undefined ? !lamps : !!v;
    return E.views();
  };
})();

/* ==========================================================================
   BATCH 7 - the three debug views from the shader, the stars and a moon
   that follows the clock.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof drawMesh !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var dbg = 0;                                  // 0 normal, 1 normals, 2 depth, 3 texture

  var drawMeshBase = drawMesh;
  drawMesh = function (mesh, model, opts) {
    if (dbg && !shadowPass) gl.uniform1f(progObj.u.uDebug, dbg);
    drawMeshBase(mesh, model, opts);
    if (dbg && !shadowPass) gl.uniform1f(progObj.u.uDebug, 0);
  };

  var buf = gl.createBuffer(), pts = [], STARS = [];
  for (var i = 0; i < 220; i++) {
    var a = i * 2.399963, r = 60 + (i % 37) * 3.1, h = 40 + (i % 23) * 4.2;
    STARS.push([Math.cos(a) * r, h, Math.sin(a) * r]);
  }
  function drawSky() {
    var ang = (simClock / 360) * Math.PI * 2;
    pts.length = 0;
    for (var i = 0; i < STARS.length; i++) {
      var s = STARS[i], tw = 0.6 + 0.4 * Math.sin(clock * 1.7 + i);
      pts.push(s[0], s[1], s[2], tw, s[0], s[1] + 0.9, s[2], tw);
    }
    gl.useProgram(progLine.program);
    gl.uniformMatrix4fv(progLine.u.uVP, false, new Float32Array(viewProj));
    gl.uniform3fv(progLine.u.uColor, [0.85, 0.9, 1.0]);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(progLine.a.aPos);
    gl.vertexAttribPointer(progLine.a.aPos, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(progLine.a.aFade);
    gl.vertexAttribPointer(progLine.a.aFade, 1, gl.FLOAT, false, 16, 12);
    gl.drawArrays(gl.LINES, 0, pts.length / 4);
    gl.useProgram(progObj.program);
    var mx = Math.cos(ang) * 95, my = 46 + 22 * Math.sin(ang), mz = Math.sin(ang) * 95;
    drawMesh(sphereMesh, M.mul(M.translate(mx, my, mz), M.scale(5.5, 5.5, 5.5)),
      { color: [0.92, 0.94, 1.0], emissive: 1.5, noShadow: true, noMirror: true });
    drawHalo([mx, my, mz], 14, [0.7, 0.8, 1], 0.5);
  }

  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try { drawSky(); } catch (e) { if (window.console) console.warn("sky", e); }
  };

  function chip(id, label, aria, fn) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.id = id; b.textContent = label;
    if (aria) b.setAttribute("aria-label", aria);
    var body = document.querySelector("#gsim .body");
    if (body) body.appendChild(b);
    b.addEventListener("click", function () { var on = fn(); b.classList.toggle("on", on); });
    return b;
  }
  chip("gnormals", "الاتجاهات", "اعرض اتجاه كل سطح بالألوان", function () { dbg = dbg === 1 ? 0 : 1; return dbg === 1; });
  chip("gdepth", "العمق", "اعرض المسافة من الكاميرا", function () { dbg = dbg === 2 ? 0 : 2; return dbg === 2; });
  chip("gtexview", "الخامة", "اعرض الخامة الخام من غير إضاءة", function () { dbg = dbg === 3 ? 0 : 3; return dbg === 3; });

  E.debugView = function (n) { dbg = n === undefined ? dbg : (n | 0); return dbg; };
  E.stars = function () { return STARS.length; };
})();

/* ==========================================================================
   BATCH 8 - a second exit that opens when the queue at the entry gets long.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof startLeaving !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var SECOND = { open: 0, target: 0, used: 0, x: 22.4, z: EXIT_Z };

  function stepSecond(dt) {
    var waiting = 0;
    for (var i = 0; i < cars.length; i++) if (cars[i].state === "queue" || cars[i].state === "arrive") waiting++;
    SECOND.target = waiting >= 3 ? 1 : 0;
    SECOND.open += clamp(SECOND.target - SECOND.open, -dt * 1.1, dt * 1.1);
  }

  var startLeavingBase = startLeaving;
  startLeaving = function (c) {
    startLeavingBase(c);
    if (SECOND.open > 0.75 && c.bay && c.bay.row.laneZ > 0 && c.legs && c.legs.length) {
      var ap = approachPts(c.bay);
      c.legs[0] = legFor([ap.A, { x: EAST_X, z: ENTRY_Z, r: 3.2 }, { x: 26.5, z: 2, r: 3 }, { x: 30.5, z: EXIT_Z, r: 3 }, { x: 44, z: EXIT_Z }],
        5.2, 5.2, { then: "gone" });
      c.eastOut = 1;
      SECOND.used++;
    }
  };

  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try {
      /* the doorway in the east wall, and its barrier arm */
      var lift = SECOND.open;
      drawMesh(cubeMesh, M.mul(M.translate(SECOND.x, 1.9, SECOND.z), M.scale(0.3, 3.8, 7.2)),
        { color: [0.05, 0.06, 0.09], emissive: 0.05, spec: 0.2 });
      drawMesh(cubeMesh, M.mul(M.translate(SECOND.x - 0.25, 4.0, SECOND.z), M.scale(0.5, 0.3, 7.6)),
        { color: [0.20, 0.9, 0.6], emissive: 0.9 + 0.6 * lift, noShadow: true });
      drawMesh(cubeMesh, M.mul(M.translate(SECOND.x - 0.9, 1.0, SECOND.z - 3.4), M.scale(0.6, 2.0, 0.6)),
        { color: [0.35, 0.38, 0.42], spec: 0.6 });
      var arm = M.mul(M.mul(M.translate(SECOND.x - 0.9, 1.9, SECOND.z - 3.4), M.rotX(-lift * 1.35)),
        M.mul(M.translate(0, 0, 3.2), M.scale(0.16, 0.16, 6.4)));
      drawMesh(cubeMesh, arm, { color: [0.95, 0.35, 0.25], emissive: 0.2 + 0.5 * lift, noShadow: true });
      drawHalo([SECOND.x - 1.0, 3.2, SECOND.z], 2.2, [0.25, 1, 0.6], 0.25 + 0.45 * lift);
    } catch (e) { if (window.console) console.warn("second exit", e); }
  };

  var updateSimBase = updateSim;
  updateSim = function (dt) {
    updateSimBase(dt);
    try { stepSecond(dt); } catch (e) { if (window.console) console.warn("second", e); }
  };

  E.secondExit = function () { return { open: +SECOND.open.toFixed(2), target: SECOND.target, used: SECOND.used }; };
  E.eastOut = function () { return cars.filter(function (c) { return c.eastOut && c.state !== "gone"; }).length; };
})();

/* ==========================================================================
   BATCH 9 - the wireframe drawn in its own colour, the lamp beams, the
   shadows softening with the sun, and a sky that goes through a whole day.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof drawMesh !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var wire = false, beams = true;

  var drawMeshBase = drawMesh, wireBudget = 0;
  var renderBase0 = render;
  render = function () { wireBudget = 140; renderBase0(); };
  drawMesh = function (mesh, model, opts) {
    drawMeshBase(mesh, model, opts);
    if (!wire || shadowPass || mirrorPass) return;
    if (wireBudget-- <= 0) return;                 // keep the extra pass affordable
    /* the object shader is still bound here, so paint the lines a flat green
       and ignore depth: the next drawMesh resets every one of these uniforms */
    gl.uniform3fv(progObj.u.uColor, new Float32Array([0.35, 1.0, 0.6]));
    gl.uniform1f(progObj.u.uEmissive, 0.85);
    gl.uniform1f(progObj.u.uAlpha, 1);
    gl.uniform1f(progObj.u.uUseTex, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.drawElements(gl.LINES, mesh.count, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.DEPTH_TEST);
  };

  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass || !beams) return;
    try {
      for (var i = 0; i < 6; i++) {
        var p = lampPos[i], h = p[1];
        drawMesh(cylY, M.mul(M.translate(p[0], h / 2, p[2]), M.scale(0.55, h, 0.55)),
          { color: [1, 0.9, 0.65], emissive: 0.25, alpha: 0.10, noShadow: true, noMirror: true });
        drawMesh(cylY, M.mul(M.translate(p[0], 0.06, p[2]), M.scale(3.4, 0.02, 3.4)),
          { color: [1, 0.88, 0.6], emissive: 0.5, alpha: 0.35, noShadow: true, noMirror: true });
      }
    } catch (e) { if (window.console) console.warn("beams", e); }
  };

  var setLightsBase = setLights;
  setLights = function () {
    setLightsBase();
    var ang = (simClock / 360) * Math.PI * 2;
    var elev = Math.max(0, Math.sin(ang));
    window.__shadowK = 0.35 + 0.65 * elev;
  };
  var renderBase = render;
  render = function () {
    var day = (simClock % 60) / 60;
    var t = day < 0.5 ? day * 2 : 1 - (day - 0.5) * 2;
    gl.useProgram(progSky.program);
    if (progSky.u.uSkyT) gl.uniform1f(progSky.u.uSkyT, t);
    renderBase();
  };

  function chip(id, label, aria, fn) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.id = id; b.textContent = label;
    if (aria) b.setAttribute("aria-label", aria);
    var body = document.querySelector("#gsim .body");
    if (body) body.appendChild(b);
    b.addEventListener("click", function () { var on = fn(); b.classList.toggle("on", on); });
    return b;
  }
  var wireChip = chip("gwire2", "شبكة سلكية", "اعرض الرسم كخطوط خضراء", function () {
    wire = !wire;
    if (E.toggleView) E.toggleView("wire", wire);      // batch 6 keeps its own copy of the flag
    return wire;
  });
  var dupWire = document.getElementById("gwire");
  if (dupWire) dupWire.style.display = "none";
  chip("gbeams", "أعمدة النور", "اعرض مخروط النور تحت كل عمود", function () { beams = !beams; return beams; });

  E.wire = function (v) {
    wire = v === undefined ? !wire : !!v;
    if (E.toggleView) E.toggleView("wire", wire);
    return wire;
  };
  E.beams = function (v) { beams = v === undefined ? !beams : !!v; return beams; };
  E.dayNight = function () {
    var day = (simClock % 60) / 60;
    return { shadowK: window.__shadowK, skyT: +(day < 0.5 ? day * 2 : 1 - (day - 0.5) * 2).toFixed(2) };
  };
})();

/* ==========================================================================
   BATCH 10 - small tools a visitor can use while the demo runs: a paint
   colour, a ruler, a budget bar, a car list, a frozen car and a note about
   what is still unfinished.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof stats !== "function") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var body = document.querySelector("#gsim .body");
  function row(id, css) {
    var d = document.createElement("div");
    d.id = id;
    d.style.cssText = css || "display:flex;align-items:center;gap:6px;margin:4px 0;font:12px system-ui,sans-serif;color:#cfe6ff";
    if (body) body.appendChild(d);
    return d;
  }
  function hexToRgb(h) {
    var n = parseInt(String(h).replace("#", ""), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  var paint = null;
  var drawCarBase = drawCar;
  drawCar = function (c) {
    if (!paint) { drawCarBase(c); return; }
    var old = c.color;
    c.color = paint;
    drawCarBase(c);
    c.color = old;
  };
  var paintRow = row("gpaintw");
  var lbl = document.createElement("span"); lbl.textContent = "لون العربيات";
  var paintIn = document.createElement("input");
  paintIn.type = "color"; paintIn.id = "gpaint"; paintIn.value = "#3aa0ff";
  paintIn.style.cssText = "width:34px;height:22px;border:0;background:none;padding:0";
  var clearPaint = document.createElement("button");
  clearPaint.type = "button"; clearPaint.className = "chip"; clearPaint.textContent = "الأصلي";
  paintIn.addEventListener("input", function () { paint = hexToRgb(paintIn.value); });
  clearPaint.addEventListener("click", function () { paint = null; });
  paintRow.appendChild(lbl); paintRow.appendChild(paintIn); paintRow.appendChild(clearPaint);

  var ruler = false;
  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (!ruler || mirrorPass || shadowPass) return;
    try {
      for (var m = -20; m <= 20; m++) {
        var big = m % 5 === 0;
        drawMesh(cubeMesh, M.mul(M.translate(m, 0.03, 15.2), M.scale(0.06, 0.02, big ? 1.4 : 0.7)),
          { color: [0.85, 0.95, 1], emissive: 0.5, alpha: 0.8, noShadow: true });
      }
      for (var i = 0; i < 10; i++) {
        var x = BAYX0 + BAYW * i;
        drawMesh(cubeMesh, M.mul(M.translate(x + BAYW / 2, 0.03, 15.2), M.scale(BAYW, 0.02, 0.06)),
          { color: [1, 0.8, 0.3], emissive: 0.4, alpha: 0.6, noShadow: true });
      }
    } catch (e) { if (window.console) console.warn("ruler", e); }
  };

  function bar(id, label, max) {
    var d = row(id);
    var s = document.createElement("span"); s.textContent = label;
    var track = document.createElement("i");
    track.style.cssText = "display:block;width:88px;height:6px;background:#132234;border-radius:3px;overflow:hidden";
    var fill = document.createElement("b");
    fill.style.cssText = "display:block;height:6px;width:0;background:#58ff9a";
    track.appendChild(fill);
    var num = document.createElement("span"); num.textContent = "0";
    d.appendChild(s); d.appendChild(track); d.appendChild(num);
    return { set: function (v) {
      var p = Math.min(1, v / max);
      fill.style.width = (p * 100).toFixed(0) + "%";
      fill.style.background = p > 0.85 ? "#ff6a5a" : p > 0.6 ? "#ffd166" : "#58ff9a";
      num.textContent = Math.round(v);
    } };
  }
  var callsBar = bar("gcallbar", "draw calls", 500);
  var trisBar = bar("gtrisbar", "triangles", 400000);

  var longEl = document.createElement("div");
  longEl.id = "glong";
  longEl.style.cssText = "position:fixed;right:12px;top:12px;z-index:45;background:rgba(255,60,40,.9);color:#fff;" +
    "font:600 12px system-ui,sans-serif;padding:3px 7px;border-radius:6px;display:none";
  longEl.textContent = "إطار طويل";
  document.body.appendChild(longEl);
  var lastFrame = 0, longCount = 0;
  var frameBase = frame;
  frame = function (ms) {
    var now = performance.now();
    var dtms = lastFrame ? now - lastFrame : 0;
    lastFrame = now;
    if (dtms > 50) {
      longCount++;
      longEl.style.display = "block";
      clearTimeout(longEl._t);
      longEl._t = setTimeout(function () { longEl.style.display = "none"; }, 900);
    }
    frameBase(ms);
  };

  var copyBtn = document.createElement("button");
  copyBtn.type = "button"; copyBtn.className = "chip"; copyBtn.id = "gcopycount";
  copyBtn.textContent = "انسخ الأرقام";
  if (body) body.appendChild(copyBtn);
  copyBtn.addEventListener("click", function () {
    var s = stats();
    var txt = "City Garage · فاضي " + s.free + " · مشغول " + s.occ + " · داخل " + s.inside +
      " · دخل " + s.entered + " · خرج " + s.exited + " · مستني " + s.waiting;
    if (navigator.clipboard) navigator.clipboard.writeText(txt);
    if (typeof toast === "function") toast("اتنسخ");
  });

  var seedRow = row("gseedw");
  var seedLbl = document.createElement("span"); seedLbl.textContent = "بذرة";
  var seedIn = document.createElement("input");
  seedIn.type = "number"; seedIn.id = "gseed"; seedIn.value = "20261205";
  seedIn.style.cssText = "width:92px;background:#0b1420;color:#cfe6ff;border:1px solid #24405e;border-radius:6px;padding:2px 4px";
  var seedBtn = document.createElement("button");
  seedBtn.type = "button"; seedBtn.className = "chip"; seedBtn.textContent = "طبّق";
  seedBtn.addEventListener("click", function () {
    var v = parseInt(seedIn.value, 10);
    if (!isFinite(v)) return;
    simSeed = v;
    if (typeof toast === "function") toast("البذرة اتحوّلت");
  });
  seedRow.appendChild(seedLbl); seedRow.appendChild(seedIn); seedRow.appendChild(seedBtn);

  var laneRow = row("glanes");
  var laneA = document.createElement("span"), laneB = document.createElement("span");
  laneRow.appendChild(laneA); laneRow.appendChild(laneB);

  var listBox = document.createElement("div");
  listBox.id = "gcarlist";
  listBox.style.cssText = "max-height:120px;overflow:auto;font:11px/1.5 ui-monospace,monospace;color:#bcd6ef;margin-top:4px";
  if (body) body.appendChild(listBox);
  var frozen = {};
  var stepCarBase = stepCar;
  stepCar = function (c, dt) {
    if (frozen[c.id]) { c.v = 0; return; }
    stepCarBase(c, dt);
  };

  setInterval(function () {
    if (window.garageGL) {
      callsBar.set(window.garageGL.calls ? window.garageGL.calls() : 0);
      trisBar.set(window.garageGL.tris ? window.garageGL.tris() : 0);
    }
    var pos = 0, neg = 0, i;
    for (i = 0; i < cars.length; i++) {
      if (cars[i].state === "parked" || cars[i].state === "gone") continue;
      if (cars[i].z > 0) pos++; else neg++;
    }
    laneA.textContent = "حارة +: " + pos;
    laneB.textContent = "  حارة −: " + neg;
    var rows = [];
    for (i = 0; i < Math.min(cars.length, 14); i++) {
      var c = cars[i];
      if (c.__t0 === undefined) c.__t0 = simClock;
      var inside = (c.state === "gone") ? "" : " · " + Math.max(0, simClock - c.__t0).toFixed(0) + "s";
      rows.push('<div><button data-car="' + c.id + '" style="cursor:pointer;background:none;border:0;color:' +
        (frozen[c.id] ? "#ff6a5a" : "#8fd6ff") + '">❄</button> #' + c.id + " " + c.state + (c.bay ? " · " + c.bay.id : "") + inside + "</div>");
    }
    listBox.innerHTML = rows.join("");
    Array.prototype.forEach.call(listBox.querySelectorAll("button[data-car]"), function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-car");
        frozen[id] = !frozen[id];
        b.style.color = frozen[id] ? "#ff6a5a" : "#8fd6ff";
      });
    });
  }, 700);

  var note = document.createElement("details");
  note.id = "gnote";
  note.style.cssText = "font:11px/1.5 system-ui,sans-serif;color:#9fb6cc;margin-top:6px";
  note.innerHTML = "<summary style='cursor:pointer'>اللي لسه ناقص</summary>" +
    "<div>شبكة سلكية محتاجة ضبط · كابل الشاحن محتاج مراجعة بصرية · فيديوهات الشرح لسه · اختبار على موبايل حقيقي لسه</div>";
  if (body) body.appendChild(note);

  E.paint = function (hex) { paint = hex ? hexToRgb(hex) : null; return !!paint; };
  E.ruler = function (v) { ruler = v === undefined ? !ruler : !!v; return ruler; };
  E.longFrames = function () { return longCount; };
  E.frozenCars = function () { return Object.keys(frozen).filter(function (k) { return frozen[k]; }).length; };
  E.tools = function () { return { paint: !!paint, ruler: ruler, long: longCount }; };
})();

/* ==========================================================================
   BATCH 11 - the car list shows how long each car has been inside, and the
   seed box reproduces a run by reloading the page with that seed.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof simSeed === "undefined") return;
  var E = window.garageExtras || (window.garageExtras = {});

  /* ---- 486: the seed in the URL starts the same run again ------------- */
  (function readSeed() {
    var m = /[?&]seed=(\d+)/.exec(location.search || "");
    if (!m) return;
    var v = parseInt(m[1], 10);
    if (!isFinite(v)) return;
    simSeed = v;
    seed = v;
    window.__startSeed = v;
  })();

  /* ---- 493: the car list (drawn in batch 10) now shows the time inside */
  var seen = {};

  /* the seed box now reloads with ?seed= so the same run can be repeated */
  var applyBtn = document.getElementById("gseed");
  if (applyBtn && applyBtn.parentElement) {
    var reload = document.createElement("button");
    reload.type = "button"; reload.className = "chip"; reload.id = "gseedgo";
    reload.textContent = "ابدأ من الأول";
    reload.addEventListener("click", function () {
      var v = parseInt(applyBtn.value, 10);
      if (!isFinite(v)) return;
      var url = location.origin + location.pathname + "?seed=" + v;
      location.href = url;
    });
    applyBtn.parentElement.appendChild(reload);
  }

  E.timeInside = function (id) {
    var c = null, i;
    for (i = 0; i < cars.length; i++) if (String(cars[i].id) === String(id)) c = cars[i];
    if (!c || seen[c.id] === undefined) return null;
    return +(simClock - seen[c.id]).toFixed(1);
  };
  E.seed = function () { return simSeed; };
  E.startSeed = function () { return window.__startSeed || null; };
})();

/* ==========================================================================
   BATCH 12 - a traffic light at the entry, a bay history strip, a measure
   tool, an event log, and the camera as JSON.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof cars === "undefined" || typeof entryGate === "undefined") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var body = document.querySelector("#gsim .body");
  function row(id, css) {
    var d = document.createElement("div");
    d.id = id;
    d.style.cssText = css || "display:flex;align-items:center;gap:6px;margin:4px 0;font:12px system-ui,sans-serif;color:#cfe6ff";
    if (body) body.appendChild(d);
    return d;
  }

  /* ---- 457: the last few cars that used each bay --------------------- */
  var hist = {};
  var histBox = row("gbayhist", "font:11px/1.5 ui-monospace,monospace;color:#a9c6e2;margin:4px 0;max-height:90px;overflow:auto");
  var lastSeen = {};
  setInterval(function () {
    var i, b;
    for (i = 0; i < bays.length; i++) {
      b = bays[i];
      var id = b.car ? b.car.id : 0;
      if (lastSeen[b.id] !== id) {
        lastSeen[b.id] = id;
        if (id) { (hist[b.id] = hist[b.id] || []).push(id); if (hist[b.id].length > 5) hist[b.id].shift(); }
      }
    }
    var lines = [];
    for (i = 0; i < bays.length && lines.length < 8; i++) {
      b = bays[i];
      if (hist[b.id] && hist[b.id].length) lines.push(b.id + ": #" + hist[b.id].slice(-3).join(" #"));
    }
    if (histBox) histBox.textContent = lines.join("   ");
  }, 1200);

  /* ---- 461: a traffic light at the entry with a countdown ------------ */
  var drawWorldBase = drawWorld;
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try {
      var g = entryGate, x = GATE_X + 1.4, z = ENTRY_Z + 3.4, open = g.open;
      drawMesh(cubeMesh, M.mul(M.translate(x, 1.6, z), M.scale(0.18, 3.2, 0.18)), { color: [0.18, 0.20, 0.24] });
      drawMesh(cubeMesh, M.mul(M.translate(x, 3.1, z), M.scale(0.42, 1.05, 0.32)), { color: [0.08, 0.09, 0.11] });
      var lamps = [[3.45, [1, 0.15, 0.1], open < 0.35], [3.1, [1, 0.7, 0.1], open >= 0.35 && open < 0.8], [2.75, [0.2, 1, 0.35], open >= 0.8]];
      for (var i = 0; i < lamps.length; i++) {
        drawMesh(sphereMesh, M.mul(M.translate(x, lamps[i][0], z + 0.18), M.scale(0.19, 0.19, 0.19)),
          { color: lamps[i][1], emissive: lamps[i][2] ? 2.2 : 0.05, noShadow: true });
        if (lamps[i][2]) drawHalo([x, lamps[i][0], z + 0.2], 0.9, lamps[i][1], 0.6);
      }
      /* the countdown: eight small pips that fill as the barrier opens */
      for (var k = 0; k < 8; k++) {
        var on = k / 8 < open;
        drawMesh(cubeMesh, M.mul(M.translate(x, 3.62, z + 0.1 + k * 0.055), M.scale(0.05, 0.05, 0.035)),
          { color: on ? [0.3, 1, 0.5] : [0.12, 0.16, 0.2], emissive: on ? 1.4 : 0, noShadow: true });
      }
    } catch (e) { if (window.console) console.warn("light", e); }
  };

  /* ---- 468: a measure tool: click two cars and read the distance ----- */
  var measuring = false, first = null;
  var measureBtn = document.createElement("button");
  measureBtn.type = "button"; measureBtn.className = "chip"; measureBtn.id = "gmeasure";
  measureBtn.textContent = "قياس";
  if (body) body.appendChild(measureBtn);
  var readout = row("gmeasureout", "font:12px ui-monospace,monospace;color:#cfe6ff");
  measureBtn.addEventListener("click", function () {
    measuring = !measuring; first = null;
    measureBtn.classList.toggle("on", measuring);
    readout.textContent = measuring ? "دوس على عربيتين" : "";
  });
  function screenOf(c) {
    var m = viewProj;
    var cx = m[0] * c.x + m[4] * (c.y || 0) + m[8] * c.z + m[12];
    var cy = m[1] * c.x + m[5] * (c.y || 0) + m[9] * c.z + m[13];
    var cw = m[3] * c.x + m[7] * (c.y || 0) + m[11] * c.z + m[15];
    if (cw <= 0.0001) return null;
    return [(cx / cw * 0.5 + 0.5) * canvas.clientWidth, (1 - (cy / cw * 0.5 + 0.5)) * canvas.clientHeight];
  }
  canvas.addEventListener("click", function (ev) {
    if (!measuring) return;
    var best = null, bestD = 60;
    for (var i = 0; i < cars.length; i++) {
      var p = screenOf(cars[i]);
      if (!p) continue;
      var d = Math.hypot(p[0] - ev.clientX, p[1] - ev.clientY);
      if (d < bestD) { bestD = d; best = cars[i]; }
    }
    if (!best) return;
    if (!first) { first = best; readout.textContent = "من #" + best.id + " … دوس على التانية"; return; }
    var mtr = Math.hypot(best.x - first.x, best.z - first.z);
    readout.textContent = "المسافة بين #" + first.id + " و #" + best.id + ": " + mtr.toFixed(1) + " م";
    first = null;
  });

  /* ---- 470: the last ten things that happened ------------------------ */
  var log = [];
  var logBox = document.createElement("div");
  logBox.id = "geventlog";
  logBox.style.cssText = "font:11px/1.5 ui-monospace,monospace;color:#a9c6e2;margin:4px 0;max-height:80px;overflow:auto";
  if (body) body.appendChild(logBox);
  var prev = null;
  setInterval(function () {
    var s = stats();
    if (prev) {
      if (s.entered > prev.entered) log.push("دخلت #" + s.entered);
      if (s.exited > prev.exited) log.push("خرجت #" + s.exited);
      if (s.occ > prev.occ) log.push("وقفت · مشغول " + s.occ);
      if (s.occ < prev.occ) log.push("فاضي زاد · " + s.free);
      if (s.waiting > prev.waiting) log.push("طابور " + s.waiting);
      while (log.length > 10) log.shift();
      logBox.innerHTML = log.map(function (l) { return "<div>" + l + "</div>"; }).join("");
    }
    prev = s;
  }, 900);

  /* ---- 471/472: the camera as JSON ---------------------------------- */
  var camRow = row("gcamjson");
  var copyCam = document.createElement("button");
  copyCam.type = "button"; copyCam.className = "chip"; copyCam.id = "gcamcopy"; copyCam.textContent = "انسخ الكاميرا";
  var camIn = document.createElement("input");
  camIn.id = "gcamin"; camIn.type = "text"; camIn.placeholder = '{"yaw":0.6,"pitch":0.4,"dist":30}';
  camIn.style.cssText = "width:150px;background:#0b1420;color:#cfe6ff;border:1px solid #24405e;border-radius:6px;padding:2px 4px;font:11px ui-monospace,monospace";
  var applyCam = document.createElement("button");
  applyCam.type = "button"; applyCam.className = "chip"; applyCam.id = "gcamapply"; applyCam.textContent = "طبّق";
  camRow.appendChild(copyCam); camRow.appendChild(camIn); camRow.appendChild(applyCam);
  function camJson() {
    return JSON.stringify({ yaw: +cam.yaw.toFixed(3), pitch: +cam.pitch.toFixed(3), dist: +cam.dist.toFixed(2), tx: +camT[0].toFixed(2), ty: +camT[1].toFixed(2), tz: +camT[2].toFixed(2) });
  }
  copyCam.addEventListener("click", function () {
    var s = camJson();
    camIn.value = s;
    if (navigator.clipboard) navigator.clipboard.writeText(s);
    toast("اتنسخت");
  });
  applyCam.addEventListener("click", function () {
    try {
      var v = JSON.parse(camIn.value);
      if (INTRO) INTRO.on = false;
      if (garageCam && garageCam.fly) garageCam.fly({ yaw: v.yaw, pitch: v.pitch, dist: v.dist, tx: v.tx, ty: v.ty, tz: v.tz }, 500);
      toast("الكاميرا اتظبطت");
    } catch (e) { toast("JSON مش مفهوم"); }
  });

  E.camJson = camJson;
  E.log = function () { return log.slice(); };
  E.measureOn = function () { return measuring; };
})();

/* ==========================================================================
   BATCH 13 - numbers a visitor can read: a queue sparkline, a counters reset
   and export, the upper deck count, a log filter, a freeze for the numbers,
   quality switches, a draw-call counter, collision boxes, axes and grid
   overlays, a seed box, and a record / replay of the session.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof stats !== "function" || typeof bays === "undefined") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var body = document.querySelector("#gsim .body");
  function row(id, css) {
    var d = document.createElement("div");
    d.id = id;
    d.style.cssText = css || "display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0;font:12px system-ui,sans-serif;color:#cfe6ff";
    if (body) body.appendChild(d);
    return d;
  }
  function chip(text, id) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = text;
    if (id) b.id = id;
    return b;
  }

  /* ---- 83: the queue length as a sparkline --------------------------- */
  var qRow = row("gqueue");
  var lbl = document.createElement("span"); lbl.textContent = "طول الطابور";
  var qc = document.createElement("canvas"); qc.id = "gqspark";
  qc.width = 120; qc.height = 26;
  qc.style.cssText = "background:#0b1420;border:1px solid #24405e;border-radius:4px";
  qRow.appendChild(lbl); qRow.appendChild(qc);
  var qHist = [];
  function drawSpark() {
    var g = qc.getContext("2d"); if (!g) return;
    g.clearRect(0, 0, 120, 26);
    var max = 1, i;
    for (i = 0; i < qHist.length; i++) if (qHist[i] > max) max = qHist[i];
    g.strokeStyle = "#4fd1c5"; g.lineWidth = 1.5; g.beginPath();
    for (i = 0; i < qHist.length; i++) {
      var x = 120 - (qHist.length - 1 - i) * (120 / 60), y = 25 - (qHist[i] / max) * 22;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  setInterval(function () {
    qHist.push(stats().waiting);
    while (qHist.length > 60) qHist.shift();
    drawSpark();
  }, 1000);

  /* ---- 86 / 186: a counters reset that needs no reload -------------- */
  var resetRow = row("greset");
  var resetBtn = chip("صفّر العدادات", "gresetbtn");
  var csvBtn = chip("العدادات CSV", "gcsvbtn");
  var deckSpan = document.createElement("span"); deckSpan.id = "gdeckfree";
  deckSpan.style.cssText = "color:#9ad";
  resetRow.appendChild(resetBtn); resetRow.appendChild(csvBtn); resetRow.appendChild(deckSpan);
  resetBtn.addEventListener("click", function () {
    try {
      entered = 0; exited = 0; carSerial = 0;
      toast("العدادات اتصفرت");
    } catch (e) { toast("مش قادر"); }
  });
  /* ---- 87: the counters as a CSV file ------------------------------- */
  csvBtn.addEventListener("click", function () {
    var s = stats();
    var lines = ["metric,value", "cars_inside," + s.inside, "occupied," + s.occ, "free," + s.free,
      "waiting," + s.waiting, "entered," + s.entered, "exited," + s.exited,
      "upper_free," + s.free2, "total," + s.total];
    var blob = new Blob([lines.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "garage-counters.csv";
    a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
    toast("اتنزلت CSV");
  });
  /* ---- 178: how much room is left on the upper deck ------------------ */
  setInterval(function () {
    var s = stats();
    deckSpan.textContent = "الدور العلوي: " + String(s.free2).replace(/[0-9]/g, function (d) { return "0123456789"[+d]; }) + " متاح من " + String(s.total2).replace(/[0-9]/g, function (d) { return "0123456789"[+d]; });
  }, 1200);

  /* ---- 184: a filter on the log by car type ------------------------- */
  var typeRow = row("gtypefilter");
  var sel = document.createElement("select");
  sel.id = "gtypesel";
  sel.style.cssText = "background:#0b1420;color:#cfe6ff;border:1px solid #24405e;border-radius:6px;padding:2px 4px;font:11px system-ui";
  var optAll = document.createElement("option"); optAll.value = ""; optAll.textContent = "كل الأنواع";
  sel.appendChild(optAll);
  var typeNames = (typeof CAR_TYPES !== "undefined") ? Object.keys(CAR_TYPES) : [];
  typeNames.forEach(function (n) { var o = document.createElement("option"); o.value = n; o.textContent = n; sel.appendChild(o); });
  var typeOut = document.createElement("span");
  typeOut.id = "gtypelist"; typeOut.style.cssText = "font:11px ui-monospace,monospace;color:#a9c6e2";
  typeRow.appendChild(sel); typeRow.appendChild(typeOut);
  var typeLog = [], seenBay = {};
  function keyOf(c) {
    if (!c || typeof CAR_TYPES === "undefined") return "?";
    var k = Object.keys(CAR_TYPES), i;
    for (i = 0; i < k.length; i++) if (CAR_TYPES[k[i]] === c.type) return k[i];
    return "?";
  }
  setInterval(function () {
    bays.forEach(function (b) {
      var id = b.car ? b.car.id : 0;
      if (seenBay[b.id] !== id) {
        seenBay[b.id] = id;
        if (id) { typeLog.push({ bay: b.id, car: id, type: keyOf(b.car) }); if (typeLog.length > 40) typeLog.shift(); }
      }
    });
    var want = sel.value;
    typeOut.textContent = typeLog.filter(function (e) { return !want || e.type === want; })
      .slice(-6).map(function (e) { return e.bay + "·" + e.type + "#" + e.car; }).join("  ");
  }, 1100);

  /* ---- 185: a pause that freezes the numbers too -------------------- */
  var frzRow = row("gfreeze");
  var frz = document.createElement("input"); frz.type = "checkbox"; frz.id = "gfreezebox";
  var frzLbl = document.createElement("label"); frzLbl.textContent = "جمّد الأرقام";
  frzLbl.style.cssText = "font:12px system-ui;color:#cfe6ff";
  frzRow.appendChild(frz); frzRow.appendChild(frzLbl);
  var frozen = null;
  setInterval(function () {
    if (!frz.checked) { frozen = null; return; }
    var els = document.querySelectorAll("#glive span, #glive b, #gsim .body [data-live]");
    if (!frozen) frozen = [];
    els.forEach(function (el) {
      if (frozen.indexOf(el) < 0) { frozen.push(el); el.dataset.frz = el.textContent; }
      if (el.dataset.frz !== undefined) el.textContent = el.dataset.frz;
    });
  }, 400);

  /* ---- 231: a low quality switch ------------------------------------ */
  var qRow2 = row("glowq");
  var lowBtn = chip("جودة منخفضة", "glowqbtn");
  qRow2.appendChild(lowBtn);
  var lowOn = false;
  lowBtn.addEventListener("click", function () {
    lowOn = !lowOn;
    window.__bloomK = lowOn ? 0 : 1;
    window.__fogK = lowOn ? 0.4 : 1;
    try { if (typeof rainOn !== "undefined") rainOn = !lowOn; } catch (e) {}
    lowBtn.textContent = lowOn ? "جودة عالية" : "جودة منخفضة";
    toast(lowOn ? "خفّفنا الرسم" : "رجعنا الجودة");
  });
  /* ---- 40: halve the shadow strength -------------------------------- */
  var shBtn = chip("ظل أخف", "gshadowbtn");
  qRow2.appendChild(shBtn);
  var shLow = false;
  shBtn.addEventListener("click", function () {
    shLow = !shLow;
    window.__shadowK = shLow ? 0.45 : 1;
    toast(shLow ? "الظل أخف" : "الظل زي الأول");
  });

  /* ---- 43: the draw call count, measured every frame ----------------- */
  var calls = 0, lastCalls = 0;
  var drawBase = drawMesh;
  drawMesh = function () { calls++; return drawBase.apply(null, arguments); };
  var callsBox = row("gdrawcalls", "font:11px ui-monospace,monospace;color:#a9c6e2;margin:2px 0");
  setInterval(function () { lastCalls = calls; calls = 0; callsBox.textContent = "draw calls / ثانية: " + lastCalls; }, 1000);

  /* ---- 62: boxes round the cars ------------------------------------- */
  var boxBtn = chip("صناديق التلامس", "gboxbtn");
  qRow2.appendChild(boxBtn);
  var boxesOn = false;
  boxBtn.addEventListener("click", function () { boxesOn = !boxesOn; toast(boxesOn ? "الصناديق ظاهرة" : "اتخفت"); });
  var drawWorldBoxes = drawWorld;
  drawWorld = function (t) {
    drawWorldBoxes(t);
    if (!boxesOn || mirrorPass || shadowPass) return;
    try {
      var list = cars || [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.state === "gone") continue;
        var w = 1.9, h = 1.5, l = 4.6;
        var base = M.mul(M.translate(c.x, (c.y || 0) + h / 2, c.z), M.rotY(c.heading || 0));
        drawMesh(cubeMesh, M.mul(base, M.scale(w, h, l)), { color: [0.2, 1, 0.6], emissive: 0.5, alpha: 0.16, noShadow: true });
      }
    } catch (e) { if (window.console) console.warn("boxes", e); }
  };

  /* ---- 53 / 54: axes at the origin and a grid on the floor ---------- */
  var axRow = row("gaxes");
  var axBox = document.createElement("input"); axBox.type = "checkbox"; axBox.id = "gaxesbox";
  var axLbl = document.createElement("label"); axLbl.textContent = "محاور + شبكة";
  axLbl.style.cssText = "font:12px system-ui;color:#cfe6ff";
  axRow.appendChild(axBox); axRow.appendChild(axLbl);
  var axesOn = false;
  axBox.addEventListener("change", function () { axesOn = axBox.checked; });
  var drawWorldAxes = drawWorld;
  drawWorld = function (t) {
    drawWorldAxes(t);
    if (!axesOn || mirrorPass || shadowPass) return;
    try {
      var k;
      for (k = -20; k <= 20; k += 2) {
        drawMesh(cubeMesh, M.mul(M.translate(k, 0.02, 0), M.scale(0.03, 0.01, 40)), { color: [0.25, 0.35, 0.45], noShadow: true });
        drawMesh(cubeMesh, M.mul(M.translate(0, 0.02, k), M.scale(40, 0.01, 0.03)), { color: [0.25, 0.35, 0.45], noShadow: true });
      }
      drawMesh(cubeMesh, M.mul(M.translate(2, 0.08, 0), M.scale(4, 0.05, 0.08)), { color: [1, 0.25, 0.25], emissive: 0.6, noShadow: true });
      drawMesh(cubeMesh, M.mul(M.translate(0, 2, 0), M.scale(0.08, 4, 0.08)), { color: [0.3, 1, 0.35], emissive: 0.6, noShadow: true });
      drawMesh(cubeMesh, M.mul(M.translate(0, 0.08, 2), M.scale(0.08, 0.05, 4)), { color: [0.35, 0.5, 1], emissive: 0.6, noShadow: true });
    } catch (e) { if (window.console) console.warn("axes", e); }
  };

  /* ---- 253: a seed box, so a run can be repeated -------------------- */
  var seedRow = row("gseed");
  var seedIn = document.createElement("input");
  seedIn.id = "gseedin"; seedIn.type = "number"; seedIn.value = (typeof seed !== "undefined" ? seed : 4242);
  seedIn.style.cssText = "width:88px;background:#0b1420;color:#cfe6ff;border:1px solid #24405e;border-radius:6px;padding:2px 4px;font:11px ui-monospace,monospace";
  var seedBtn = chip("بذرة", "gseedbtn");
  var seedOut = document.createElement("span"); seedOut.id = "gseedout"; seedOut.style.cssText = "font:11px ui-monospace;color:#9ad";
  seedRow.appendChild(seedIn); seedRow.appendChild(seedBtn); seedRow.appendChild(seedOut);
  seedBtn.addEventListener("click", function () {
    try {
      seed = Math.abs(parseInt(seedIn.value, 10)) || 4242;
      seedOut.textContent = "seed = " + seed;
      if (E.startSeed) E.startSeed(seed);
      toast("البذرة اتظبطت");
    } catch (e) { toast("مش قادر"); }
  });

  /* ---- one numeral system: Arabic-Indic digits inside Arabic lines ---- */
  var ARD = "0123456789";
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return ARD[+d]; }); }

  /* ---- 254 / 255: record the session, replay it ten times faster ---- */
  var recRow = row("grec");
  var recBtn = chip("سجّل", "grecbtn");
  var playBtn = chip("شغّل ×" + ar(10), "gplaybtn");
  var recOut = document.createElement("span"); recOut.id = "grecout"; recOut.style.cssText = "font:11px ui-monospace;color:#9ad";
  recRow.appendChild(recBtn); recRow.appendChild(playBtn); recRow.appendChild(recOut);
  var tape = [], recording = false, t0 = 0;
  recBtn.addEventListener("click", function () {
    recording = !recording;
    if (recording) { tape = []; t0 = Date.now(); }
    recBtn.textContent = recording ? "وقّف التسجيل" : "سجّل";
    recOut.textContent = recording ? "بنسجل…" : ar(tape.length) + " حدث";
  });
  setInterval(function () {
    if (!recording) return;
    var s = stats();
    tape.push({ t: Date.now() - t0, inside: s.inside, occ: s.occ, waiting: s.waiting, entered: s.entered, exited: s.exited });
    if (tape.length > 600) tape.shift();
    recOut.textContent = "بنسجل… " + ar(tape.length);
  }, 500);
  playBtn.addEventListener("click", function () {
    if (!tape.length) { toast("مفيش تسجيل"); return; }
    var i = 0;
    var timer = setInterval(function () {
      if (i >= tape.length) { clearInterval(timer); toast("خلص التشغيل"); return; }
      var e = tape[i++];
      recOut.textContent = "+" + (e.t / 1000).toFixed(1) + "s · جوّه " + e.inside + " · طابور " + e.waiting;
    }, 50);
  });

  E.spark = function () { return qHist.slice(); };
  E.tape = function () { return tape.slice(); };
  E.drawCalls = function () { return lastCalls; };
  E.types = function () { return typeLog.slice(); };
})();

/* ==========================================================================
   BATCH 14 - what the garage looks like when you stand in it: painted arrows,
   a no-entry sign, a FULL sign that lights up, a wall clock that follows the
   simulation, a poster, an extinguisher box, a drain grate, a cone that gets
   knocked down, a trolley, a patrol drone and a pedestrian.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof drawWorld !== "function" || typeof bays === "undefined") return;
  var E = window.garageExtras || (window.garageExtras = {});
  var drawWorldBase = drawWorld;

  /* ---- 324: one cone, knocked over once, then it stays down ---------- */
  var cone = { x: -6.5, z: 6.5, down: false, t: 0 };

  /* ---- 118: a pedestrian who walks toward the cars ------------------- */
  var ped = { on: true, t: 0, x: -18, z: 5.2 };

  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try {
      var i, k;

      /* ---- 315: arrows painted on the floor at the turns ------------ */
      var arrows = [[-14, 6.2, 0], [-8, 6.2, 0], [-2, 6.2, 0], [4, 6.2, 0], [10, 6.2, 0],
                    [12, 2.0, Math.PI / 2], [12, -2.0, Math.PI / 2], [8, -6.2, Math.PI], [2, -6.2, Math.PI], [-4, -6.2, Math.PI]];
      for (i = 0; i < arrows.length; i++) {
        var a = arrows[i], base = M.mul(M.translate(a[0], 0.03, a[1]), M.rotY(a[2]));
        drawMesh(cubeMesh, M.mul(base, M.scale(0.55, 0.02, 1.5)), { color: [0.85, 0.78, 0.2], emissive: 0.15, noShadow: true });
        drawMesh(cubeMesh, M.mul(M.mul(base, M.translate(0, 0.02, -0.95)), M.scale(1.0, 0.02, 0.55)), { color: [0.85, 0.78, 0.2], emissive: 0.15, noShadow: true });
      }

      /* ---- 316: a no-entry sign where the exit lane starts ---------- */
      drawMesh(cylY, M.mul(M.translate(EAST_X - 1.2, 1.5, EXIT_Z - 2.6), M.scale(0.06, 2.9, 0.06)), { color: [0.4, 0.42, 0.45] });
      drawMesh(cylX, M.mul(M.mul(M.translate(EAST_X - 1.2, 2.7, EXIT_Z - 2.6), M.rotY(Math.PI / 2)), M.scale(0.05, 1.0, 1.0)), { color: [0.75, 0.1, 0.12], emissive: 0.1 });
      drawMesh(cubeMesh, M.mul(M.translate(EAST_X - 1.16, 2.7, EXIT_Z - 2.6), M.scale(0.06, 0.22, 0.9)), { color: [0.95, 0.95, 0.95], emissive: 0.1, noShadow: true });

      /* ---- 318: the FULL sign at the gate, lit only when it is full -- */
      var s = stats(), full = s.free === 0;
      drawMesh(cubeMesh, M.mul(M.translate(GATE_X - 1.2, 3.6, ENTRY_Z - 1.0), M.scale(0.1, 0.9, 2.0)),
        { color: full ? [1, 0.25, 0.2] : [0.18, 0.2, 0.24], emissive: full ? 2.0 : 0.02, noShadow: true });
      if (full) drawHalo([GATE_X - 1.2, 3.6, ENTRY_Z - 1.0], 2.0, [1, 0.3, 0.25], 0.5);

      /* ---- 319: a wall clock that follows the simulation ------------- */
      var cx = 0, cz = 11.6, cy = 3.4;
      drawMesh(cylX, M.mul(M.mul(M.translate(cx, cy, cz), M.rotY(Math.PI / 2)), M.scale(0.08, 0.9, 0.9)), { color: [0.92, 0.92, 0.88] });
      var mins = (simClock || 0) / 60, hrs = mins / 60;
      var aH = -hrs * Math.PI * 2, aM = -mins * Math.PI * 2;
      drawMesh(cubeMesh, M.mul(M.mul(M.translate(cx, cy, cz + 0.06), M.rotX(aH)), M.scale(0.04, 0.5, 0.05)), { color: [0.1, 0.12, 0.15], noShadow: true });
      drawMesh(cubeMesh, M.mul(M.mul(M.translate(cx, cy, cz + 0.08), M.rotX(aM)), M.scale(0.03, 0.8, 0.04)), { color: [0.55, 0.12, 0.12], noShadow: true });

      /* ---- 320: a poster for a made-up brand ------------------------ */
      drawMesh(cubeMesh, M.mul(M.mul(M.translate(-17.5, 2.2, -3.0), M.rotY(Math.PI / 2)), M.scale(0.04, 2.2, 1.6)), { color: [0.9, 0.9, 0.9] });
      for (k = 0; k < 4; k++) {
        drawMesh(cubeMesh, M.mul(M.mul(M.translate(-17.4, 2.9 - k * 0.5, -3.0), M.rotY(Math.PI / 2)), M.scale(0.03, 0.34, 1.2)),
          { color: k === 0 ? [0.95, 0.75, 0.15] : [0.2, 0.45, 0.75], emissive: 0.25, noShadow: true });
      }

      /* ---- 321: an extinguisher box in the corner ------------------- */
      drawMesh(cubeMesh, M.mul(M.translate(17.4, 0.7, 9.6), M.scale(0.55, 1.4, 0.45)), { color: [0.72, 0.1, 0.1], emissive: 0.08 });
      drawMesh(cubeMesh, M.mul(M.translate(17.4, 1.45, 9.6), M.scale(0.62, 0.1, 0.52)), { color: [0.9, 0.9, 0.92] });

      /* ---- 322: a drain grate with a shine -------------------------- */
      drawMesh(cubeMesh, M.mul(M.translate(-1.35, 0.015, 4.4), M.scale(2.0, 0.02, 1.3)), { color: [0.12, 0.13, 0.15], spec: 1.6, noShadow: true });
      for (k = 0; k < 6; k++) {
        drawMesh(cubeMesh, M.mul(M.translate(-2 + k * 0.3, 0.03, 4.4), M.scale(0.12, 0.03, 1.1)), { color: [0.3, 0.32, 0.35], spec: 1.2, noShadow: true });
      }

      /* ---- 324: the cone, and it goes down when a car clips it ------ */
      if (!cone.down && typeof cars !== "undefined") {
        for (i = 0; i < cars.length; i++) {
          var cc = cars[i];
          if (cc.state !== "gone" && Math.abs(cc.x - cone.x) < 1.6 && Math.abs(cc.z - cone.z) < 1.6) { cone.down = true; cone.t = 0; break; }
        }
      }
      if (cone.down) {
        cone.t = Math.min(1, cone.t + 0.02);
        drawMesh(cubeMesh, M.mul(M.mul(M.translate(cone.x, 0.14, cone.z), M.rotX(1.5 * cone.t)), M.scale(0.34, 0.5, 0.34)), { color: [1, 0.45, 0.1] });
      } else {
        drawMesh(cubeMesh, M.mul(M.translate(cone.x, 0.26, cone.z), M.scale(0.34, 0.5, 0.34)), { color: [1, 0.45, 0.1] });
        drawMesh(cubeMesh, M.mul(M.translate(cone.x, 0.42, cone.z), M.scale(0.36, 0.08, 0.36)), { color: [0.95, 0.95, 0.95], noShadow: true });
      }

      /* ---- 325: a trolley left in the corner ------------------------ */
      drawMesh(cubeMesh, M.mul(M.translate(15.2, 0.55, -9.4), M.scale(0.8, 0.5, 0.55)), { color: [0.45, 0.5, 0.55], spec: 0.8 });
      drawMesh(cubeMesh, M.mul(M.mul(M.translate(15.2, 0.95, -9.4), M.rotZ(0.25)), M.scale(0.08, 0.9, 0.08)), { color: [0.5, 0.55, 0.6] });

      /* ---- 108: a patrol drone with a lamp, on a fixed route -------- */
      var ang = (t || 0) * 0.35;
      var dx = -6 + Math.cos(ang) * 11, dz = 1 + Math.sin(ang) * 7, dy = 6.2 + Math.sin(ang * 2) * 0.4;
      drawMesh(cubeMesh, M.mul(M.translate(dx, dy, dz), M.scale(0.9, 0.28, 0.9)), { color: [0.22, 0.24, 0.28] });
      drawMesh(sphereMesh, M.mul(M.translate(dx, dy - 0.22, dz), M.scale(0.16, 0.16, 0.16)), { color: [1, 0.95, 0.7], emissive: 2.4, noShadow: true });
      drawHalo([dx, dy - 0.3, dz], 1.6, [1, 0.95, 0.7], 0.45);

      /* ---- 118: the pedestrian walking toward the cars -------------- */
      if (ped.on) {
        ped.t += 0.006;
        if (ped.t > 1) ped.t = 0;
        var px = -18 + ped.t * 9, pz = 5.2 - Math.sin(ped.t * Math.PI) * 0.6;
        var bob = Math.abs(Math.sin(ped.t * 40)) * 0.06;
        drawMesh(cylY, M.mul(M.translate(px, 0.85 + bob, pz), M.scale(0.32, 1.1, 0.32)), { color: [0.3, 0.42, 0.6] });
        drawMesh(sphereMesh, M.mul(M.translate(px, 1.55 + bob, pz), M.scale(0.24, 0.24, 0.24)), { color: [0.85, 0.7, 0.58] });
      }
    } catch (e) { if (window.console) console.warn("batch14", e); }
  };

  E.cone = function () { return { down: cone.down }; };
  E.ped = function () { return { t: +ped.t.toFixed(2), on: ped.on }; };
})();

/* ==========================================================================
   BATCH 15 - a wet floor, rain splashes on the deck, a helper that shows where
   the lamps land, the matrix of the car you are watching, and a pass over the
   small-screen and keyboard details: haptics, a sheet for the rest of the
   buttons, a one-hand layout, a five-button strip, labels, focus rings, tab
   order, a keyboard route to the bay finder, and a panel that scrolls itself.
   ========================================================================== */
(function () {
  "use strict";
  var E = window.garageExtras || (window.garageExtras = {});
  var body = document.querySelector("#gsim .body");

  /* ---- 143 / 144 / 153: what the floor does in the rain -------------- */
  var drawWorldBase = drawWorld;
  var splash = [], lampSpots = [[-14, 6.4], [-6, 6.4], [2, 6.4], [10, 6.4], [-10, -6.4], [0, -6.4], [8, -6.4]];
  drawWorld = function (t) {
    drawWorldBase(t);
    if (mirrorPass || shadowPass) return;
    try {
      var wet = (typeof rainOn !== "undefined") ? rainOn : true;
      /* 143: a wet sheen on the deck while it rains */
      if (wet) {
        drawMesh(cubeMesh, M.mul(M.translate(0, 0.012, 0), M.scale(38, 0.01, 22)), { color: [0.06, 0.09, 0.13], spec: 2.4, shininess: 180, alpha: 0.35, noShadow: true });
      }
      /* 144: splashes: small rings that grow and fade */
      if (wet && Math.random() < 0.5) splash.push({ x: -18 + Math.random() * 36, z: -10 + Math.random() * 22, r: 0.05, a: 0.5 });
      var i, s2;
      for (i = splash.length - 1; i >= 0; i--) {
        s2 = splash[i];
        s2.r += 0.06; s2.a -= 0.02;
        if (s2.a <= 0) { splash.splice(i, 1); continue; }
        drawMesh(cubeMesh, M.mul(M.translate(s2.x, 0.03, s2.z), M.scale(s2.r, 0.01, s2.r)),
          { color: [0.55, 0.75, 0.95], emissive: 0.2, alpha: s2.a, noShadow: true });
      }
      /* 153: a light helper: a thin column under each lamp, on request */
      if (E.lampHelp && E.lampHelp()) {
        for (i = 0; i < lampSpots.length; i++) {
          drawMesh(cubeMesh, M.mul(M.translate(lampSpots[i][0], 2.6, lampSpots[i][1]), M.scale(0.06, 5.2, 0.06)),
            { color: [1, 0.9, 0.55], emissive: 0.9, alpha: 0.35, noShadow: true });
          drawMesh(cubeMesh, M.mul(M.translate(lampSpots[i][0], 0.04, lampSpots[i][1]), M.scale(2.6, 0.01, 2.6)),
            { color: [1, 0.9, 0.55], emissive: 0.3, alpha: 0.18, noShadow: true });
        }
      }
    } catch (e) { if (window.console) console.warn("batch15 draw", e); }
  };

  if (!body) return;

  function row(id, css) {
    var d = document.createElement("div");
    d.id = id;
    d.style.cssText = css || "display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:4px 0;font:12px system-ui,sans-serif;color:#cfe6ff";
    body.appendChild(d);
    return d;
  }
  function chip(text, id) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = text;
    if (id) b.id = id;
    return b;
  }

  /* ---- 153: the switch for the light helper ------------------------- */
  var lampRow = row("glamprow");
  var lampBtn = chip("أين تنزل الإضاءة", "glampbtn");
  lampRow.appendChild(lampBtn);
  var lampOn = false;
  lampBtn.addEventListener("click", function () {
    lampOn = !lampOn;
    lampBtn.setAttribute("aria-pressed", lampOn ? "true" : "false");
  });
  E.lampHelp = function () { return lampOn; };

  /* ---- 174: the matrix of the car you are watching ------------------ */
  var mRow = row("gfollowm", "font:11px/1.6 ui-monospace,monospace;color:#a9c6e2;margin:2px 0");
  setInterval(function () {
    try {
      var best = null, bd = 1e9, i, c, d;
      for (i = 0; i < cars.length; i++) {
        c = cars[i];
        if (c.state === "gone") continue;
        d = (c.x - camT[0]) * (c.x - camT[0]) + (c.z - camT[2]) * (c.z - camT[2]);
        if (d < bd) { bd = d; best = c; }
      }
      if (!best) { mRow.textContent = ""; return; }
      mRow.textContent = "#" + best.id + " T(" + best.x.toFixed(2) + ", " + (best.y || 0).toFixed(2) + ", " + best.z.toFixed(2) +
        ")  R(" + (best.heading || 0).toFixed(2) + ")  " + (best.state || "");
    } catch (e) {}
  }, 400);

  /* ---- 203: a haptic tick when a bay is found ----------------------- */
  var finder = document.getElementById("gnearest") || document.querySelector("#gsim input[placeholder*='B7']");
  if (finder) {
    finder.addEventListener("click", function () {
      if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) {} }
    });
  }

  /* ---- 216 / 217 / 218 / 221 / 205 / 206 / 212 / 214: the details --- */
  var css = document.createElement("style");
  css.id = "g-a11y-css";
  css.textContent =
    /* 217: a focus ring you can actually see on the dark theme */
    "#gsim .body .chip:focus-visible,#gsim .body button:focus-visible,#gsim .body input:focus-visible,#gsim .body select:focus-visible{outline:2px solid #7dd3fc!important;outline-offset:2px!important}" +
    /* 212: on a very small screen only five buttons stay out */
    "@media (max-width:380px){#gsim .body .chip:nth-of-type(n+6){display:none}}" +
    /* 214: the numbers panel scrolls inside itself on a small phone */
    "@media (max-width:600px){#glive,#gsim .body{max-height:52vh;overflow:auto;-webkit-overflow-scrolling:touch}}" +
    /* 206: a one-hand layout that moves the main buttons to the right */
    "html.g-onehand #gsim .body{align-items:flex-end;text-align:right}" +
    /* 205: the sheet that holds the rest of the buttons */
    "#gmore{position:fixed;left:0;right:0;bottom:0;z-index:70;background:rgba(8,14,22,.97);border-top:1px solid #24405e;padding:12px;display:none}" +
    "#gmore.on{display:block}" +
    "#gmore .chip{margin:3px}";
  document.head.appendChild(css);

  /* 216: every icon-only button gets a spoken label */
  var all = document.querySelectorAll("#gsim .body .chip, #gsim .body button");
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    if (!el.getAttribute("aria-label")) {
      var txt = (el.textContent || "").trim();
      if (txt.length <= 3) el.setAttribute("aria-label", "زر " + (txt || "إضافي"));
      else el.setAttribute("aria-label", txt);
    }
  }
  /* 218: the tab order follows the order of the panel */
  for (i = 0; i < all.length; i++) if (!all[i].hasAttribute("tabindex")) all[i].setAttribute("tabindex", String(i + 1));

  /* 221: a keyboard route to the bay finder */
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement && document.activeElement.tagName !== "INPUT") {
      var inp = document.querySelector("#gsim input[placeholder*='B7']");
      if (inp) { inp.focus(); e.preventDefault(); }
    }
  });

  /* 205: the rest of the buttons, in a sheet */
  var moreBtn = chip("المزيد", "gmorebtn");
  var oneBtn = chip("يد واحدة", "gonehand");
  var moreRow = row("gmoreRow");
  moreRow.appendChild(moreBtn); moreRow.appendChild(oneBtn);
  var sheet = document.createElement("div");
  sheet.id = "gmore";
  sheet.innerHTML = "<div style='font:12px system-ui;color:#9ad;margin-bottom:6px'>كل الأدوات</div>" +
    "<button class='chip' type='button' id='gsheetclose'>إغلاق</button>";
  document.body.appendChild(sheet);
  var clone = [];
  document.querySelectorAll("#gsim .body .chip").forEach(function (b) {
    if (b.id === "gmorebtn" || b.id === "gonehand") return;
    var c = document.createElement("button");
    c.type = "button"; c.className = "chip"; c.textContent = b.textContent;
    c.addEventListener("click", function () { b.click(); });
    sheet.appendChild(c); clone.push(c);
  });
  moreBtn.addEventListener("click", function () { sheet.classList.toggle("on"); });
  document.getElementById("gsheetclose").addEventListener("click", function () { sheet.classList.remove("on"); });
  oneBtn.addEventListener("click", function () {
    var on = document.documentElement.classList.toggle("g-onehand");
    oneBtn.setAttribute("aria-pressed", on ? "true" : "false");
  });

  E.sheetCount = function () { return clone.length; };
  E.splashes = function () { return splash.length; };
})();

/* ==========================================================================
   BATCH 16 - the guided demo: one idea at a time, a caption for each step, a
   next and a back that never leave the scene broken, a resume point, a
   presenter view with notes, a running timer, a checklist, and a print sheet.
   ========================================================================== */
(function () {
  "use strict";
  var E = window.garageExtras || (window.garageExtras = {});
  var body = document.querySelector("#gsim .body");
  if (!body) return;

  /* every step: what it says, what it changes, and the note for the presenter */
  var STEPS = [
    { t: "المشهد كامل", d: "ده كل حاجة شغالة مع بعض: أرضية ومباني وعربيات وظل ونور. الخطوات اللي جاية بتفكّه حتة حتة.",
      note: "ابدأ من هنا واسأل: إيه أول حاجة بنعملها عشان نرسم؟",
      on: function () { reset(); } },
    { t: "الإطار السلكي", d: "نفس المشهد بدون تعبئة: بنشوف المثلثات نفسها. كل مربع اتقسم قطر واحد فطلع مسطّحين.",
      note: "قوله: WebGL مابيرسمش إلا مثلثات.",
      on: function () { E.toggleView && E.toggleView("wire", true); } },
    { t: "النورمالز", d: "بدل اللون، كل بكسل بيوضّح اتجاه السطح. ده اللي بيحدد كل إضاءة بعد كده.",
      note: "الأخضر فوق، الأحمر يمين، الأزرق ناحية الكاميرا.",
      on: function () { E.toggleView && E.toggleView("wire", false); E.debugView && E.debugView("normals"); } },
    { t: "العمق", d: "قيمة العمق لكل بكسل: الغامق قريب. ده اللي بيخلي الحاجة القريبة تغطي البعيدة.",
      note: "لو العمق غلط، الحيطة اللي ورا تطلع قدام.",
      on: function () { E.debugView && E.debugView("depth"); } },
    { t: "التكستشر", d: "الصورة الخام للأرضية قبل أي إضاءة: إحنا بنقرأ أربع نقط حوالين كل بكسل ونخلطهم.",
      note: "دي عينة التكستشر (sampling).",
      on: function () { E.debugView && E.debugView("tex"); } },
    { t: "كاميرا منظور", d: "الخطوط المتوازية بتلتقي في نقطة. ده اللي بيخلي المشهد يبان له عمق.",
      note: "قارنها بالخطوة اللي بعدها.",
      on: function () { E.debugView && E.debugView(null); if (typeof cam !== "undefined") cam.ortho = false; } },
    { t: "كاميرا متوازية", d: "بدون منظور: نفس المشهد من فوق كأنه رسم هندسي. مفيدة للمقارنة والقياس.",
      note: "الـ ortho مش بتقسم على w.",
      on: function () { if (typeof cam !== "undefined") cam.ortho = true; } },
    { t: "البلووم", d: "الإضاءة القوية بتنساب حوالين نفسها. ده باس إضافي بعد الرسم الأساسي.",
      note: "طفيه وشوف الفرق.",
      on: function () { if (typeof cam !== "undefined") cam.ortho = false; E.setBloom && E.setBloom(2.4); } },
    { t: "الضباب", d: "كل ما البُعد يزيد اللون يقرب من لون الجو. بيدي إحساس بالمسافة.",
      note: "الضباب بيتحسب في الفيرتكس شيدر.",
      on: function () { E.setBloom && E.setBloom(1.15); E.setFog && E.setFog(3.2); } },
    { t: "الليل", d: "نفس المشهد بلون نور مختلف: الإضاءة هي اللي بتغيّر المزاج، مش الأشكال.",
      note: "اسأل: إيه اللي اتغيّر؟ اللون بس.",
      on: function () { E.setFog && E.setFog(1); E.dusk && E.dusk(); } }
  ];

  function reset() {
    try {
      E.toggleView && E.toggleView("wire", false);
      E.debugView && E.debugView(null);
      E.setBloom && E.setBloom(1.15);
      E.setFog && E.setFog(1);
      if (typeof cam !== "undefined") cam.ortho = false;
    } catch (e) {}
  }

  var wrap = document.createElement("div");
  wrap.id = "gguide";
  wrap.style.cssText = "margin:6px 0;padding:8px 10px;border:1px solid #24405e;border-radius:8px;background:rgba(10,18,28,.85);font:12px/1.6 system-ui,sans-serif;color:#cfe6ff";
  wrap.innerHTML =
    "<div style='display:flex;gap:6px;align-items:center;flex-wrap:wrap'>" +
    "<b id='gstepno'>خطوة 1 / 10</b><span id='gtimer' style='color:#9ad;font:11px ui-monospace'>00:00</span>" +
    "<button type='button' class='chip' id='gprev'>السابق</button>" +
    "<button type='button' class='chip' id='gnext'>التالي</button>" +
    "<button type='button' class='chip' id='gnotes'>ملاحظات المتكلم</button>" +
    "<button type='button' class='chip' id='gchecksheet'>ورقة التشيك</button>" +
    "</div>" +
    "<div id='gsteptitle' style='margin-top:6px;font-weight:700;color:#eaf4ff'></div>" +
    "<div id='gstepdesc'></div>" +
    "<div id='gstepnote' style='display:none;margin-top:6px;color:#9ad;font-size:11px'></div>" +
    "<div id='gcheck' style='display:none;margin-top:6px'></div>";
  body.insertBefore(wrap, body.firstChild);

  var no = 0, notesOn = false, started = Date.now(), tick = null;
  function two(n) { return (n < 10 ? "0" : "") + n; }
  function paint() {
    var s = STEPS[no];
    document.getElementById("gstepno").textContent = "خطوة " + String(no + 1).replace(/[0-9]/g, function (d) { return "0123456789"[+d]; }) + " من " + String(STEPS.length).replace(/[0-9]/g, function (d) { return "0123456789"[+d]; });
    document.getElementById("gsteptitle").textContent = s.t;
    document.getElementById("gstepdesc").textContent = s.d;
    var nt = document.getElementById("gstepnote");
    nt.textContent = s.note; nt.style.display = notesOn ? "block" : "none";
    try { localStorage.setItem("garage-guide-at", String(no)); } catch (e) {}
  }
  function go(n) {
    no = Math.max(0, Math.min(STEPS.length - 1, n));
    try { STEPS[no].on(); } catch (e) { if (window.console) console.warn("guide step", e); }
    paint();
  }
  document.getElementById("gnext").addEventListener("click", function () { go(no + 1); });
  document.getElementById("gprev").addEventListener("click", function () { go(no - 1); });
  document.getElementById("gnotes").addEventListener("click", function () {
    notesOn = !notesOn; paint();
  });
  document.getElementById("gchecksheet").addEventListener("click", function () {
    var box = document.getElementById("gcheck");
    if (box.style.display === "block") { box.style.display = "none"; return; }
    box.style.display = "block";
    box.innerHTML = STEPS.map(function (s, i) {
      return "<label style='display:block'><input type='checkbox' data-i='" + i + "'> " + (i + 1) + ". " + s.t + "</label>";
    }).join("") + "<button type='button' class='chip' id='gprint'>اطبع</button>";
    box.querySelectorAll("input[type=checkbox]").forEach(function (c) {
      c.checked = Number(c.getAttribute("data-i")) <= no;
    });
    document.getElementById("gprint").addEventListener("click", function () {
      var w = window.open("", "_blank");
      if (!w) return;
      w.document.write("<!doctype html><meta charset=utf-8><title>Demo sheet</title>" +
        "<style>body{font:14px/1.7 system-ui;margin:26px}td{padding:4px 8px;border-bottom:1px solid #ccc}</style>" +
        "<h1>City Garage - demo sheet</h1><table>" +
        STEPS.map(function (s, i) { return "<tr><td>" + (i + 1) + "</td><td><b>" + s.t + "</b><br>" + s.d + "<br><i>" + s.note + "</i></td></tr>"; }).join("") +
        "</table>");
      w.document.close(); w.focus(); w.print();
    });
  });
  tick = setInterval(function () {
    var s2 = Math.floor((Date.now() - started) / 1000);
    var el = document.getElementById("gtimer");
    if (el) el.textContent = two(Math.floor(s2 / 60)) + ":" + two(s2 % 60);
  }, 1000);

  /* ---- 293: pick up where the demo stopped -------------------------- */
  var saved = null;
  try { saved = localStorage.getItem("garage-guide-at"); } catch (e) {}
  go(saved === null ? 0 : parseInt(saved, 10) || 0);

  E.guide = {
    step: function () { return no + 1; },
    total: function () { return STEPS.length; },
    go: function (n) { go(n - 1); return no + 1; },
    next: function () { go(no + 1); return no + 1; },
    prev: function () { go(no - 1); return no + 1; },
    seconds: function () { return Math.floor((Date.now() - started) / 1000); },
    notes: function (on) { notesOn = !!on; paint(); return notesOn; }
  };
})();
