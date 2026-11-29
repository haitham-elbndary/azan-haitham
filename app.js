/* مواقيت الصلاة — تطبيق ويب أصلي مكتوب لهيثم البنداري */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function read(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function stampOf(d) { return pad(d.getDate()) + '-' + pad(d.getMonth() + 1) + '-' + d.getFullYear(); }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function toMin(hm) { var p = hm.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function to12(hm) {
    var p = hm.split(':'), h = Number(p[0]), m = p[1];
    var suffix = h < 12 ? 'ص' : 'م';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + m + ' ' + suffix;
  }
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }

  /* ---------- cities ---------- */
  var METHOD_EG = 5; /* الهيئة المصرية العامة للمساحة */
  var METHOD_UQ = 4; /* أم القرى */
  var CITIES = [
    { n: 'القاهرة', lat: 30.0444, lng: 31.2357, m: METHOD_EG },
    { n: 'الجيزة', lat: 30.0131, lng: 31.2089, m: METHOD_EG },
    { n: 'الإسكندرية', lat: 31.2001, lng: 29.9187, m: METHOD_EG },
    { n: 'شبرا الخيمة', lat: 30.1286, lng: 31.2422, m: METHOD_EG },
    { n: 'بورسعيد', lat: 31.2653, lng: 32.3019, m: METHOD_EG },
    { n: 'السويس', lat: 29.9668, lng: 32.5498, m: METHOD_EG },
    { n: 'الإسماعيلية', lat: 30.5965, lng: 32.2715, m: METHOD_EG },
    { n: 'دمياط', lat: 31.4165, lng: 31.8133, m: METHOD_EG },
    { n: 'المنصورة', lat: 31.0409, lng: 31.3785, m: METHOD_EG },
    { n: 'طنطا', lat: 30.7865, lng: 31.0004, m: METHOD_EG },
    { n: 'الزقازيق', lat: 30.5877, lng: 31.5020, m: METHOD_EG },
    { n: 'دمنهور', lat: 31.0341, lng: 30.4682, m: METHOD_EG },
    { n: 'كفر الشيخ', lat: 31.1143, lng: 30.9400, m: METHOD_EG },
    { n: 'بنها', lat: 30.4591, lng: 31.1786, m: METHOD_EG },
    { n: 'الفيوم', lat: 29.3084, lng: 30.8428, m: METHOD_EG },
    { n: 'بني سويف', lat: 29.0661, lng: 31.0994, m: METHOD_EG },
    { n: 'المنيا', lat: 28.1099, lng: 30.7503, m: METHOD_EG },
    { n: 'أسيوط', lat: 27.1809, lng: 31.1837, m: METHOD_EG },
    { n: 'سوهاج', lat: 26.5560, lng: 31.6948, m: METHOD_EG },
    { n: 'قنا', lat: 26.1551, lng: 32.7160, m: METHOD_EG },
    { n: 'الأقصر', lat: 25.6872, lng: 32.6396, m: METHOD_EG },
    { n: 'أسوان', lat: 24.0889, lng: 32.8998, m: METHOD_EG },
    { n: 'الغردقة', lat: 27.2579, lng: 33.8116, m: METHOD_EG },
    { n: 'شرم الشيخ', lat: 27.9158, lng: 34.3299, m: METHOD_EG },
    { n: 'مرسى مطروح', lat: 31.3525, lng: 27.2373, m: METHOD_EG },
    { n: 'العريش', lat: 31.1320, lng: 33.8033, m: METHOD_EG },
    { n: 'الخارجة', lat: 25.4514, lng: 30.5464, m: METHOD_EG },
    { n: 'الرياض', lat: 24.7136, lng: 46.6753, m: METHOD_UQ },
    { n: 'جدة', lat: 21.4858, lng: 39.1925, m: METHOD_UQ },
    { n: 'مكة المكرمة', lat: 21.3891, lng: 39.8579, m: METHOD_UQ },
    { n: 'المدينة المنورة', lat: 24.5247, lng: 39.5692, m: METHOD_UQ }
  ];

  var PRAYERS = [
    { key: 'Fajr', name: 'الفجر', prayer: true },
    { key: 'Sunrise', name: 'الشروق', prayer: false },
    { key: 'Dhuhr', name: 'الظهر', prayer: true },
    { key: 'Asr', name: 'العصر', prayer: true },
    { key: 'Maghrib', name: 'المغرب', prayer: true },
    { key: 'Isha', name: 'العشاء', prayer: true }
  ];

  var state = {
    cityIdx: read('azan.city', 0),
    timings: null,      /* { Fajr: 'HH:MM', ... } for today */
    hijri: null,
    tomorrowFajr: null
  };
  if (!(state.cityIdx >= 0 && state.cityIdx < CITIES.length)) state.cityIdx = 0;

  /* ---------- city picker ---------- */
  var sel = $('city-select');
  CITIES.forEach(function (c, i) {
    var o = document.createElement('option');
    o.value = i; o.textContent = c.n;
    sel.appendChild(o);
  });
  sel.value = state.cityIdx;
  sel.addEventListener('change', function () {
    state.cityIdx = Number(sel.value);
    write('azan.city', state.cityIdx);
    loadTimings(true);
  });

  /* ---------- prayer times ---------- */
  function cleanTime(t) { return String(t).slice(0, 5); }

  function applyTimings(timings, hijri) {
    state.timings = {};
    Object.keys(timings).forEach(function (k) { state.timings[k] = cleanTime(timings[k]); });
    state.hijri = hijri || null;
    renderAll();
  }

  function loadTimings(force) {
    var city = CITIES[state.cityIdx];
    var cacheKey = 'azan.times.' + city.n + '.' + todayKey();
    var cached = read(cacheKey, null);
    if (cached && cached.timings && !force) {
      applyTimings(cached.timings, cached.hijri);
    }
    var d = new Date();
    var url = 'https://api.aladhan.com/v1/timings/' + stampOf(d) +
      '?latitude=' + city.lat + '&longitude=' + city.lng + '&method=' + city.m;
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var data = j && j.data;
      if (!data || !data.timings) throw new Error('bad payload');
      var hijri = data.date && data.date.hijri
        ? data.date.hijri.day + ' ' + data.date.hijri.month.ar + ' ' + data.date.hijri.year + ' هـ'
        : null;
      write(cacheKey, { timings: data.timings, hijri: hijri });
      applyTimings(data.timings, hijri);
      fetchTomorrowFajr(city);
    }).catch(function () {
      if (!state.timings && cached) applyTimings(cached.timings, cached.hijri);
      if (!state.timings) {
        $('hero-name').textContent = 'لا يوجد اتصال';
        $('hero-count').textContent = '--:--:--';
      }
    });
  }

  function fetchTomorrowFajr(city) {
    var t = new Date(); t.setDate(t.getDate() + 1);
    var key = 'azan.fajr.' + city.n + '.' + stampOf(t);
    var cached = read(key, null);
    if (cached) { state.tomorrowFajr = cached; return; }
    fetch('https://api.aladhan.com/v1/timings/' + stampOf(t) +
      '?latitude=' + city.lat + '&longitude=' + city.lng + '&method=' + city.m)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var f = j && j.data && j.data.timings && cleanTime(j.data.timings.Fajr);
        if (f) { state.tomorrowFajr = f; write(key, f); }
      }).catch(function () {});
  }

  /* ---------- rendering ---------- */
  var GREG_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

  function renderTodayLine() {
    var d = new Date();
    var g = DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + GREG_MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ' م';
    $('today-line').textContent = state.hijri ? state.hijri + ' — ' + g : g;
    $('friday-card').hidden = d.getDay() !== 5;
  }

  function nextPrayer() {
    if (!state.timings) return null;
    var now = nowMin();
    for (var i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i];
      if (!p.prayer) continue;
      if (toMin(state.timings[p.key]) > now) return { key: p.key, name: p.name, min: toMin(state.timings[p.key]), today: true };
    }
    if (state.tomorrowFajr) {
      return { key: 'Fajr', name: 'الفجر', min: toMin(state.tomorrowFajr) + 24 * 60, today: false };
    }
    return null;
  }

  function renderTimes() {
    var ul = $('times-list');
    ul.innerHTML = '';
    if (!state.timings) return;
    var np = nextPrayer();
    PRAYERS.forEach(function (p) {
      var li = document.createElement('li');
      if (!p.prayer) li.className = 'info';
      if (np && np.today && np.key === p.key) li.className = (li.className ? li.className + ' ' : '') + 'next';
      var n = document.createElement('span'); n.className = 'p-name'; n.textContent = p.name;
      var t = document.createElement('span'); t.className = 'p-time'; t.textContent = to12(state.timings[p.key]);
      li.appendChild(n); li.appendChild(t);
      ul.appendChild(li);
    });
    /* imsak / iftar */
    var imsak = toMin(state.timings.Fajr) - 10;
    $('imsak').textContent = to12(pad(Math.floor(imsak / 60) % 24) + ':' + pad(imsak % 60));
    $('iftar').textContent = to12(state.timings.Maghrib);
    $('fast-row').hidden = false;
  }

  function renderHero() {
    var np = nextPrayer();
    if (!np) return;
    $('hero-label').textContent = np.today ? 'الصلاة القادمة' : 'الصلاة القادمة (غدًا)';
    $('hero-name').textContent = np.name;
    var now = nowMin();
    var nowSec = new Date().getSeconds();
    var diff = np.min * 60 - (now * 60 + nowSec);
    if (diff < 0) diff = 0;
    var h = Math.floor(diff / 3600), m = Math.floor((diff % 3600) / 60), s = diff % 60;
    $('hero-count').textContent = pad(h) + ':' + pad(m) + ':' + pad(s);
    $('hero-time').textContent = 'الساعة ' + to12(state.timings[np.key] || state.tomorrowFajr);
  }

  function renderAll() {
    renderTodayLine();
    renderTimes();
    renderHero();
  }

  setInterval(function () { renderHero(); checkAzan(); }, 1000);
  setInterval(function () { renderTodayLine(); renderTimes(); }, 60 * 1000);

  /* ---------- adhan alert ---------- */
  var alertsOn = read('azan.alerts', false);
  var firedKey = read('azan.fired', '');

  function paintAlertToggle() {
    $('alert-toggle').setAttribute('aria-checked', alertsOn ? 'true' : 'false');
  }
  $('alert-toggle').addEventListener('click', function () {
    alertsOn = !alertsOn;
    write('azan.alerts', alertsOn);
    paintAlertToggle();
    if (alertsOn && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(function () {});
    }
  });
  paintAlertToggle();

  var audioCtx = null;
  function playChime() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var notes = [880, 1108.73, 1318.51, 1108.73, 880, 1318.51];
      var t0 = audioCtx.currentTime;
      notes.forEach(function (f, i) {
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.value = f;
        var start = t0 + i * 0.42;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.5, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(start); osc.stop(start + 0.45);
      });
    } catch (e) {}
  }
  $('alert-test').addEventListener('click', playChime);
  $('notif-ask').addEventListener('click', function () {
    if (!('Notification' in window)) { $('alert-hint').textContent = 'المتصفح ده مش بيدعم الإشعارات.'; return; }
    Notification.requestPermission().then(function (p) {
      $('alert-hint').textContent = p === 'granted'
        ? 'الإشعارات اتفعّلت. هيوصلك إشعار وقت كل صلاة.'
        : 'الإشعارات مش متفعلة، هيعتمد التنبيه على الصوت والصفحة المفتوحة.';
    }).catch(function () {});
  });

  function checkAzan() {
    if (!alertsOn || !state.timings) return;
    var now = nowMin();
    for (var i = 0; i < PRAYERS.length; i++) {
      var p = PRAYERS[i];
      if (!p.prayer) continue;
      if (toMin(state.timings[p.key]) === now) {
        var key = todayKey() + '.' + p.key;
        if (firedKey === key) return;
        firedKey = key; write('azan.fired', key);
        fireAzan(p.name);
        return;
      }
    }
  }

  function fireAzan(name) {
    playChime();
    if (navigator.vibrate) { try { navigator.vibrate([300, 120, 300]); } catch (e) {} }
    $('azan-banner-t').textContent = 'حان الآن وقت صلاة ' + name;
    $('azan-banner').hidden = false;
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('مواقيت الصلاة', {
          body: 'حان الآن وقت صلاة ' + name,
          icon: 'icons/icon-192.png',
          dir: 'rtl', lang: 'ar'
        });
      } catch (e) {}
    }
  }
  $('azan-banner-ok').addEventListener('click', function () { $('azan-banner').hidden = true; });

  /* ---------- qibla ---------- */
  var KAABA = { lat: 21.422487, lng: 39.826206 };
  var qiblaBearing = null;

  function bearingToKaaba(lat, lng) {
    var la = lat * Math.PI / 180, lo = lng * Math.PI / 180;
    var ka = KAABA.lat * Math.PI / 180, ko = KAABA.lng * Math.PI / 180;
    var dLo = ko - lo;
    var y = Math.sin(dLo);
    var x = Math.cos(la) * Math.tan(ka) - Math.sin(la) * Math.cos(dLo);
    var b = Math.atan2(y, x) * 180 / Math.PI;
    return (b + 360) % 360;
  }

  $('qibla-btn').addEventListener('click', function () {
    if (!navigator.geolocation) { $('qibla-text').textContent = 'المتصفح مش بيدعم تحديد الموقع.'; return; }
    $('qibla-text').textContent = 'جاري تحديد موقعك...';
    navigator.geolocation.getCurrentPosition(function (pos) {
      qiblaBearing = bearingToKaaba(pos.coords.latitude, pos.coords.longitude);
      $('qibla-dial').hidden = false;
      $('qibla-text').textContent = 'القبلة على ' + Math.round(qiblaBearing) + ' درجة من الشمال. وجّه تليفونك للشمال ولف مع السهم.';
      $('qibla-arrow').style.transform = 'rotate(' + qiblaBearing + 'deg)';
      $('compass-btn').hidden = false;
    }, function () {
      $('qibla-text').textContent = 'مش قادر أحدد موقعك. فعّل صلاحية الموقع وحاول تاني.';
    }, { timeout: 10000 });
  });

  function startCompass() {
    var handler = function (e) {
      if (qiblaBearing === null) return;
      var heading = null;
      if (typeof e.webkitCompassHeading === 'number') heading = e.webkitCompassHeading;
      else if (typeof e.alpha === 'number') heading = 360 - e.alpha;
      if (heading === null) return;
      $('qibla-arrow').style.transform = 'rotate(' + (qiblaBearing - heading) + 'deg)';
    };
    window.addEventListener('deviceorientationabsolute', handler, true);
    window.addEventListener('deviceorientation', handler, true);
    $('qibla-text').textContent = 'البوصلة شغالة. حرّك تليفونك على شكل رقم ٨ لو الأسهم مش مظبوطة.';
  }

  $('compass-btn').addEventListener('click', function () {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (p) {
        if (p === 'granted') startCompass();
        else $('qibla-text').textContent = 'صلاحية البوصلة مرفوضة. اعتمد على درجة القبلة من الشمال.';
      }).catch(function () {});
    } else {
      startCompass();
    }
  });

  /* ---------- tasbih ---------- */
  var PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'سبحان الله وبحمده'];
  var TASBIH_TARGET = 33;
  var tasbih = read('azan.tasbih.' + todayKey(), { phrase: 0, count: 0, total: 0 });

  function saveTasbih() { write('azan.tasbih.' + todayKey(), tasbih); }

  function renderTasbih() {
    var chips = $('tasbih-phrases');
    chips.innerHTML = '';
    PHRASES.forEach(function (ph, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = ph;
      if (i === tasbih.phrase) b.className = 'on';
      b.addEventListener('click', function () { tasbih.phrase = i; tasbih.count = 0; saveTasbih(); renderTasbih(); });
      chips.appendChild(b);
    });
    $('tasbih-count').textContent = tasbih.count;
    $('tasbih-target').textContent = 'من ' + TASBIH_TARGET;
    $('tasbih-today').textContent = 'النهارده: ' + tasbih.total;
  }

  $('tasbih-btn').addEventListener('click', function () {
    tasbih.count++; tasbih.total++;
    if (tasbih.count >= TASBIH_TARGET) {
      if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) {} }
      if (tasbih.phrase < PHRASES.length - 1) {
        tasbih.phrase++;
      }
      tasbih.count = 0;
    }
    saveTasbih(); renderTasbih();
  });
  $('tasbih-reset').addEventListener('click', function () {
    tasbih.count = 0; tasbih.total = 0;
    saveTasbih(); renderTasbih();
  });
  renderTasbih();

  /* ---------- adhkar ---------- */
  var ADHKAR = {
    morning: [
      { t: 'آية الكرسي: الله لا إله إلا هو الحي القيوم، لا تأخذه سنة ولا نوم...', c: 1 },
      { t: 'سورة الإخلاص والمعوذتين.', c: 3 },
      { t: 'أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.', c: 1 },
      { t: 'اللهم بك أصبحنا وبك أمسينا، وبك نحيا وبك نموت، وإليك النشور.', c: 1 },
      { t: 'سيد الاستغفار: اللهم أنت ربي لا إله إلا أنت، خلقتني وأنا عبدك...', c: 1 },
      { t: 'بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم.', c: 3 },
      { t: 'رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا.', c: 3 },
      { t: 'حسبي الله لا إله إلا هو، عليه توكلت وهو رب العرش العظيم.', c: 7 },
      { t: 'سبحان الله وبحمده.', c: 100 }
    ],
    evening: [
      { t: 'آية الكرسي: الله لا إله إلا هو الحي القيوم، لا تأخذه سنة ولا نوم...', c: 1 },
      { t: 'سورة الإخلاص والمعوذتين.', c: 3 },
      { t: 'أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.', c: 1 },
      { t: 'اللهم بك أمسينا وبك أصبحنا، وبك نحيا وبك نموت، وإليك المصير.', c: 1 },
      { t: 'سيد الاستغفار: اللهم أنت ربي لا إله إلا أنت، خلقتني وأنا عبدك...', c: 1 },
      { t: 'بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم.', c: 3 },
      { t: 'رضيت بالله ربًا، وبالإسلام دينًا، وبمحمد ﷺ نبيًا.', c: 3 },
      { t: 'أعوذ بكلمات الله التامات من شر ما خلق.', c: 3 },
      { t: 'حسبي الله لا إله إلا هو، عليه توكلت وهو رب العرش العظيم.', c: 7 },
      { t: 'سبحان الله وبحمده.', c: 100 }
    ]
  };
  var adhkarTab = (new Date().getHours() < 15) ? 'morning' : 'evening';
  var adhkarState = read('azan.adhkar.' + todayKey(), { morning: {}, evening: {} });

  function saveAdhkar() { write('azan.adhkar.' + todayKey(), adhkarState); }

  function renderAdhkar() {
    $('tab-morning').className = 'tab' + (adhkarTab === 'morning' ? ' on' : '');
    $('tab-evening').className = 'tab' + (adhkarTab === 'evening' ? ' on' : '');
    var list = ADHKAR[adhkarTab];
    var st = adhkarState[adhkarTab];
    var ul = $('adhkar-list');
    ul.innerHTML = '';
    var totalLeft = 0, totalAll = 0;
    list.forEach(function (dh, i) {
      var left = (typeof st[i] === 'number') ? st[i] : dh.c;
      totalLeft += left; totalAll += dh.c;
      var li = document.createElement('li');
      if (left === 0) li.className = 'done';
      var txt = document.createElement('p');
      txt.className = 'dhikr-text'; txt.textContent = dh.t;
      var cnt = document.createElement('span');
      cnt.className = 'dhikr-left';
      cnt.textContent = left === 0 ? 'تم ✓' : 'متبقي ' + left;
      li.appendChild(txt); li.appendChild(cnt);
      li.addEventListener('click', function () {
        if (left === 0) { st[i] = dh.c; }
        else { st[i] = left - 1; }
        saveAdhkar(); renderAdhkar();
      });
      ul.appendChild(li);
    });
    var donePct = totalAll ? Math.round((totalAll - totalLeft) / totalAll * 100) : 0;
    $('adhkar-bar').style.width = donePct + '%';
  }
  $('tab-morning').addEventListener('click', function () { adhkarTab = 'morning'; renderAdhkar(); });
  $('tab-evening').addEventListener('click', function () { adhkarTab = 'evening'; renderAdhkar(); });
  renderAdhkar();

  /* ---------- hadith of the day ---------- */
  var HADITHS = [
    'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى.',
    'لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه.',
    'من حسن إسلام المرء تركه ما لا يعنيه.',
    'المسلم من سلم المسلمون من لسانه ويده.',
    'الطهور شطر الإيمان.',
    'من كان يؤمن بالله واليوم الآخر فليقل خيرًا أو ليصمت.',
    'لا ضرر ولا ضرار.',
    'الكلمة الطيبة صدقة.',
    'خيركم من تعلّم القرآن وعلّمه.',
    'الدين النصيحة.'
  ];
  var dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
  $('hadith').innerHTML = 'قال رسول الله ﷺ: «' + HADITHS[dayOfYear % HADITHS.length] + '»<div class="hadith-src">يتغير كل يوم</div>';

  /* ---------- install ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    $('install-card').hidden = false;
  });
  var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var isStandalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (isIos && !isStandalone) {
    $('install-card').hidden = false;
    $('install-hint').textContent = 'على الايفون: افتح قائمة المشاركة في سفاري واختار "إضافة إلى الشاشة الرئيسية".';
    $('install-btn').hidden = true;
  }
  $('install-btn').addEventListener('click', function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.finally(function () { deferredPrompt = null; });
  });

  /* ---------- service worker ---------- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }

  /* ---------- go ---------- */
  renderTodayLine();
  loadTimings(false);
})();
