/* ==========================================================================
   City Garage - the overhead map
   A small plan view in the corner: the four rows of bays, which of them are
   free, reserved or taken, where the lift is, and every car on the floor with
   the one you are driving picked out in blue. It reads the same state the 3D
   scene draws, so the map is never out of step with the garage.

   Nothing in script.js is changed: this file only reads bays, cars, LIFT and
   playerCar, and paints its own canvas.
   ========================================================================== */
(function () {
  "use strict";
  if (typeof bays === "undefined" || typeof cars === "undefined" || typeof LIFT === "undefined") return;

  var css = `
#gmap {
  position: fixed; right: 16px; bottom: calc(var(--dock-h, 170px) + 14px);
  width: 238px; z-index: 5; padding: 8px 11px 10px;
  background: linear-gradient(160deg, rgba(12, 20, 44, .84), rgba(8, 12, 28, .74));
  border: 1px solid rgba(96, 214, 255, .28); border-radius: 14px;
  box-shadow: 0 10px 34px rgba(0, 0, 0, .55), inset 0 1px 0 rgba(140, 230, 255, .12);
  font-family: "Segoe UI", Tahoma, Arial, sans-serif; user-select: none;
}
#gmap .gmaphead {
  display: flex; justify-content: space-between; align-items: baseline;
  font: 600 9px/1 "Consolas", monospace; letter-spacing: 1.6px; color: #5d7fa8;
  text-transform: uppercase; padding-bottom: 7px;
}
#gmap .gmaphead b { color: #8ef3ff; font-weight: 600; letter-spacing: .6px; }
#gmap canvas { display: block; width: 216px; height: 158px; border-radius: 7px; }
/* the phone layouts have no room for it, and while you drive the pad has the
   screen to itself */
@media (max-width: 759px), (max-height: 520px) { #gmap { display: none; } }
body.mdriving #gmap, body.mhide #gmap { display: none; }
`;

  var style = document.createElement("style");
  style.id = "gmap-css";
  style.textContent = css;
  document.head.appendChild(style);

  var box = document.createElement("div");
  box.id = "gmap";
  box.innerHTML = '<div class="gmaphead"><span>Garage map</span><b id="gmapfree"></b></div>';
  var cv = document.createElement("canvas");
  box.appendChild(cv);
  document.body.appendChild(box);

  var ctx = cv.getContext("2d");
  var CW = 216, CH = 158, dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = CW * dpr; cv.height = CH * dpr;
  ctx.scale(dpr, dpr);

  // world rectangle the map covers, and the scale that fits it into the canvas
  var X0 = -25, X1 = 25, Z0 = -19, Z1 = 19;
  var S = Math.min(CW / (X1 - X0), CH / (Z1 - Z0));
  var OX = (CW - (X1 - X0) * S) / 2, OZ = (CH - (Z1 - Z0) * S) / 2;
  function px(x) { return OX + (x - X0) * S; }
  function pz(z) { return OZ + (z - Z0) * S; }

  function rect(x, z, w, d) { ctx.fillRect(px(x - w / 2), pz(z - d / 2), w * S, d * S); }

  var freeEl = document.getElementById("gmapfree");

  function draw() {
    ctx.clearRect(0, 0, CW, CH);

    // the floor plate, and the upper deck over its north half
    ctx.fillStyle = "rgba(18, 30, 56, .95)";
    ctx.fillRect(px(GX0), pz(GZ0), (GX1 - GX0) * S, (GZ1 - GZ0) * S);
    ctx.strokeStyle = "rgba(96, 214, 255, .38)";
    ctx.lineWidth = 1;
    ctx.strokeRect(px(GX0) + .5, pz(GZ0) + .5, (GX1 - GX0) * S - 1, (GZ1 - GZ0) * S - 1);
    // the upper deck sits over the north half: outline it, so the cars under it
    // stay readable on the map
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(140, 200, 255, .45)";
    ctx.strokeRect(px(GX0) + .5, pz(DECK_Z0) + .5, (GX1 - GX0) * S - 1, (DECK_Z1 - DECK_Z0) * S - 1);
    ctx.restore();
    ctx.fillStyle = "rgba(96, 214, 255, .05)";
    ctx.fillRect(px(GX0), pz(DECK_Z0), (GX1 - GX0) * S, (DECK_Z1 - DECK_Z0) * S);

    // the two driving lanes
    ctx.fillStyle = "rgba(120, 170, 220, .10)";
    ctx.fillRect(px(GX0), pz(-9.6), (GX1 - GX0) * S, 3.2 * S);
    ctx.fillRect(px(GX0), pz(6.4), (GX1 - GX0) * S, 3.2 * S);

    // bays: green free, amber reserved, red taken - the same colours as the
    // light strips on the floor of the 3D scene
    for (var i = 0; i < bays.length; i++) {
      var b = bays[i];
      var up = b.row.y > 0;
      if (b.state === 0) {
        ctx.fillStyle = up ? "rgba(40, 220, 140, .22)" : "rgba(40, 220, 140, .30)";
      } else if (b.state === 1) {
        ctx.fillStyle = "rgba(255, 180, 40, .55)";
      } else {
        ctx.fillStyle = up ? "rgba(255, 90, 90, .45)" : "rgba(255, 70, 70, .60)";
      }
      rect(b.x, b.zc, BAYW - 0.35, 4.6);
    }

    // the lift shaft, brighter while the platform is up
    ctx.fillStyle = LIFT.y > 0.3 ? "rgba(120, 235, 255, .95)" : "rgba(120, 235, 255, .35)";
    rect(LIFT.x, LIFT.z, 2.4, 3.0);

    // the barriers, open or shut
    ctx.strokeStyle = "rgba(255, 120, 120, .8)";
    ctx.lineWidth = 1.4;
    for (var g = 0; g < gates.length; g++) {
      var gt = gates[g];
      ctx.beginPath();
      ctx.moveTo(px(GATE_X), pz(gt.z - 1.6 * gt.open));
      ctx.lineTo(px(GATE_X), pz(gt.z + 1.6 * gt.open));
      ctx.stroke();
    }

    // the cars themselves
    var free = 0;
    for (var j = 0; j < bays.length; j++) if (bays[j].state === 0) free++;
    for (var k = 0; k < cars.length; k++) {
      var c = cars[k];
      if (c.state === "gone") continue;
      var up2 = (c.y || 0) > 1;
      ctx.save();
      ctx.translate(px(c.x), pz(c.z));
      ctx.rotate(Math.PI / 2 - c.heading);
      ctx.fillStyle = up2 ? "rgba(190, 220, 255, .55)" : "rgba(150, 205, 255, .80)";
      ctx.fillRect(-2.2 * S, -0.9 * S, 4.4 * S, 1.8 * S);
      ctx.restore();
    }

    // the car the visitor is driving
    if (typeof playerCar !== "undefined" && playerCar) {
      ctx.save();
      ctx.translate(px(playerCar.x), pz(playerCar.z));
      ctx.rotate(Math.PI / 2 - playerCar.heading);
      ctx.fillStyle = "rgba(90, 230, 255, 1)";
      ctx.shadowColor = "rgba(90, 230, 255, .9)";
      ctx.shadowBlur = 6;
      ctx.fillRect(-2.2 * S, -0.9 * S, 4.4 * S, 1.8 * S);
      ctx.restore();
    }

    if (freeEl) freeEl.textContent = free + " free";
    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
