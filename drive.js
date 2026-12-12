/* ==========================================================================
   City Garage - the car you drive yourself
   Loaded after script.js and mobile.js. It adds one car, a driving pad for a
   thumb, and a chase camera. The autonomous cars, the barriers and the camera
   presets keep working exactly as before; this car just sits alongside them.

   Nothing in script.js is changed: this file wraps two of its functions
   (stepAll and drawWorld) so the player car is stepped and drawn with the rest
   of the scene.
   ========================================================================== */
(function () {
  "use strict";

  // where the car waits while nobody is driving it: on the shoulder beside the
  // entry road, clear of the lane the autonomous cars use
  var HOME = { x: -30, z: 13.4, heading: Math.PI / 2 };

  var CAR = {
    id: -1, type: CAR_TYPES.sedan, color: [0.10, 0.62, 0.95],
    x: HOME.x, y: 0, z: HOME.z, heading: HOME.heading,
    v: 0, steer: 0, spin: 0, pitch: 0, roll: 0, lights: 1,
    braking: false, rev: false, state: "player", a: 0
  };

  var driving = false, driveCam = false, gateForced = 0;   // gateForced: 0 auto, 1 open, -1 closed
  var keys = { up: false, down: false, left: false, right: false };

  // ------------------------------------------------------------------ height
  // The ramp is a helix: same angle comes round 1.5 times, so pick the branch
  // nearest the height the car is already at. The deck is sticky: once the car
  // is up there it stays up until it leaves the deck footprint.
  var TURNS = Math.abs(RAMP.sweep) / (2 * Math.PI);

  function rampHeight(x, z, curY) {
    var dx = x - RAMP.cx, dz = z - RAMP.cz;
    var r = Math.sqrt(dx * dx + dz * dz);
    if (Math.abs(r - RAMP.r) > RAMP.w / 2 + 0.9) return null;
    var a = Math.atan2(dz, dx);
    var u0 = (a - RAMP.a0) / (RAMP.dir * Math.abs(RAMP.sweep));
    u0 = u0 - Math.floor(u0);
    var best = null;
    for (var k = 0; k < 3; k++) {
      var u = u0 + k / TURNS;
      if (u > 1.0001) continue;
      var y = RAMP.y0 + (RAMP.y1 - RAMP.y0) * u;
      if (best === null || Math.abs(y - curY) < Math.abs(best - curY)) best = y;
    }
    return best;
  }

  function onDeck(x, z) {
    return x > GX0 - 1.5 && x < GX1 + 1.5 && z > DECK_Z0 - 1.5 && z < DECK_Z1 + 1.5;
  }

  function groundY(x, z, curY) {
    var ry = rampHeight(x, z, curY);
    if (ry !== null) return ry;
    if (curY > 3.4 && onDeck(x, z)) return DECK_Y;       // already up there
    return 0;
  }

  // ------------------------------------------------------------------ walls
  // The garage is solid: the four walls (with the two gate openings), the six
  // lamp masts down the middle and the lift shaft. Without this the car drove
  // straight through all of them, which is the other half of "everything clips
  // into everything else".
  var T = 0.35;                                     // wall thickness
  var WALLS = [
    { x0: GX0 - T, x1: GX0, z0: GZ0, z1: EXIT_Z - 1.7 },    // north of the exit opening
    { x0: GX0 - T, x1: GX0, z0: EXIT_Z + 1.7, z1: ENTRY_Z - 1.7 }, // between the two gates
    { x0: GX0 - T, x1: GX0, z0: ENTRY_Z + 1.7, z1: GZ1 },   // south of the entry opening
    { x0: GX1, x1: GX1 + T, z0: GZ0, z1: GZ1 },             // east wall
    { x0: GX0 - T, x1: GX1 + T, z0: GZ0 - T, z1: GZ0 },     // north wall
    { x0: GX0 - T, x1: GX1 + T, z0: GZ1, z1: GZ1 + T },     // south wall
    { x0: SHAFT.x0, x1: SHAFT.x1, z0: SHAFT.z0, z1: SHAFT.z1 } // the lift shaft
  ];
  for (var mi = 0; mi < MAST_X.length; mi++) {
    WALLS.push({ x0: MAST_X[mi] - 0.25, x1: MAST_X[mi] + 0.25, z0: -0.25, z1: 0.25 });
  }
  var GATE_GAP = { entry: ENTRY_Z, exit: EXIT_Z, half: 1.7 };

  // is a point inside the solid part of the garage?
  function solid(x, z) {
    for (var i = 0; i < WALLS.length; i++) {
      var w = WALLS[i];
      if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return true;
    }
    // a closed barrier shuts its opening
    if (x > GX0 - T - 0.6 && x < GX0 + 0.6) {
      for (var g = 0; g < gates.length; g++) {
        var gt = gates[g];
        if (Math.abs(z - gt.z) < GATE_GAP.half && gt.open < 0.55) return true;
      }
    }
    return false;
  }

  // the four corners of the car's footprint
  function corners(x, z, heading, out) {
    var sn = Math.sin(heading), cs = Math.cos(heading);
    var hl = CAR.type.len / 2, hw = CAR_W / 2;
    var pts = [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]];
    for (var i = 0; i < 4; i++) {
      out[i * 2] = x + sn * pts[i][0] + cs * pts[i][1];
      out[i * 2 + 1] = z + cs * pts[i][0] - sn * pts[i][1];
    }
    return out;
  }
  var cornerBuf = new Float64Array(8);

  function hitsWorld(x, z) {
    if (CAR.y > DECK_Y - 1.5) return false;         // up on the deck: the deck edge is open
    corners(x, z, CAR.heading, cornerBuf);
    for (var i = 0; i < 8; i += 2) if (solid(cornerBuf[i], cornerBuf[i + 1])) return true;
    return false;
  }

  // ---------------------------------------------------------------- stepping
  function stepPlayer(dt) {
    var throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    var steerIn = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
    var v0 = CAR.v;

    if (throttle > 0) CAR.v += 6.5 * dt;
    else if (throttle < 0) CAR.v -= (CAR.v > 0 ? 12.0 : 4.5) * dt;
    else CAR.v -= CAR.v * Math.min(1, dt * 1.6);
    CAR.v = Math.max(-4.5, Math.min(13.5, CAR.v));
    if (Math.abs(CAR.v) < 0.05) CAR.v = 0;

    var grip = Math.min(1, Math.abs(CAR.v) / 5.5);
    var turn = steerIn * 1.75 * grip * (CAR.v < 0 ? -1 : 1);
    CAR.heading += turn * dt;

    var px = CAR.x, pz = CAR.z;
    CAR.x += Math.sin(CAR.heading) * CAR.v * dt;
    CAR.z += Math.cos(CAR.heading) * CAR.v * dt;

    // the world edge
    CAR.x = Math.max(-60, Math.min(56, CAR.x));
    CAR.z = Math.max(-30, Math.min(34, CAR.z));

    // walls, masts and the lift shaft
    if (hitsWorld(CAR.x, CAR.z)) {
      CAR.x = px; CAR.z = pz;
      CAR.v = -CAR.v * 0.25;
    }

    // other cars: a real box test against each body, not a 3 m circle. The circle
    // let the nose of this car sink into the back of the car in front before it
    // reacted, which is the clipping you could see while driving.
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i];
      if (c.state === "gone") continue;
      if (Math.abs((c.y || 0) - CAR.y) > 2.5) continue;
      var dx = CAR.x - c.x, dz = CAR.z - c.z;
      if (dx * dx + dz * dz > 36) continue;
      if (obbOverlap(CAR, c)) {
        CAR.x = px; CAR.z = pz;
        CAR.v = -CAR.v * 0.22;
        break;
      }
    }

    // height follows the ramp, then the deck
    var target = groundY(CAR.x, CAR.z, CAR.y);
    CAR.y += Math.max(-8 * dt, Math.min(8 * dt, target - CAR.y));

    // the usual car cosmetics
    CAR.a += ((CAR.v - v0) / Math.max(dt, 1e-4) - CAR.a) * Math.min(1, dt * 6);
    CAR.braking = CAR.v < v0 - 0.01 || (throttle < 0 && CAR.v > 0.1);
    CAR.spin += CAR.v * dt / CAR.type.wr;
    CAR.pitch += ((-CAR.a * 0.012) - CAR.pitch) * Math.min(1, dt * 5);
    CAR.roll += ((Math.max(-0.05, Math.min(0.05, steerIn * CAR.v * 0.006))) - CAR.roll) * Math.min(1, dt * 5);
    CAR.steer += ((steerIn * 0.5) - CAR.steer) * Math.min(1, dt * 8);
    CAR.lights = 1;

    // the barriers: auto by default, or held open / shut while driving
    if (gateForced) {
      for (var g = 0; g < gates.length; g++) {
        var gate = gates[g];
        gate.target = gateForced > 0 ? 1 : 0;
        if (gateForced < 0) gate.timer = 0;
        gate.open += Math.max(-dt * 1.1, Math.min(dt * 1.1, gate.target - gate.open));
      }
    }

    // a chase camera that stays with the car
    if (driveCam) {
      cam.mode = "orbit"; cam.auto = false; cam.car = null;
      cam.target[0] = CAR.x; cam.target[1] = CAR.y + 1.1; cam.target[2] = CAR.z;
      cam.dist = Math.max(11, Math.min(18, cam.dist));
      cam.yaw += (-CAR.heading - Math.PI - cam.yaw) * Math.min(1, dt * 1.6);
      cam.pitch += (0.30 - cam.pitch) * Math.min(1, dt * 2.0);
    }
  }

  // ------------------------------------------------------------- wrap stepAll
  var _stepAll = stepAll;
  window.stepAll = function (dt) {
    _stepAll(dt);
    if (driving) stepPlayer(dt);
  };

  // ----------------------------------------------------------- wrap drawWorld
  var _drawWorld = drawWorld;
  window.drawWorld = function (t) {
    _drawWorld(t);
    drawCar(CAR);
  };

  // ----------------------------------------------------------------- the pad
  var css = `
#mdrivebtn { display: none; }
@media (max-width: 759px), (max-height: 520px) {
  #mdrivebtn { display: flex; }
}
#mpad {
  position: fixed; left: 0; right: 0; bottom: 0; height: 0; z-index: 12;
  display: none; pointer-events: none;
}
#mpad.on { display: block; }
#mpad .padbtn {
  position: fixed; pointer-events: auto;
  width: 62px; height: 62px; border-radius: 16px;
  font: 700 15px/1 "Segoe UI", Tahoma, Arial, sans-serif;
  color: #dff3ff; background: rgba(16, 32, 60, .92);
  border: 1px solid rgba(96, 214, 255, .45);
  box-shadow: 0 6px 20px rgba(0, 0, 0, .55);
  user-select: none; -webkit-user-select: none; touch-action: none;
}
#mpad .padbtn:active, #mpad .padbtn.down {
  background: rgba(70, 200, 255, .95); color: #04121f; border-color: #8ef3ff;
}
#mpad .padbtn.wide { width: 78px; height: 46px; border-radius: 12px; font-size: 12px; }
#mpad .p-up { left: 84px; bottom: 158px; }
#mpad .p-down { left: 84px; bottom: 88px; }
#mpad .p-left { left: 18px; bottom: 123px; }
#mpad .p-right { left: 150px; bottom: 123px; }
#mpad .p-gate { right: 10px; bottom: 158px; }
#mpad .p-cam { right: 10px; bottom: 108px; }
#mpad .p-off { right: 10px; bottom: 58px; }

/* while driving on a phone the status card and the tap row step aside so the
   pad has the screen to itself; Exit drive brings them back */
body.mdriving #stats, body.mdriving #mtouch, body.mdriving #mpanel { display: none !important; }
`;

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var pad = document.createElement("div");
  pad.id = "mpad";

  function padBtn(cls, text) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "padbtn " + cls;
    b.textContent = text;
    pad.appendChild(b);
    return b;
  }

  var bUp = padBtn("p-up", "\u25B2"), bDown = padBtn("p-down", "\u25BC"),
      bLeft = padBtn("p-left", "\u25C0"), bRight = padBtn("p-right", "\u25B6"),
      bGate = padBtn("p-gate wide", "Gate"), bCam = padBtn("p-cam wide", "Cam"),
      bOff = padBtn("p-off wide", "Exit drive");

  document.body.appendChild(pad);

  function hold(btn, key) {
    function down(e) { e.preventDefault(); keys[key] = true; btn.classList.add("down"); }
    function up(e) { if (e) e.preventDefault(); keys[key] = false; btn.classList.remove("down"); }
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", up);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }
  hold(bUp, "up"); hold(bDown, "down"); hold(bLeft, "left"); hold(bRight, "right");

  function setGate() {
    gateForced = gateForced === 1 ? -1 : 1;
    bGate.textContent = gateForced === 1 ? "Gate open" : "Gate shut";
    toast(gateForced === 1 ? "Barriers held open" : "Barriers held shut");
  }
  bGate.addEventListener("click", setGate);

  bCam.addEventListener("click", function () {
    driveCam = !driveCam;
    bCam.classList.toggle("down", driveCam);
    toast(driveCam ? "Chase camera" : "Free camera");
  });

  bOff.addEventListener("click", function () { setDriving(false); });

  function setDriving(on) {
    driving = on;
    // the traffic only sees this car while somebody is driving it; when it is
    // parked it goes back to the shoulder, out of every lane
    playerCar = on ? CAR : null;
    if (!on) {
      CAR.x = HOME.x; CAR.z = HOME.z; CAR.y = 0;
      CAR.heading = HOME.heading; CAR.v = 0; CAR.steer = 0; CAR.a = 0;
    }
    pad.classList.toggle("on", on);
    document.body.classList.toggle("mdriving", on);
    if (driveBtn) driveBtn.classList.toggle("on", on);
    var strip = document.getElementById("mtouch");
    if (strip) strip.style.display = on ? "none" : "";
    keys.up = keys.down = keys.left = keys.right = false;
    if (on) {
      driveCam = true;
      bCam.classList.add("down");
      // On a narrow screen the chase camera starts behind the car straight
      // away instead of swinging round from the old view, so the car is never
      // left half off the edge of a phone screen.
      if (window.innerWidth < 760) {
        cam.yaw = -CAR.heading - Math.PI;
        cam.pitch = 0.30;
        cam.dist = Math.max(11, Math.min(18, cam.dist));
      }
    }
    else { gateForced = 0; bGate.textContent = "Gate"; }
    toast(on ? "You are driving  ·  gate and camera on the right" : "Back to the simulation");
  }

  // the button that starts driving sits in the existing tap row
  var driveBtn = null;
  function addDriveButton() {
    var strip = document.getElementById("mtouch");
    if (!strip || driveBtn) return;
    driveBtn = document.createElement("button");
    driveBtn.id = "mdrivebtn";
    driveBtn.className = "mtbtn";
    driveBtn.type = "button";
    driveBtn.textContent = "Drive";
    driveBtn.addEventListener("click", function () { setDriving(!driving); });
    strip.insertBefore(driveBtn, strip.firstChild);
  }
  addDriveButton();
  setTimeout(addDriveButton, 400);

  // ------------------------------------------------------------------ keys
  window.addEventListener("keydown", function (e) {
    if (e.code === "ArrowUp" || e.code === "KeyW") { keys.up = true; }
    else if (e.code === "ArrowDown" || e.code === "KeyS") { keys.down = true; }
    else if (e.code === "ArrowLeft" || e.code === "KeyA") { keys.left = true; }
    else if (e.code === "ArrowRight" || e.code === "KeyD") { keys.right = true; }
    else if (e.code === "KeyJ") { setDriving(!driving); }
    else if (e.code === "KeyB") { setGate(); }
    if (driving && (e.code.indexOf("Arrow") === 0)) e.preventDefault();
  });
  window.addEventListener("keyup", function (e) {
    if (e.code === "ArrowUp" || e.code === "KeyW") keys.up = false;
    else if (e.code === "ArrowDown" || e.code === "KeyS") keys.down = false;
    else if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    else if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  });

  // a deterministic hook for screenshots: #drive=1 starts in the driving seat,
  // and &throttle=1 / &steer=1 hold a control down so a still frame shows motion
  if (location.hash.indexOf("drive=1") >= 0) {
    setDriving(true);
    if (location.hash.indexOf("throttle=1") >= 0) keys.up = true;
    if (location.hash.indexOf("steer=1") >= 0) keys.left = true;
  }
})();
