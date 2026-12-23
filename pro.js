/* لوحة المشغّل — عشر أدوات على محاكاة الجراج. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('glcanvas');
  /* The extras are injected by script.js after this file has loaded, so a copy
     taken here is always the empty object: every number in the panel read "—"
     and the advance buttons did nothing because E.advance was never there.
     Read it when it is used instead. */
  var E = function () { return window.garageExtras || {}; };
  var open = false;

  function css() {
    var style = document.createElement('style');
    style.textContent = [
      '#gpro-btn { position: fixed; left: 14px; bottom: 56px; z-index: 60; font: 700 12px/1 Tahoma, Arial; padding: 10px 14px; border-radius: 12px; cursor: pointer; color: #eaf6ff; background: rgba(6, 18, 34, .88); border: 1px solid rgba(96, 214, 255, .4); }',
      '#gpro { position: fixed; inset: 0; z-index: 61; display: none; background: rgba(4, 10, 20, .84); padding: 4vh 12px; overflow: auto; }',
      '#gpro.on { display: block; }',
      '#gpro .panel { max-width: 780px; margin: 0 auto; background: #0a1628; color: #e9f4ff; border: 1px solid rgba(96,214,255,.28); border-radius: 18px; padding: 18px; font-family: Tahoma, Arial, sans-serif; }',
      '#gpro h2 { margin: 0 0 4px; font-size: 18px; color: #7fe6ff; }',
      '#gpro p.h { margin: 0 0 14px; font-size: 12.5px; color: #9db6cd; line-height: 1.7; }',
      '#gpro .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }',
      '#gpro .box { background: rgba(255,255,255,.04); border: 1px solid rgba(96,214,255,.16); border-radius: 12px; padding: 12px; }',
      '#gpro .box h3 { margin: 0 0 8px; font-size: 13px; color: #cfe9ff; }',
      '#gpro .row { display: flex; justify-content: space-between; font-size: 13px; padding: 3px 0; color: #c6dcee; }',
      '#gpro button.b { font: 700 12px/1 Tahoma, Arial; padding: 8px 10px; border-radius: 9px; cursor: pointer; color: #04121f; background: #7fe6ff; border: 0; margin: 3px 3px 0 0; }',
      '#gpro button.b.ghost { background: transparent; color: #7fe6ff; border: 1px solid rgba(127,230,255,.45); }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function numbers() {
    return [
      ['تذاكر صادرة', E().tickets ? E().tickets() : '—'],
      ['إجمالي التذاكر', E().ticketsTotal ? E().ticketsTotal() : '—'],
      ['إجمالي الرسوم', E().charge ? E().charge() : '—'],
      ['وقفات تردد', E().hesitations ? E().hesitations() : '—'],
      ['مسارات مسجلة', E().tracks ? E().tracks() : '—']
    ];
  }

  function numHtml() {
    return numbers().map(function (r) { return '<div class="row"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('');
  }

  function paint() {
    var box = $('gpro');
    box.innerHTML = '<div class="panel"><button class="b ghost" id="gp-close" style="float:left">إغلاق</button>' +
      '<h2>لوحة المشغّل</h2><p class="h">أرقام المحاكاة الحية وأدوات العرض: تسريع، تسجيل، صورة، وتصدير.</p>' +
      '<div class="grid">' +
      '<div class="box"><h3>أرقام حية</h3><div id="gp-nums">' + numHtml() + '</div></div>' +
      '<div class="box"><h3>تسريع المحاكاة</h3><p class="h">قدّم زمن المحاكاة بسرعة.</p><button class="b" id="gp-adv">+٣٠ ثانية</button><button class="b ghost" id="gp-adv2">+دقيقة</button></div>' +
      '<div class="box"><h3>تسجيل فيديو</h3><button class="b" id="gp-rec">ابدأ التسجيل</button></div>' +
      '<div class="box"><h3>صورة</h3><button class="b ghost" id="gp-shot">نزّل PNG</button></div>' +
      '<div class="box"><h3>أداء</h3><div class="row" id="gp-perf"><span>FPS</span><b>—</b></div></div>' +
      '<div class="box"><h3>الشاشة</h3><button class="b" id="gp-full">شاشة كاملة</button><button class="b ghost" id="gp-hide">وضع عرض</button></div>' +
      '<div class="box"><h3>تصدير</h3><button class="b ghost" id="gp-csv">نزّل CSV</button></div>' +
      '<div class="box"><h3>اختصارات</h3><p class="h">سحب للدوران · عجلة للتقريب · ١–٨ كاميرات · ? للمفاتيح</p></div>' +
      '</div></div>';

    $('gp-close').onclick = close;
    $('gp-adv').onclick = function () { if (E().advance) E().advance(30); paint(); };
    $('gp-adv2').onclick = function () { if (E().advance) E().advance(60); paint(); };
    $('gp-shot').onclick = function () {
      var a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'garage.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    $('gp-rec').onclick = function () {
      if (!canvas.captureStream || typeof MediaRecorder === 'undefined') { alert('المتصفح مش بيدعم التسجيل'); return; }
      var chunks = [];
      var recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
      recorder.ondataavailable = function (event) { if (event.data && event.data.size) chunks.push(event.data); };
      recorder.onstop = function () {
        var url = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
        var a = document.createElement('a');
        a.href = url;
        a.download = 'garage.webm';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      };
      recorder.start();
      $('gp-rec').textContent = 'إيقاف التسجيل';
      $('gp-rec').onclick = function () {
        if (recorder.state === 'recording') recorder.stop();
        $('gp-rec').textContent = 'ابدأ التسجيل';
      };
      /* The recording stops itself at thirty seconds, and the button has to say
         so: it used to keep reading "إيقاف التسجيل" over a recorder that had
         already stopped and saved the file. */
      setTimeout(function () {
        if (recorder.state === 'recording') recorder.stop();
        var button = $('gp-rec');
        if (button) button.textContent = 'ابدأ التسجيل';
      }, 30000);
    };
    $('gp-full').onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    };
    $('gp-hide').onclick = function () {
      close();
      Array.prototype.forEach.call(document.querySelectorAll('body > div, body > aside, body > header'), function (el) {
        if (el.id === 'gpro' || el.id === 'gpro-btn') return;
        el.style.visibility = el.style.visibility === 'hidden' ? '' : 'hidden';
      });
    };
    $('gp-csv').onclick = function () {
      var rows = [['البند', 'القيمة']].concat(numbers());
      var text = '\ufeff' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c) + '"'; }).join(','); }).join('\r\n');
      var url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
      var a = document.createElement('a');
      a.href = url;
      a.download = 'garage-numbers.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    };
    box.onclick = function (event) { if (event.target === box) close(); };

    /* One measuring loop per painted panel. paint() runs again every time a
       button rebuilds the panel, and each run used to leave its own loop
       behind, so ten presses of "advance" meant ten loops reading the canvas
       and rewriting the same two boxes. The token retires the old ones. */
    var frames = 0;
    var last = performance.now();
    var loop = (paint.loop || 0) + 1;
    paint.loop = loop;
    (function tick() {
      if (paint.loop !== loop) return;
      var now = performance.now();
      frames += 1;
      if (now - last > 800) {
        var perf = $('gp-perf');
        if (perf) perf.innerHTML = '<span>FPS</span><b>' + Math.round((frames * 1000) / (now - last)) + '</b>';
        var nums = $('gp-nums');
        if (nums) nums.innerHTML = numHtml();
        frames = 0;
        last = now;
      }
      if (open) requestAnimationFrame(tick);
    })();
  }

  function show() { open = true; paint(); $('gpro').classList.add('on'); }
  function close() { open = false; var box = $('gpro'); if (box) box.classList.remove('on'); }

  function boot() {
    if ($('gpro-btn')) return;
    css();
    var button = document.createElement('button');
    button.id = 'gpro-btn';
    button.type = 'button';
    button.textContent = 'لوحة المشغّل';
    button.onclick = show;
    document.body.appendChild(button);
    var panel = document.createElement('div');
    panel.id = 'gpro';
    document.body.appendChild(panel);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && open) close(); });
    if (new URLSearchParams(location.search).get('pro') === '1') setTimeout(show, 900);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
