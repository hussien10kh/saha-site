/* =========================================================
   ساحة — اقتراحات وشكاوى (عزل الأقسام 2026-12-31، طلب حسين)
   كل قسم لحال بكلاس صريح على body: saaha-sec-home (الرئيسية) /
   saaha-sec-ads (الإعلانات) / saaha-sec-tourism (السياحة) /
   saaha-sec-malaab (الملاعب)، والكلاسات القديمة باقية للتوافق.
   الزر العائم بالسياحة والملاعب فقط يسارًا؛ الرئيسية من الـnav
   العلوية، والإعلانات بلا عائم: زرها بالهيدر جنب «أضف إعلانك»
   بينه وبين زر الداكن/الفاتح (ads-header-feedback) وبالفوتر تحت
   عمود «حمّل تطبيق ساحة/تثبيت التطبيق» (ads-footer-feedback).
   يفتح نموذجًا بلا تسجيل دخول. يُحمَّل بعد supabase-client.js
   (يعتمد على sb العام). الإرسال لجدول feedback — انظر feedback.sql.
   ملاحظة: هذا ملف .txt لأن كتابة .js على كمبيوتر حسين محجوبة؛
   يُنسخ محتواه إلى js/feedback.js عند الرفع.
   ========================================================= */
(function(){
  if(window.__saahaFeedback) return;
  window.__saahaFeedback = true;

  var MAX_PER_HOUR = 3;           // حد إزعاج بسيط من نفس الجهاز
  var KEY = 'saaha_feedback_times';
  /* جذر الموقع نسبة للصفحة الحالية (السياحة/الملاعب مجلدات فرعية) */
  var BASE = /(\/home\/|\/ads\/|\/tourism\/|\/malaab\/)/.test(location.pathname) ? '../' : ''; /* home/ads مجلدات فرعية بعد النقل، والرابط العام بلا مجلد بيضل BASE فاضي */
  /* كلاس القسم الصريح لعزل كل قسم لحال (زر/شريط/فوتر)،
     والكلاس القديم يبقى للتوافق ولا يُنقص شيء موجود */
  /* التصنيف بالمسار صراحةً فقط — لا افتراضيًا للإعلانات:
     الإعلانات هي ads/* أو /ads.html أو /listing.html أو /add-ad.html
     حصرًا، فلا يتسرب الشريط السفلي وزرا اقتراح الهيدر/الفوتر لصفحات
     home الفرعية ولا account/login/404 وغيرها (تُصنَّف home).
     وزر «الرئيسية» بالشريط يبقى بصفحة الإعلانات (تحت). */
  var PATH = location.pathname;
  var IS_TOURISM = /(^|\/)tourism(\/|$)/.test(PATH);
  var IS_MALAAB = /(^|\/)malaab(\/|$)/.test(PATH);
  var IS_ADS_PATH = /(^|\/)ads(\/|$)/.test(PATH)
                 || /(^|\/)(ads|listing|add-ad)\.html$/.test(PATH);
  var SEC_NAME = IS_TOURISM ? 'tourism'
               : IS_MALAAB ? 'malaab'
               : IS_ADS_PATH ? 'ads' : 'home';
  var SEC = 'saaha-sec-' + SEC_NAME;      /* saaha-sec-home/ads/tourism/malaab */
  var LEGACY = 'saaha-' + SEC_NAME;       /* saaha-home/ads/tourism/malaab */
  var IS_ADS = SEC_NAME === 'ads';
  /* محدد الأقسام الأربعة صراحة لقواعد الشريط والنموذج المشتركة الشكل */
  var ALLSEC = ':is(body.saaha-sec-home,body.saaha-sec-ads,body.saaha-sec-tourism,body.saaha-sec-malaab) ';
  /* إزالة أي كلاس قسم صريح خاطئ مكتوب بالـHTML (كان saaha-sec-ads
     على صفحات home الفرعية وaccount/login/404) حتى لا يبقى تسرب
     بالـCSS، ثم إضافة كلاس القسم الصحيح وحده. الكلاس القديم
     (saaha-*) يُضاف للتوافق ولا يُحذف حتى لا ينقص تنسيق موجود. */
  var ALL_SEC_CLASSES = ['saaha-sec-home','saaha-sec-ads','saaha-sec-tourism','saaha-sec-malaab'];
  function applySecClass(el){
    if(!el) return;
    ALL_SEC_CLASSES.forEach(function(c){ if(c !== SEC) el.classList.remove(c); });
    el.classList.add(SEC);
    el.classList.add(LEGACY);
  }
  applySecClass(document.documentElement);
  applySecClass(document.body);
  document.addEventListener('DOMContentLoaded', function(){
    applySecClass(document.body);
  });

  function sectionOf(){
    return SEC_NAME; /* نفس تصنيف المسار الصريح فوق — مصدر واحد */
  }
  function recentTimes(){
    try{
      var now = Date.now();
      return (JSON.parse(localStorage.getItem(KEY) || '[]'))
        .filter(function(t){ return now - t < 3600000; });
    }catch(e){ return []; }
  }

  var style = document.createElement('style');
  style.textContent =
    /* متغيرات كل قسم لحال بكلاسه الصريح */
    'body.saaha-sec-home,body.saaha-sec-ads{--saaha-fb:#24344d;--saaha-fb-dark:#182333;--saaha-bar:#24344d;--saaha-bar-dark:#182333;}' +
    'body.saaha-sec-tourism{--saaha-fb:#0f766e;--saaha-fb-dark:#0b5a54;--saaha-bar:#0f766e;--saaha-bar-dark:#0b5a54;}' +
    'body.saaha-sec-malaab{--saaha-fb:#177245;--saaha-fb-dark:#0f5a35;--saaha-bar:#14532d;--saaha-bar-dark:#0b3d20;}' +
    /* خط ساحة الموجود بملفات المشروع */
    "@font-face{font-family:'AlwiSahafa';src:url('" + BASE + "fonts/Elgharib-AlwiSahafa.ttf') format('truetype');font-display:swap;}" +
    /* الزر العائم الثابت: سياحة هنا، والملاعب بقاعدتها تحت
       (عائم fixed أسفل الشاشة، قرار حسين الأخير 2026-12-31). */
    'body.saaha-sec-tourism #saahaFbBtn{position:fixed !important;left:16px !important;right:auto !important;' +
    'inset-inline-start:auto !important;bottom:16px !important;z-index:9985;display:inline-flex;' +
    'flex-direction:row;align-items:center;gap:8px;background:var(--saaha-fb) !important;color:#fff;' +
    'border:none;border-radius:999px;padding:10px 16px;cursor:pointer;' +
    "font-family:'AlwiSahafa',inherit;font-size:14px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.28);}" +
    ':is(body.saaha-sec-tourism,body.saaha-sec-malaab) #saahaFbBtn:hover{background:var(--saaha-fb-dark) !important;}' +
    ':is(body.saaha-sec-home,body.saaha-sec-ads) #saahaFbBtn{display:none !important;}' +
    '@media (max-width:800px){body.saaha-sec-tourism #saahaFbBtn{left:14px !important;bottom:14px !important;}}' +
    '@media (max-width:720px){body.saaha-sec-tourism #saahaFbBtn{bottom:calc(14px + env(safe-area-inset-bottom)) !important;}}' +
    '@media (max-width:500px){body.saaha-sec-tourism #saahaFbBtn{left:10px !important;padding:9px 13px;font-size:13px;}}' +
    '@media (max-width:400px){body.saaha-sec-tourism #saahaFbBtn{left:8px !important;' +
    'bottom:calc(10px + env(safe-area-inset-bottom)) !important;font-size:12px;}}' +
    /* ملاعب فقط — قرار حسين الأخير 2026-12-31 مساءً: الزر عائم
       fixed أسفل الشاشة مرتفع من تحت، يظل أسفلها مع التمرير،
       يسارًا ببعد تفاعلي ضبطه حسين max(24px,(89vw-1100px)/2)، على 1198 يأخذ حد 24.
       يشمل رئيسية الملاعب وكل صفحاتها. جوال: فوق الشريط السفلي. */
    'body.saaha-sec-malaab #saahaFbBtn{position:fixed !important;' +
    'left:max(24px, calc((89vw - 1100px) / 2)) !important;right:auto !important;' +
    'inset-inline-start:auto !important;bottom:16px !important;top:auto !important;' +
    'z-index:9985;display:inline-flex !important;' +
    'flex-direction:row;align-items:center;gap:8px;background:var(--saaha-fb) !important;color:#fff;' +
    'border:none;border-radius:999px;padding:10px 16px;cursor:pointer;white-space:nowrap;' +
    "font-family:'AlwiSahafa',inherit;font-size:14px;font-weight:700;box-shadow:0 4px 16px rgba(0,0,0,.28);}" +
    '@media (max-width:720px){body.saaha-sec-malaab #saahaFbBtn{bottom:calc(14px + env(safe-area-inset-bottom)) !important;}}' +
    '@media (max-width:500px){body.saaha-sec-malaab #saahaFbBtn{padding:9px 13px;font-size:13px;}}' +
    '@media (max-width:400px){body.saaha-sec-malaab #saahaFbBtn{bottom:calc(10px + env(safe-area-inset-bottom)) !important;font-size:12px;}}' +
    /* سياحة فقط: clamp الخط واليسار (نفس bottom-bar.css) مقيدة بقسمها وحدها */
    'body.saaha-sec-tourism #saahaFbBtn{font-size:clamp(9px,.78vw,13px) !important;left:clamp(24px,3.9vw,72px) !important;}' +
    /* زر الإعلانات بالهيدر (إعلانات فقط) بلون حسين #023108 */
    'body.saaha-sec-ads .ads-header-feedback{display:inline-flex;flex-direction:row;align-items:center;gap:8px;' +
    'background:#023108;color:#fff;border:none;border-radius:999px;padding:8px 14px;cursor:pointer;' +
    "font-family:'AlwiSahafa',inherit;font-size:14px;font-weight:700;box-shadow:0 3px 12px rgba(0,0,0,.20);white-space:nowrap;}" +
    'body.saaha-sec-ads .ads-header-feedback:hover{background:#182333;}' +
    '@media (max-width:720px){body.saaha-sec-ads .ads-header-feedback{padding:7px 10px;font-size:12px;}}' +
    '@media (max-width:400px){body.saaha-sec-ads .ads-header-feedback{padding:6px 8px;font-size:11px;}}' +
    /* زر الإعلانات بالفوتر (إعلانات فقط): خلفيته من أيقونات التواصل بالفوتر */
    'body.saaha-sec-ads .ads-footer-feedback{display:inline-flex;flex-direction:row;align-items:center;justify-content:center;gap:8px;' +
    'width:100%;margin-top:8px;background:var(--footer-light,#233866);color:#fff;border:none;border-radius:10px;' +
    "padding:9px 12px;cursor:pointer;font-family:'AlwiSahafa',inherit;font-size:13px;font-weight:700;white-space:nowrap;}" +
    'body.saaha-sec-ads .ads-footer-feedback:hover{background:var(--footer-lighter,#324a7e);}' +
    ALLSEC + '#saahaFbOverlay{position:fixed;inset:0;z-index:9991;background:rgba(10,15,40,.5);' +
    'display:none;align-items:center;justify-content:center;padding:16px;}' +
    ALLSEC + '#saahaFbOverlay.open{display:flex;}' +
    ALLSEC + '#saahaFbBox{background:#fff;color:#16213e;border-radius:16px;max-width:420px;width:100%;' +
    'padding:20px;box-sizing:border-box;direction:rtl;font:inherit;}' +
    ALLSEC + '#saahaFbBox h3{margin:0 0 4px;font-size:18px;}' +
    ALLSEC + '#saahaFbBox p{margin:0 0 14px;color:#5b6b8c;font-size:13.5px;line-height:1.7;}' +
    ALLSEC + '#saahaFbClose{float:left;background:none;border:none;font-size:22px;line-height:1;' +
    'cursor:pointer;color:#5b6b8c;padding:2px 6px;}' +
    ALLSEC + '.saahaFbTypes{display:flex;gap:6px;margin-bottom:12px;}' +
    ALLSEC + '.saahaFbType{flex:1;border:1.5px solid #d7def0;background:#fff;border-radius:10px;' +
    'padding:9px 4px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;color:#16213e;}' +
    ALLSEC + '.saahaFbType.active{background:var(--saaha-fb);border-color:var(--saaha-fb);color:#fff;}' +
    ALLSEC + '#saahaFbBox textarea,' + ALLSEC + '#saahaFbBox input{width:100%;box-sizing:border-box;border:1.5px solid #d7def0;' +
    'border-radius:10px;padding:10px 12px;font:inherit;font-size:14.5px;margin-bottom:10px;' +
    'direction:rtl;background:#fff;color:#16213e;}' +
    ALLSEC + '#saahaFbBox textarea{min-height:110px;resize:vertical;}' +
    ALLSEC + '#saahaFbSend{width:100%;background:var(--saaha-fb);color:#fff;border:none;border-radius:10px;' +
    'padding:12px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;}' +
    ALLSEC + '#saahaFbSend:disabled{opacity:.55;cursor:default;}' +
    ALLSEC + '#saahaFbMsg{font-size:13.5px;margin-top:10px;line-height:1.7;display:none;}' +
    /* ===== الشريط السفلي للجوال — قيم حسين المعتمدة 2026-12-31 =====
       أيقونة 22، ارتفاع 59، خط 14، رفع الوسط 24، زوايا علوية 10/10،
       فراغ 8، أيقونة الإضافة إزاحة 18 وحجم 63% من قاعدة 35 (=22)،
       الشريط #24344d والخلفية الغامقة #182333، خط AlwiSahafa. */
    ALLSEC + '#saahaBottomBar{display:none;}' +
    '@media (max-width:720px){' +
      /* تحكم ارتفاع زر أضف إعلانك: --ads-add-top زيادة تنزّل ونقصان ترفع، ثابت لا يتغير مع العرض */
      'body.saaha-sec-ads{--ads-add-top:-8px;--ads-bar-h:clamp(50px,calc(40px + 4.167vw),70px);padding-bottom:calc(var(--ads-bar-h) + env(safe-area-inset-bottom));}' +
      ALLSEC + '.mobile-nav{display:none !important;}' +
      ALLSEC + '.mnav-popup{z-index:9985;bottom:calc(59px + 18px);}' +
      ALLSEC + '#saahaBottomBar{display:flex;position:fixed;bottom:0;right:0;left:0;z-index:9980;' +
        'height:calc(var(--ads-bar-h,70px) + env(safe-area-inset-bottom));padding:0 8px env(safe-area-inset-bottom);' +
        'gap:8px;align-items:center;direction:rtl;background:var(--saaha-bar);' +
        'border-radius:10px 10px 0 0;box-shadow:0 -5px 18px rgba(24,35,51,.28);' +
        "font-family:'AlwiSahafa',inherit;}" +
      ALLSEC + '#saahaBottomBar .sbb-item{flex:1 1 0;min-width:0;height:44px;display:flex;align-items:center;justify-content:space-evenly;' +
        'gap:8px;background:none;border:none;border-radius:18px;color:#fff;cursor:pointer;' +
        'text-decoration:none;padding:0 4px;transition:flex .25s ease,background .25s ease;' +
        '-webkit-tap-highlight-color:transparent;}' +
      /* حسابي وإشعاراتي: الكلام من الطرف اليمين عكس الحالي، الرئيسية واقتراح كما هما */
      'body.saaha-sec-ads #saahaBottomBar .sbb-item[data-act="bell"],' +
      'body.saaha-sec-ads #saahaBottomBar .sbb-item[data-act="user"]{flex-direction:row-reverse;}' +
      /* مسافة الأيقونة والكلام عن جسم الخلفية بالإعلانات: center وgap صغير ونشط أضيق، لا space-evenly */
      'body.saaha-sec-ads #saahaBottomBar .sbb-item:not(.sbb-add){justify-content:center;gap:6px;padding:0 10px;height:clamp(36px,calc(32px + 1.667vw),44px);}' +
      'body.saaha-sec-ads #saahaBottomBar .sbb-item.active:not(.sbb-add){flex:1.4 1 0;}' +
      'body.saaha-sec-ads #saahaBottomBar .sbb-add{gap:2px;}' +
      ALLSEC + '#saahaBottomBar .sbb-item img{width:clamp(18px,calc(16px + 1.667vw),28px);height:clamp(20px,calc(18px + 1.944vw),32px);flex:0 0 auto;filter:invert(1);transition:transform .25s ease;}' +
      ALLSEC + '#saahaBottomBar .sbb-label{font-size:clamp(11px,calc(10px + .556vw),14px);line-height:1;white-space:nowrap;max-width:0;opacity:0;overflow:hidden;' +
        'transition:max-width .25s ease,opacity .2s ease;}' +
      ALLSEC + '#saahaBottomBar .sbb-item.active{flex:1.7 1 0;background:var(--saaha-bar-dark);}' +
      ALLSEC + '#saahaBottomBar .sbb-item.active .sbb-label{max-width:90px;opacity:1;}' +
      ALLSEC + '#saahaBottomBar .sbb-add.active{background:none;}' +
      ALLSEC + '#saahaBottomBar .sbb-add{flex:1.15 1 0;flex-direction:column;gap:2px;height:var(--ads-bar-h,70px);align-self:flex-start;position:relative;justify-content:flex-end;padding-bottom:4px;}' +
      ALLSEC + '#saahaBottomBar .sbb-add-circle{position:absolute;top:var(--ads-add-top,-8px);left:50%;transform:translateX(-50%);margin:0;width:clamp(38px,calc(32px + 2.222vw),48px);height:clamp(38px,calc(32px + 2.222vw),48px);border-radius:25%;background:var(--saaha-bar-dark);' +
        'border:3px solid var(--saaha-bar);display:flex;align-items:center;justify-content:center;' +
        'box-shadow:0 10px 22px rgba(0,0,0,.45),0 4px 8px rgba(0,0,0,.35);}' +
      ALLSEC + '#saahaBottomBar .sbb-add-circle img{width:clamp(18px,calc(16px + 1.667vw),28px);height:clamp(20px,calc(18px + 1.944vw),32px);transform:translateY(0);}' +
      ALLSEC + '#saahaBottomBar .sbb-add .sbb-label{max-width:none;opacity:1;font-size:clamp(11px,calc(10px + .556vw),14px);margin-top:0;}' +
    '}' +
    '@media (max-width:500px){' +
      ALLSEC + '#saahaBottomBar{padding:0 4px env(safe-area-inset-bottom);gap:4px;}' +
      ALLSEC + '#saahaBottomBar .sbb-item:not(.sbb-add){gap:6px;}}' +
    '@media (max-width:400px){' + 
      ALLSEC + '#saahaBottomBar .sbb-item.active .sbb-label{max-width:74px;}}' +
    /* حارس أخير: الشريط وزرا اقتراح الهيدر/الفوتر بالإعلانات فقط فعلًا */
    'html body:is(.saaha-sec-home,.saaha-sec-tourism,.saaha-sec-malaab) #saahaBottomBar{display:none !important;}' +
    'html body:not(.saaha-sec-ads) .ads-header-feedback,' +
    'html body:not(.saaha-sec-ads) .ads-footer-feedback{display:none !important;}';
  document.head.appendChild(style);

  /* الزر العائم يُنشأ للسياحة والملاعب فقط — لا رئيسية ولا إعلانات */
  var btn = null;
  if(SEC_NAME === 'tourism' || SEC_NAME === 'malaab'){
    btn = document.createElement('button');
    btn.id = 'saahaFbBtn';
    btn.type = 'button';
    btn.textContent = 'اقتراح أو شكوى';
    btn.setAttribute('aria-label', 'اقتراح أو شكوى');
    btn.addEventListener('click', function(){ open(); });
  }

  var overlay = document.createElement('div');
  overlay.id = 'saahaFbOverlay';
  overlay.innerHTML =
    '<div id="saahaFbBox" role="dialog" aria-modal="true" aria-label="اقتراح أو شكوى">' +
      '<button id="saahaFbClose" type="button" aria-label="إغلاق">×</button>' +
      '<h3>اقتراح أو شكوى</h3>' +
      '<p>صوتك مسموع. اكتب لنا بدون تسجيل دخول، وإذا حابب نرد عليك اترك بريدك أو رقمك.</p>' +
      '<div class="saahaFbTypes">' +
        '<button type="button" class="saahaFbType active" data-type="suggestion">اقتراح</button>' +
        '<button type="button" class="saahaFbType" data-type="complaint">شكوى</button>' +
        '<button type="button" class="saahaFbType" data-type="bug">خطأ بالموقع</button>' +
      '</div>' +
      '<textarea id="saahaFbText" maxlength="2000" placeholder="اكتب رسالتك هون..."></textarea>' +
      '<p style="margin:10px 0 4px;font-size:12.5px;color:#5b6b8c">للرد عليك أرفق وسيلة للتواصل، حتى لا تُعتبر رسالتك غير مهمة</p>' +
      '<input id="saahaFbContact" maxlength="120" placeholder="بريد أو رقم للرد (اختياري)">' +
      '<button id="saahaFbSend" type="button">إرسال</button>' +
      '<div id="saahaFbMsg"></div>' +
    '</div>';

  /* الشريط السفلي: الرئيسية، اقتراح أو شكوى، أضف إعلانك (مرتفع بالوسط
     واسمه ظاهر دائمًا)، إشعارات، حسابي. الضغط الأول يزيح الأيقونة ويظهر
     اسمها جنبها (بلا hover)، والضغط الثاني ينفّذ. */
  var bar = document.createElement('nav');
  bar.id = 'saahaBottomBar';
  bar.setAttribute('aria-label', 'التنقل السفلي');
  bar.innerHTML =
    '<a class="sbb-item" data-act="home" href="' + BASE + 'ads/ads.html" aria-label="الرئيسية">' + /* الرئيسية بالشريط تبقى بصفحة الإعلانات — حسين 2026-12-31 */
      '<img src="' + BASE + 'images/bottom-nav/home.png" alt=""><span class="sbb-label">الرئيسية</span></a>' +
    '<button type="button" class="sbb-item" data-act="feedback" aria-label="اقتراح أو شكوى">' +
      '<img src="' + BASE + 'images/bottom-nav/feedback.png" alt=""><span class="sbb-label">اقتراح</span></button>' +
    '<a class="sbb-item sbb-add active" data-act="add" href="' + BASE + 'ads/add-ad.html" aria-label="أضف إعلانك">' +
      '<span class="sbb-add-circle"><img src="' + BASE + 'images/bottom-nav/add.png" alt=""></span>' +
      '<span class="sbb-label">أضف إعلانك</span></a>' +
    '<button type="button" class="sbb-item" data-act="bell" aria-label="إشعارات">' +
      '<img src="' + BASE + 'images/bottom-nav/bell.png" alt=""><span class="sbb-label">إشعارات</span></button>' +
    '<a class="sbb-item" data-act="user" href="' + BASE + 'account.html" aria-label="حسابي">' +
      '<img src="' + BASE + 'images/bottom-nav/user.png" alt=""><span class="sbb-label">حسابي</span></a>';
  bar.addEventListener('click', function(e){
    var item = e.target.closest ? e.target.closest('.sbb-item') : null;
    if(!item) return;
    var act = item.getAttribute('data-act');
    if(act === 'add') return; /* اسمه ظاهر دائمًا، ضغطة واحدة تكفي */
    if(!item.classList.contains('active')){
      e.preventDefault();
      bar.querySelectorAll('.sbb-item').forEach(function(x){
        if(x.getAttribute('data-act') !== 'add') x.classList.remove('active');
      });
      item.classList.add('active');
      return;
    }
    if(act === 'feedback'){ open(); }
    if(act === 'bell'){
      var alerts = document.getElementById('mnavAlertsBtn');
      if(alerts) alerts.click();
    }
    /* home/user: الرابط يشتغل بالضغطة الثانية */
  });

  function mount(){
    if(btn) document.body.appendChild(btn);
    document.body.appendChild(overlay);
    if(IS_ADS && !document.getElementById('saahaBottomBar')) document.body.appendChild(bar); /* الشريط بالإعلانات فقط — حسين 2026-12-31 */
  }
  if(document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

  /* ===== الإعلانات فقط (saaha-sec-ads): بلا زر عائم =====
     1) ads-header-feedback بالهيدر جنب «أضف إعلانك» (.cta-add)
        بينه وبين زر الداكن/الفاتح (#themeToggleBtn):
        ترتيب DOM يصير: زر الداكن/الفاتح ← اقتراح أو شكوى ← أضف إعلانك.
     2) ads-footer-feedback بفوتر الإعلانات تحت عمود
        «حمّل تطبيق ساحة/تثبيت التطبيق» (.footer-app-promo)
        آخر عنصر بالعمود وبفراغ فوقه (margin-top:8px + gap العمود 10px).
     الهيدر والفوتر يرسمان من js/app.js بشكل غير متزامن،
     فنحاول فورًا ثم نعيد المحاولة حتى يظهرا (10 ثوانٍ كحد أقصى). */
  if(IS_ADS){
    var makeAdsFeedbackBtn = function(cls){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = 'اقتراح أو شكوى';
      b.setAttribute('aria-label', 'اقتراح أو شكوى');
      b.addEventListener('click', function(){ open(); });
      return b;
    };
    var placeAdsFeedback = function(){
      var addBtn = document.querySelector('.header-actions .cta-add');
      var themeBtn = document.getElementById('themeToggleBtn');
      if(addBtn && themeBtn && !document.querySelector('.ads-header-feedback')){
        addBtn.parentNode.insertBefore(makeAdsFeedbackBtn('ads-header-feedback'), addBtn);
      }
      var promo = document.querySelector('.footer-app-promo');
      if(promo && !promo.querySelector('.ads-footer-feedback')){
        promo.appendChild(makeAdsFeedbackBtn('ads-footer-feedback'));
      }
      return !!document.querySelector('.ads-header-feedback')
          && !!document.querySelector('.ads-footer-feedback');
    };
    if(!placeAdsFeedback()){
      var adsTries = 0;
      var adsTimer = setInterval(function(){
        if(placeAdsFeedback() || ++adsTries > 40) clearInterval(adsTimer);
      }, 250);
    }
  }

  var type = 'suggestion';
  overlay.querySelectorAll('.saahaFbType').forEach(function(b){
    b.addEventListener('click', function(){
      overlay.querySelectorAll('.saahaFbType').forEach(function(x){ x.classList.remove('active'); });
      b.classList.add('active');
      type = b.dataset.type;
    });
  });

  var msg = overlay.querySelector('#saahaFbMsg');
  function showMsg(text, ok){
    msg.textContent = text;
    msg.style.display = 'block';
    msg.style.color = ok ? '#177245' : '#b3261e';
  }
  function open(){ overlay.classList.add('open'); }
  function close(){ overlay.classList.remove('open'); }
  window.saahaOpenFeedback = open;
  overlay.querySelector('#saahaFbClose').addEventListener('click', close);
  overlay.addEventListener('click', function(e){ if(e.target === overlay) close(); });
  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape') close();
  });

  overlay.querySelector('#saahaFbSend').addEventListener('click', async function(){
    var sendBtn = this;
    var text = overlay.querySelector('#saahaFbText').value.trim();
    var contact = overlay.querySelector('#saahaFbContact').value.trim();
    if(text.length < 3){ showMsg('اكتب رسالتك أولًا لو سمحت.', false); return; }
    if(recentTimes().length >= MAX_PER_HOUR){
      showMsg('وصلتنا رسائلك، شكرًا. جرّب بعد ساعة إذا عندك شي ثاني.', false);
      return;
    }
    if(typeof sb === 'undefined'){
      showMsg('تعذّر الإرسال حاليًا، حاول بعد شوي.', false);
      return;
    }
    sendBtn.disabled = true;
    sendBtn.textContent = 'جارٍ الإرسال...';
    try{
      var userId = null;
      try{
        var session = await sb.auth.getSession();
        if(session && session.data && session.data.session)
          userId = session.data.session.user.id;
      }catch(e){ /* بلا تسجيل دخول عادي */ }
      var res = await sb.from('feedback').insert({
        type: type,
        message: text,
        contact: contact || null,
        page_url: location.href,
        section: sectionOf(),
        user_id: userId
      });
      if(res.error) throw res.error;
      var times = recentTimes();
      times.push(Date.now());
      try{ localStorage.setItem(KEY, JSON.stringify(times)); }catch(e){}
      overlay.querySelector('#saahaFbText').value = '';
      overlay.querySelector('#saahaFbContact').value = '';
      showMsg('شكرًا لك، وصلتنا رسالتك وراح نقرأها ونرد عليك إذا تركت وسيلة تواصل.', true);
      setTimeout(close, 2600);
    }catch(e){
      showMsg('تعذّر الإرسال، تحقق من اتصالك وحاول مرة ثانية.', false);
    }finally{
      sendBtn.disabled = false;
      sendBtn.textContent = 'إرسال';
    }
  });
})();
