/* =========================================================
   ساحة — اقتراحات وشكاوى
   زر ثابت صغير بكل الأقسام يفتح نموذجًا قصيرًا بلا تسجيل
   دخول. يُحمَّل بعد supabase-client.js (يعتمد على sb العام).
   الإرسال لجدول feedback — انظر feedback.sql.
   ========================================================= */
(function(){
  if(window.__saahaFeedback) return;
  window.__saahaFeedback = true;

  var MAX_PER_HOUR = 3;           // حد إزعاج بسيط من نفس الجهاز
  var KEY = 'saaha_feedback_times';

  function sectionOf(){
    var p = location.pathname;
    if(p.indexOf('/tourism') === 0) return 'tourism';
    if(p.indexOf('/malaab') === 0) return 'malaab';
    if(p.indexOf('/ads') === 0 || p.indexOf('listing') > -1 || p.indexOf('add-ad') > -1) return 'ads';
    return 'home';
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
    '#saahaFbBtn{position:fixed;bottom:16px;inset-inline-start:16px;z-index:9990;' +
    'background:#0412ad;color:#fff;border:none;border-radius:999px;padding:10px 16px;' +
    'font:inherit;font-size:14px;font-weight:700;cursor:pointer;' +
    'box-shadow:0 4px 16px rgba(4,18,173,.35);}' +
    '#saahaFbBtn:hover{background:#03108c;}' +
    '#saahaFbOverlay{position:fixed;inset:0;z-index:9991;background:rgba(10,15,40,.5);' +
    'display:none;align-items:center;justify-content:center;padding:16px;}' +
    '#saahaFbOverlay.open{display:flex;}' +
    '#saahaFbBox{background:#fff;color:#16213e;border-radius:16px;max-width:420px;width:100%;' +
    'padding:20px;box-sizing:border-box;direction:rtl;font:inherit;}' +
    '#saahaFbBox h3{margin:0 0 4px;font-size:18px;}' +
    '#saahaFbBox p{margin:0 0 14px;color:#5b6b8c;font-size:13.5px;line-height:1.7;}' +
    '#saahaFbClose{float:left;background:none;border:none;font-size:22px;line-height:1;' +
    'cursor:pointer;color:#5b6b8c;padding:2px 6px;}' +
    '.saahaFbTypes{display:flex;gap:6px;margin-bottom:12px;}' +
    '.saahaFbType{flex:1;border:1.5px solid #d7def0;background:#fff;border-radius:10px;' +
    'padding:9px 4px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;color:#16213e;}' +
    '.saahaFbType.active{background:#0412ad;border-color:#0412ad;color:#fff;}' +
    '#saahaFbBox textarea,#saahaFbBox input{width:100%;box-sizing:border-box;border:1.5px solid #d7def0;' +
    'border-radius:10px;padding:10px 12px;font:inherit;font-size:14.5px;margin-bottom:10px;' +
    'direction:rtl;background:#fff;color:#16213e;}' +
    '#saahaFbBox textarea{min-height:110px;resize:vertical;}' +
    '#saahaFbSend{width:100%;background:#0412ad;color:#fff;border:none;border-radius:10px;' +
    'padding:12px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;}' +
    '#saahaFbSend:disabled{opacity:.55;cursor:default;}' +
    '#saahaFbMsg{font-size:13.5px;margin-top:10px;line-height:1.7;display:none;}' +
    '@media (max-width:560px){#saahaFbBtn{bottom:12px;inset-inline-start:12px;padding:9px 13px;font-size:13px;}}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'saahaFbBtn';
  btn.type = 'button';
  btn.textContent = 'اقتراح أو شكوى';
  btn.setAttribute('aria-label', 'اقتراح أو شكوى');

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

  function mount(){
    document.body.appendChild(btn);
    document.body.appendChild(overlay);
  }
  if(document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);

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
  btn.addEventListener('click', open);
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
