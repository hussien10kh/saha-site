/* =========================================================
   ساحة — طبقة أحداث Google Analytics 4 (js/analytics.js)
   ---------------------------------------------------------
   GA4 نفسه يُحمَّل من js/meta-pixel.js بعد موافقة الكوكيز فقط،
   ومعرّف القياس موجود هناك أصلاً (GA_MEASUREMENT_ID) — لا تكرّره هنا.
   هالملف مسؤول بس عن تحويل أفعال الزائر لأحداث GA4 واضحة:
     section_view / search / search_no_results
     sign_up / login
     ad_create_start|complete, place_create_start|complete,
     venue_create_start|complete (+ باقي أنواع ملعبك)
     booking_start / booking_complete / match_join
     view_item / contact_click
   القواعد:
   - ما بينبعت شي قبل موافقة صريحة على الكوكيز؛ الرفض بيرمي الطابور.
   - على localhost/file بيطبع بالكونسول بس (?analytics_debug=1 للإرسال الفعلي
     إذا كانت الموافقة ممنوحة).
   - ما منبعت اسم/بريد/هاتف/عنوان دقيق. كلمة بحث بتشبه بريد أو رقم
     هاتف بتنحذف من الحدث.
   - نجاح الإضافة/الحجز بينحسب من نقاط النجاح الموجودة أصلاً
     (SiteStats.event('post') بعد نجاح Supabase، وMalaabakAPI.book
     بعد ردّ القاعدة)، مو من ضغطة الزر.
   ========================================================= */
