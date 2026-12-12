/* ==========================================================================
   City Garage - phone and small-window layout
   Loaded after script.js. It adds a stylesheet, one small button and a row of
   tap buttons, and it only changes anything when the window is narrow (under
   760px) or short. The desktop layout is exactly as it was.
   ========================================================================== */
(function () {
  "use strict";

  var COMPACT = "(max-width: 759px), (max-height: 520px)";
  var compact = window.matchMedia(COMPACT);

  var css = `
#mhudbtn, #mtouch { display: none; }

@media (max-width: 759px), (max-height: 520px) {

  /* controls panel: the title bar, with the key list behind the toggle */
  #hud {
    top: 8px; left: 8px; right: 8px; padding: 9px 96px 9px 12px;
    font-size: 12px; z-index: 7;
  }
  #hud h1 { font-size: 15px; letter-spacing: 3px; margin: 0; }
  #hud h1 span { display: none; }
  #hud ul { display: none; margin-top: 8px; max-height: 34vh; overflow-y: auto; }
  #hud.open ul { display: block; }

  #mhudbtn {
    display: block; position: absolute; top: 7px; right: 8px;
    padding: 8px 12px; border-radius: 999px;
    font: 600 11px/1 "Segoe UI", Tahoma, Arial, sans-serif; letter-spacing: .5px;
    color: #d6ecff; background: rgba(24, 44, 84, .95);
    border: 1px solid rgba(96, 214, 255, .40); cursor: pointer;
  }
  #mhudbtn.on { color: #04121f; background: rgba(90, 210, 255, .92); }

  /* live status: a full-width card above the tap row, numbers kept large */
  #stats {
    top: auto; bottom: 74px; left: 8px; right: 8px; width: auto;
    max-height: 42vh; overflow-y: auto; padding: 10px 13px 9px;
  }
  #stats .big em { font-size: 30px; }
  #stats .row { font-size: 12px; }
  #stats .row b { font-size: 12px; }

  /* matrix inspector: under the title bar, never over the status card */
  #mpanel {
    top: 56px; left: 8px; right: 8px; width: auto;
    max-height: calc(100vh - 330px); overflow-y: auto;
  }

  /* the keys the garage needs, as buttons a thumb can hit */
  #mtouch {
    display: flex; position: fixed; left: 8px; right: 8px; bottom: 8px;
    height: 46px; gap: 6px; z-index: 9;
    overflow-x: auto; overflow-y: hidden; -webkit-overflow-scrolling: touch;
    padding: 0;
  }
  #mtouch::-webkit-scrollbar { display: none; }
  .mtbtn {
    flex: 0 0 auto; min-width: 44px; height: 46px; padding: 0 11px;
    border-radius: 11px; cursor: pointer;
    font: 600 12px/1 "Segoe UI", Tahoma, Arial, sans-serif; white-space: nowrap;
    color: #d6ecff;
    background: linear-gradient(180deg, rgba(32, 58, 104, .97), rgba(18, 32, 62, .97));
    border: 1px solid rgba(96, 214, 255, .38);
    box-shadow: 0 3px 14px rgba(0, 0, 0, .5);
  }
  .mtbtn:active { background: rgba(70, 200, 255, .95); color: #04121f; border-color: #8ef3ff; }

  #follow { top: auto; bottom: 62px; font-size: 10px; }
  #toast { bottom: auto; top: 58px; max-width: 90vw; white-space: normal; text-align: center; font-size: 12px; padding: 8px 14px; }
  #brand { display: none; }
}

/* a short window (a phone held sideways) has no room for a bottom card:
   the status card moves to the right edge, the tap row keeps the left. */
@media (max-height: 520px) {
  /* the status card becomes a right-hand column and stops above the tap row,
     so the row and the card never share a band */
  #hud { right: 262px; }
  #stats {
    top: 56px; bottom: 84px; right: 8px; left: auto; width: 240px;
    max-height: none; overflow-y: auto; padding: 7px 11px 6px;
  }
  /* the tap row wraps into two rows here, so every button - presets 4 to 8
     included - is on screen instead of waiting behind a sideways swipe */
  #mtouch {
    flex-wrap: wrap; height: auto; max-height: none; overflow: visible;
    gap: 4px; bottom: 6px; left: 8px; right: 8px;
  }
  .mtbtn { flex: 0 0 auto; min-width: 46px; height: 34px; padding: 0 7px; font-size: 11px; }
  /* the two footer rows give up their space to the second row of buttons */
  #stats .row.small { display: none; }
  #stats .shead { padding-bottom: 5px; margin-bottom: 6px; }
  #stats .big { margin-bottom: 6px; }
  #stats .big div { padding: 4px 0 3px; }
  #stats .big em { font-size: 24px; }
  #stats .occ { margin-bottom: 6px; }
  #stats .row { font-size: 11px; margin: 1px 0; }
  #stats .row b { font-size: 11px; }
  #stats .row.small { margin-top: 4px; padding-top: 4px; }
  #mpanel { right: 262px; max-height: calc(100vh - 140px); }
  #toast { top: auto; bottom: 86px; }
  #follow { bottom: 86px; }
}

/* a phone held upright: the status card folds into two columns so it stops
   covering the middle of the garage, and the tap row wraps instead of running
   off the right edge. */
@media (max-width: 759px) and (orientation: portrait) {
  /* The card sits over the middle of the garage when it rides above the tap
     row, and the garage is the thing people came to see. So in portrait it is
     a slim strip under the title bar - free, occupied, the bar - and the
     counters unfold only when it is tapped. */
  #stats {
    top: 56px; bottom: auto; left: 8px; right: 8px; width: auto;
    max-height: none; padding: 7px 11px 8px; display: block;
  }
  #stats .shead { margin-bottom: 6px; padding-bottom: 6px; cursor: pointer; }
  #stats .shead::after { content: "▾"; margin-left: 7px; color: #6ee7ff; }
  #stats.open .shead::after { content: "▴"; }
  #stats .big { margin-bottom: 0; gap: 8px; }
  #stats .big div { padding: 3px 0 4px; }
  #stats .big em { font-size: 26px; }
  #stats .big i { font-size: 8px; }
  #stats .occ { margin-bottom: 0; }
  #stats .row { display: none; }
  #stats.open { max-height: 46vh; overflow-y: auto; }
  #stats.open .big { margin-bottom: 7px; }
  #stats.open .occ { margin-bottom: 8px; }
  #stats.open .row { display: flex; margin: 1px 0; }
  #stats.open .row.small { margin-top: 3px; padding-top: 3px; }
  /* The tap row carries 19 buttons: Drive, then the 18 keys. A wrapping flex
     row leaves the last button stretched across the whole width and squeezes
     the longest labels, so portrait uses a grid: five columns give rows of
     5, 5, 5 and 4, every button the same size. */
  #mtouch {
    display: grid; grid-template-columns: repeat(5, minmax(0, 1fr));
    height: auto; max-height: none; gap: 5px; bottom: 6px;
    overflow: visible; padding: 0;
  }
  .mtbtn { width: 100%; min-width: 0; height: 36px; padding: 0 4px; font-size: 10.5px; }
  #follow { bottom: 176px; }
  #toast { top: auto; bottom: 176px; }
}
`;

  var style = document.createElement("style");
  style.id = "mobile-css";
  style.textContent = css;
  document.head.appendChild(style);

  var hud = document.getElementById("hud");
  var canvas = document.getElementById("glcanvas");
  if (!hud) return;

  /* ---- the control list toggle ---- */
  var btn = document.createElement("button");
  btn.id = "mhudbtn";
  btn.type = "button";
  btn.textContent = "Controls";
  btn.setAttribute("aria-expanded", "false");
  hud.appendChild(btn);

  function setHud(open) {
    hud.classList.toggle("open", open);
    btn.classList.toggle("on", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.textContent = open ? "Hide controls" : "Controls";
  }

  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    setHud(!hud.classList.contains("open"));
  });

  /* ---- the tap row: each button presses the key the garage already listens
          for, so the phone drives exactly the same code as the keyboard ---- */
  var strip = document.createElement("div");
  strip.id = "mtouch";

  var acts = [
    ["Follow", "KeyF"], ["Rain", "KeyR"], ["Pause", "Space"], ["Matrix", "KeyM"],
    ["Cine", "KeyV"], ["Proj", "KeyP"], ["Car out", "KeyX"], ["Auto", "KeyO"],
    ["-", "Minus"], ["+", "Equal"],
    ["1", "Digit1"], ["2", "Digit2"], ["3", "Digit3"], ["4", "Digit4"],
    ["5", "Digit5"], ["6", "Digit6"], ["7", "Digit7"], ["8", "Digit8"]
  ];

  function press(code) {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: code, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { code: code, bubbles: true }));
  }

  acts.forEach(function (a) {
    var b = document.createElement("button");
    b.className = "mtbtn";
    b.type = "button";
    b.textContent = a[0];
    b.addEventListener("click", function () { press(a[1]); });
    strip.appendChild(b);
  });
  document.body.appendChild(strip);

  /* ---- the portrait status strip unfolds its counters when tapped ---- */
  var stats = document.getElementById("stats");
  if (stats) {
    stats.addEventListener("click", function () { stats.classList.toggle("open"); });
  }

  /* ---- one finger orbits, two fingers zoom ---- */
  if (canvas) {
    var last = null, pinch = null, mid = null;
    function spread(t) {
      var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }
    function middle(t) {
      return { x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 };
    }
    canvas.addEventListener("touchstart", function (e) {
      if (e.touches.length === 1) {
        last = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
      } else if (e.touches.length === 2) {
        last = null;
        pinch = spread(e.touches);
        /* two fingers also pan, the same way the right mouse button does on a
           desktop: a press with button 2, then the movement of the two fingers'
           midpoint */
        mid = middle(e.touches);
        canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 2 }));
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", function (e) {
      if (e.touches.length === 1 && last) {
        var t = e.touches[0];
        var dx = t.clientX - last.x, dy = t.clientY - last.y;
        last = { x: t.clientX, y: t.clientY };
        window.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, movementX: dx, movementY: dy }));
      } else if (e.touches.length === 2 && pinch) {
        var d = spread(e.touches);
        var m = middle(e.touches);
        if (mid) {
          window.dispatchEvent(new MouseEvent("mousemove", {
            bubbles: true,
            movementX: m.x - mid.x,
            movementY: m.y - mid.y
          }));
        }
        mid = m;
        canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: (pinch - d) * 3 }));
        pinch = d;
      }
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener("touchend", function (e) {
      if (e.touches.length === 0) {
        last = null;
        pinch = null;
        mid = null;
        window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      }
    }, { passive: true });
  }

  function onChange() { if (!compact.matches) setHud(false); }
  if (compact.addEventListener) compact.addEventListener("change", onChange);
  else if (compact.addListener) compact.addListener(onChange);
})();
