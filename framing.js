/* ==========================================================================
   City Garage - the opening shot, framed for the screen it lands on
   The wide overview that suits a desktop leaves a phone looking at a band of
   empty road above the garage, with the status card sitting over the top of
   it. On a narrow screen the opening move ends closer and a little steeper,
   so the deck and its cars fill the frame instead. Desktop is untouched.
   Loaded after script.js; it only rewrites the intro's end pose.
   ========================================================================== */
(function () {
  "use strict";

  if (typeof INTRO === "undefined" || !INTRO.to) return;

  var PHONE = "(max-width: 759px)";

  /* the pose script.js already ends on, kept exactly as it is */
  var WIDE = { yaw: -0.75, pitch: 0.52, dist: 56, tx: -8, ty: 2, tz: 2 };

  /* phone: nearer and steeper, aimed at the deck rather than the road above */
  var TALL = { yaw: -0.90, pitch: 0.70, dist: 40, tx: -5, ty: 1.5, tz: 3 };

  function endPose() {
    try {
      return window.matchMedia(PHONE).matches ? TALL : WIDE;
    } catch (e) {
      return WIDE;
    }
  }

  INTRO.to = endPose();

  /* a phone turned sideways while the shot is still running follows the new
     shape instead of ending on a pose meant for the other one */
  addEventListener("resize", function () {
    if (INTRO.on) INTRO.to = endPose();
  }, { passive: true });
})();