(function () {
  'use strict';
  if (window.SaahaAnalytics) return;

  var CONSENT_KEY = 'saaha:consent:v1';
  var isDev = location.search.indexOf('analytics_debug=1') === -1 &&
    (['localhost', '127.0.0.1', '0.0.0.0', ''].indexOf(location.hostname) !== -1 ||
     location.protocol === 'file:');

  function consentState() {
    try { return localStorage.getItem(CONSENT_KEY) || 'unset'; }
    catch (e) { return 'unset'; }
  }

  function section() {
    var p = location.pathname;
    if (p.indexOf('/malaab/') !== -1) return 'malaab';
    if (p.indexOf('/tourism/') !== -1) return 'tourism';
    if (/^\/(index\.html)?$/.test(p)) return 'home';
    return 'ads';
  }

  var ALLOWED = ['section', 'search_term', 'category', 'city', 'governorate',
    'method', 'kind', 'type', 'results_count', 'page_path'];
  function clean(params) {
    var out = {};
    Object.keys(params || {}).forEach(function (k) {
      if (ALLOWED.indexOf(k) === -1) return;
      var v = params[k];
      if (v === undefined || v === null || v === '') return;
      if (typeof v === 'string') {
        v = v.trim().slice(0, 100);
        if (!v) return;
        // كلمة بحث ممكن تكون بريد/هاتف كتبه الزائر بالغلط — ما منبعتها
        if (k === 'search_term' &&
            (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(v) || /^[+\d][\d\s-]{6,}$/.test(v))) return;
      }
      out[k] = v;
    });
    if (!out.section) out.section = section();
    return out;
  }

  var queue = [];
  var QUEUE_MAX = 25;
  var recent = {}; // منع تكرار نفس الحدث من مصدرين (Meta + SiteStats)
  function isDuplicate(name, params) {
    var key = name + '|' + (params.kind || params.type || params.method || '');
    var now = Date.now();
    if (recent[key] && now - recent[key] < 2000) return true;
    recent[key] = now;
    return false;
  }

  function send(name, params) {
    if (typeof window.gtag !== 'function') return false;
    window.gtag('event', name, params);
    return true;
  }

  function track(name, params) {
    try {
      var p = clean(params);
      if (isDuplicate(name, p)) return;
      if (isDev) { console.log('[SaahaAnalytics dev]', name, p); return; }
      var state = consentState();
      if (state === 'denied') return;
      if (state === 'granted' && send(name, p)) return;
      if (queue.length < QUEUE_MAX) queue.push({ name: name, params: p });
    } catch (e) { /* التحليلات ما لازم تكسر الصفحة أبداً */ }
  }

  document.addEventListener('metapixel:consent', function (e) {
    var state = e && e.detail && e.detail.state;
    if (state === 'denied') { queue.length = 0; return; }
    if (state !== 'granted' || isDev) return;
    // gtag بينعرّف بـmeta-pixel.js قبل إطلاق هالحدث، فالإرسال آمن هون
    queue.splice(0, queue.length).forEach(function (ev) { send(ev.name, ev.params); });
  });

  /* ---------- بحث بلا نتائج ----------
     بعد حدث بحث، منفحص حالة الفراغ الظاهرة فعلياً بالصفحة.
     كل قسم عنده علامته: ads=#emptyState، tourism=.c-empty،
     malaab=#noResults.show. التوقيع بيمنع تكرار نفس البحث. */
  var lastNoResults = '';
  function checkNoResults(ctx) {
    setTimeout(function () {
      try {
        var empty = false;
        var adsEmpty = document.getElementById('emptyState');
        if (adsEmpty && adsEmpty.style.display !== 'none' &&
            adsEmpty.offsetParent !== null) empty = true;
        if (document.querySelector('.c-empty')) empty = true;
        var malaabEmpty = document.querySelector('#noResults.show, .no-results.show');
        if (malaabEmpty) empty = true;
        if (!empty) return;
        var sig = JSON.stringify(ctx || {});
        if (sig === lastNoResults) return;
        lastNoResults = sig;
        track('search_no_results', Object.assign({}, ctx, { results_count: 0 }));
      } catch (e) {}
    }, 900);
  }

  function onSearch(ctx) {
    var p = {
      section: ctx.section || section(),
      search_term: ctx.query || ctx.search_term,
      category: ctx.category,
      city: ctx.city,
      governorate: ctx.governorate,
      type: ctx.type,
    };
    track('search', p);
    checkNoResults(p);
  }

  /* ---------- ربط المصادر الموجودة ---------- */
  function wrap(obj, method, handler) {
    if (!obj || typeof obj[method] !== 'function' || obj[method].__saahaWrapped) return;
    var original = obj[method];
    var wrapped = function () {
      try { handler.apply(null, arguments); } catch (e) {}
      return original.apply(this, arguments);
    };
    wrapped.__saahaWrapped = true;
    obj[method] = wrapped;
  }

  var KIND_EVENT = {
    ad: 'ad', place: 'place', venue: 'venue', academy: 'academy',
    coach: 'coach', talent: 'talent', match: 'match',
    training: 'training', event: 'event',
  };
  function kindPrefix(kind) { return KIND_EVENT[kind] || 'content'; }

  function wire() {
    // Meta Pixel: بحث + مشاهدة محتوى + تواصل (الإضافة/التسجيل من SiteStats
    // حتى ما يتكرروا، لأنهم بينادوا من نفس نقطة النجاح)
    if (window.MetaPixel) {
      wrap(window.MetaPixel, 'search', function (ctx) { onSearch(ctx || {}); });
      wrap(window.MetaPixel, 'viewContent', function (ctx) {
        ctx = ctx || {};
        track('view_item', {
          section: ctx.section, category: ctx.category,
          city: ctx.city, governorate: ctx.governorate, type: ctx.type,
        });
      });
    }
    // إحصائيات داخلية: تسجيل/دخول/نشر ناجح + خطوات النماذج والتواصل
    if (window.SiteStats) {
      wrap(window.SiteStats, 'event', function (type, meta) {
        meta = meta || {};
        if (type === 'signup') track('sign_up', { method: meta.method });
        else if (type === 'login') track('login', { method: meta.method });
        else if (type === 'post') {
          track(kindPrefix(meta.kind) + '_create_complete',
            { kind: meta.kind, category: meta.category, city: meta.city });
        }
      });
      wrap(window.SiteStats, 'step', function (name, meta) {
        meta = meta || {};
        if (name === 'form_start') {
          track(kindPrefix(meta.kind) + '_create_start', { kind: meta.kind });
        } else if (name === 'form_submit') {
          track(kindPrefix(meta.kind) + '_create_submit', { kind: meta.kind });
        } else if (name === 'contact') {
          track('contact_click', {
            method: meta.method, category: meta.category,
            city: meta.city, governorate: meta.governorate, type: meta.kind,
          });
        }
      });
    }
    // ملعبك: الحجز/الانضمام بينحسبوا بعد نجاح الكتابة بـSupabase
    if (window.MalaabakAPI && typeof window.MalaabakAPI.book === 'function' &&
        !window.MalaabakAPI.book.__saahaWrapped) {
      var originalBook = window.MalaabakAPI.book;
      var wrappedBook = function (targetType, targetId, note) {
        var isMatch = targetType === 'match';
        track(isMatch ? 'match_join_start' : 'booking_start', { type: targetType });
        return originalBook.apply(this, arguments).then(function (data) {
          track(isMatch ? 'match_join' : 'booking_complete', { type: targetType });
          return data;
        });
      };
      wrappedBook.__saahaWrapped = true;
      window.MalaabakAPI.book = wrappedBook;
    }
  }

  wire();

  // زيارة القسم + بحث جاي من الرابط (مثلاً من الرئيسية) ما مرّ بـMetaPixel.search
  track('section_view', { page_path: location.pathname });
  try {
    var qs = new URLSearchParams(location.search);
    var q = qs.get('q');
    if (section() === 'tourism' && q) {
      onSearch({ query: q, governorate: qs.get('gov') || undefined, type: 'place' });
    } else if (section() === 'ads' && (q || qs.get('cat') || qs.get('city'))) {
      // بحث الإعلانات الأولي بينطلق من سكربت الصفحة قبل ما يوصل هالملف
      onSearch({
        query: q || undefined, category: qs.get('cat') || undefined,
        city: qs.get('city') || undefined, type: 'ad',
      });
    }
  } catch (e) {}

  window.SaahaAnalytics = { track: track, section: section };
})();
