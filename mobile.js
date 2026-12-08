/* ==========================================================================
   City Garage - phone and small-window layout
   Loaded after script.js. It adds a stylesheet and one small button, and it
   only changes anything when the window is narrow (under 760px) or short.
   The desktop layout is exactly as it was.
   ========================================================================== */
(function () {
  "use strict";

  var COMPACT = "(max-width: 759px), (max-height: 520px)";
  var compact = window.matchMedia(COMPACT);

  var css = `
#mhudbtn { display: none; }

@media (max-width: 759px), (max-height: 520px) {

  /* controls panel: the title bar, with the key list behind the toggle */
  #hud {
    top: 8px; left: 8px; right: 8px; padding: 9px 96px 9px 12px;
    font-size: 12px; z-index: 7;
  }
  #hud h1 { font-size: 15px; letter-spacing: 3px; margin: 0; }
  #hud h1 span { display: none; }
  #hud ul { display: none; margin-top: 8px; max-height: 38vh; overflow-y: auto; }
  #hud.open ul { display: block; }

  #mhudbtn {
    display: block; position: absolute; top: 7px; right: 8px;
    padding: 8px 12px; border-radius: 999px;
    font: 600 11px/1 "Segoe UI", Tahoma, Arial, sans-serif; letter-spacing: .5px;
    color: #d6ecff; background: rgba(24, 44, 84, .95);
    border: 1px solid rgba(96, 214, 255, .40); cursor: pointer;
  }
  #mhudbtn.on { color: #04121f; background: rgba(90, 210, 255, .92); }

  /* live status: a full-width card at the bottom, numbers kept large */
  #stats {
    top: auto; bottom: 8px; left: 8px; right: 8px; width: auto;
    max-height: 52vh; overflow-y: auto; padding: 10px 13px 9px;
  }
  #stats .big em { font-size: 30px; }
  #stats .row { font-size: 12px; }
  #stats .row b { font-size: 12px; }

  /* matrix inspector: under the title bar, never over the status card */
  #mpanel {
    top: 56px; left: 8px; right: 8px; width: auto;
    max-height: calc(100vh - 300px); overflow-y: auto;
  }

  #follow { top: auto; bottom: 62px; font-size: 10px; }
  #toast { bottom: auto; top: 58px; max-width: 90vw; white-space: normal; text-align: center; font-size: 12px; padding: 8px 14px; }
  #brand { display: none; }
}

/* a short window (a phone held sideways) has no room for a bottom card:
   the status card moves to the right edge and the panel keeps the left. */
@media (max-height: 520px) {
  #hud { right: 252px; }
  #stats { top: 56px; bottom: 8px; right: 8px; left: auto; width: 236px; max-height: none; }
  #mpanel { right: 252px; max-height: calc(100vh - 130px); }
  #toast { top: auto; bottom: 10px; }
  #follow { bottom: 8px; }
}
`;

  var style = document.createElement("style");
  style.id = "mobile-css";
  style.textContent = css;
  document.head.appendChild(style);

  var hud = document.getElementById("hud");
  if (!hud) return;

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

  function onChange() { if (!compact.matches) setHud(false); }
  if (compact.addEventListener) compact.addEventListener("change", onChange);
  else if (compact.addListener) compact.addListener(onChange);
})();
