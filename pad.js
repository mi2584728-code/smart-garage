'use strict';
/* ==========================================================================
 City Garage - the phone keypad, grouped
 Loaded last. On a phone the thumb strip had grown into one flat run of
 thirty buttons added by five different files: the eight camera presets sat
 next to eight saved-view slots (empty ones reading "+", which looked like a
 broken number pad), the speed pair was split across a row boundary, and
 «وضع المناقشة» was a floating panel lying on top of the last cell.
 This file only runs when the window is narrow. It hides the saved-view
 slots, moves the defence button into the grid as a normal cell, and sorts
 everything into named groups with a label row before each one.
 ========================================================================== */
(function () {
  "use strict";

  var GROUPS = [
    { label: "التشغيل", match: /^(تسجيل|تشغيل|سواقة|تابع|مطر|إيقاف)$/ },
    { label: "الكاميرا", match: /^(مصفوفة|سينمائي|منظور|تلقائي)$/ },
    { label: "تحكم السرعة", match: /^(أبطأ|أسرع)$/ },
    { label: "المواضع", match: /^[١-٨]$/ },
    { label: "الأدوات", match: /^(عربية خارجة|فيديو|صورة|أرقام|جولة|انسخ الرابط|وضع المناقشة)$/ }
  ];

  function labelOf(b) {
    return (b.textContent || "").replace(/\s+/g, " ").trim();
  }

  function groupOf(text) {
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].match.test(text)) return i;
    return GROUPS.length; /* anything unknown goes last, still labelled */
  }

  /* tools a phone does not need: recording and export stay on desktop */
  var DESKTOP_ONLY = /^(تسجيل|تشغيل|فيديو|صورة|أرقام)$/;

  function arrange() {
    if (window.innerWidth >= 760) return;
    var strip = document.getElementById("mtouch");
    if (!strip) return;

    Array.prototype.forEach.call(strip.querySelectorAll(".mtbtn"), function (b) {
      if (DESKTOP_ONLY.test(labelOf(b))) b.style.display = "none";
    });

    /* the saved-view slots: eight more buttons that read as numbers or "+" */
    Array.prototype.forEach.call(strip.querySelectorAll(".mtbtn"), function (b) {
      if (b.hasAttribute("data-mview") || /^view \d+$/.test(b.getAttribute("aria-label") || "")) b.style.display = "none";
    });

    /* the defence button belongs in the grid, not on top of it */
    var defence = document.getElementById("gdefence");
    if (defence && defence.parentNode !== strip) {
      defence.classList.add("mtbtn");
      strip.appendChild(defence);
    }

    var buttons = Array.prototype.filter.call(strip.children, function (el) {
      return el.tagName === "BUTTON" && el.style.display !== "none";
    });
    if (!buttons.length) return;

    var buckets = GROUPS.map(function () { return []; });
    var extra = [];
    buttons.forEach(function (b) {
      var g = groupOf(labelOf(b));
      (g < GROUPS.length ? buckets[g] : extra).push(b);
    });

    /* idempotent: drop the labels we added last time, then re-append in order */
    Array.prototype.forEach.call(strip.querySelectorAll(".mtgroup"), function (l) { l.remove(); });

    GROUPS.forEach(function (g, i) {
      if (!buckets[i].length) return;
      var row = document.createElement("div");
      row.className = "mtgroup";
      row.textContent = g.label;
      strip.appendChild(row);
      buckets[i].forEach(function (b) { strip.appendChild(b); });
    });
    /* if it still overflows, the saved views go too, before anything that is
       actually shared from a phone */
    if (strip.scrollHeight > strip.clientHeight + 4) {
      buckets[3].forEach(function (b) { b.style.display = "none"; });
      buckets[3] = [];
      Array.prototype.forEach.call(strip.querySelectorAll(".mtgroup"), function (l) {
        if (l.textContent === "المواضع") l.remove();
      });
    }

    if (extra.length) {
      var last = document.createElement("div");
      last.className = "mtgroup";
      last.textContent = "كمان";
      strip.appendChild(last);
      extra.forEach(function (b) { strip.appendChild(b); });
    }
  }

  /* ---- one numeral system on a phone ----------------------------------
     The counters, the dock and the badges are written by several files, most
     of them with Latin digits, next to Arabic-Indic ones in the same line.
     Rather than chase every writer, the phone view rewrites the digits in
     those panels as they appear. Inputs and scripts are left alone. */
  var AR = "٠١٢٣٤٥٦٧٨٩";
  function toArabic(s) { return s.replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function convert(root) {
    if (!root) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var n;
    while ((n = walker.nextNode())) {
      var tag = n.parentNode && n.parentNode.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "INPUT" || tag === "TEXTAREA" || tag === "OPTION") continue;
      if (/[0-9]/.test(n.nodeValue)) n.nodeValue = toArabic(n.nodeValue);
    }
  }
  var watching = [];
  function watch(id) {
    var el = document.getElementById(id);
    if (!el || watching.indexOf(el) !== -1) return;
    watching.push(el);
    convert(el);
    new MutationObserver(function () { convert(el); })
      .observe(el, { childList: true, subtree: true, characterData: true });
  }
  function watchAll() {
    /* the counters panel is written through script.js's fmt(), so it needs no
       converter here: fixing text after the fact left Latin digits on screen
       for a frame. These three panels belong to the phone and are written by
       files that have no formatter of their own. */
    if (window.innerWidth >= 760) return;
    ["gsim", "mtouch", "gpad"].forEach(watch);
  }
  [0, 600, 1500, 3000].forEach(function (ms) { setTimeout(watchAll, ms); });

  [0, 400, 1200, 2600, 5000].forEach(function (ms) { setTimeout(arrange, ms); });
  window.addEventListener("resize", arrange);
})();
