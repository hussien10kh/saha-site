/* =========================================================
   ساحة سياحة — الدوال المساعدة (helpers)
   يعرّف كل الدوال التي تنادي عليها صفحات السياحة والتي لم تكن معرّفة
   في أي مكان (المصدر أصلاً كان معاينة تصميم فقط، بدون منطق شغّال).
   يجب تحميله في كل صفحة سياحية قبل السكربتات التي تستخدمه.
   ========================================================= */

/* ============= الأماكن (Places) ============= */
/* معرّفات Supabase كلها UUID، بينما المعالم الأصلية (PLACES_DATA) معرّفاتها
   slug نصّي مثل "umayyad-mosque". إرسال slug لعمود من نوع uuid بيرجّع خطأ
   22P02 من Postgres — طلب فاشل بكل زيارة لصفحة معلم قديم. */
var TOURISM_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function tourismIsUuid(id) { return TOURISM_UUID_RE.test(String(id)); }

function placesGetById(id) {
  if (typeof PLACES_DATA === 'undefined') return null;
  return PLACES_DATA.find(function (p) { return p.id === id; }) || null;
}

/* صورة بديلة محايدة (رسم SVG رمادي) — أبدًا صورة مكان آخر، حتى ما تنقرأ
   كأنها صورة المكان نفسه. */
var TOURISM_PLACEHOLDER_IMAGE = 'data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27800%27 height=%27520%27 viewBox=%270 0 800 520%27%3E%3Crect width=%27800%27 height=%27520%27 fill=%27%23e8eef2%27/%3E%3Cpath d=%27M400 150c-55 0-95 40-95 92 0 70 95 148 95 148s95-78 95-148c0-52-40-92-95-92z%27 fill=%27none%27 stroke=%27%2394a3ad%27 stroke-width=%2718%27/%3E%3Ccircle cx=%27400%27 cy=%27242%27 r=%2734%27 fill=%27none%27 stroke=%27%2394a3ad%27 stroke-width=%2718%27/%3E%3C/svg%3E';
function tourismLocalImage(src) {
  if (!src) return null;
  return String(src).indexOf('http') === 0 ? src : String(src).replace(/^images\//, '');
}
function tourismPlaceImageSrc(place) {
  var src = place && (place.image || (Array.isArray(place.images) ? place.images[0] : null));
  if (!src) return TOURISM_PLACEHOLDER_IMAGE;
  return (String(src).indexOf('http') === 0 || String(src).indexOf('data:') === 0) ? src : 'images/' + src;
}
function tourismEscapeHtml(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
/* تاريخ آمن: يقبل when (timestamp) أو date/created_at، ويرجع '' بدل undefined. */
function tourismFormatDate(v) {
  if (v == null || v === '') return '';
  var d = new Date(v);
  if (isNaN(d.getTime())) return (typeof v === 'string' && v !== 'undefined') ? v : '';
  try { return d.toLocaleDateString('ar-SY'); } catch (e) { return d.toISOString().slice(0, 10); }
}
/* مشاركة حقيقية: Web Share إن توفرت، وإلا نسخ الرابط. */
async function tourismSharePlace(id, name, btn) {
  var url = new URL('place.html?id=' + encodeURIComponent(id), location.href).href;
  var title = name || document.title;
  try {
    if (navigator.share) { await navigator.share({ title: title, text: title, url: url }); return true; }
    throw new Error('no-share');
  } catch (err) {
    if (err && err.name === 'AbortError') return false;
    try {
      await navigator.clipboard.writeText(url);
      if (btn) {
        btn.setAttribute('aria-label', 'تم نسخ الرابط'); btn.title = 'تم نسخ الرابط';
        btn.classList.add('is-copied');
        setTimeout(function () { btn.setAttribute('aria-label', 'مشاركة'); btn.title = ''; btn.classList.remove('is-copied'); }, 1800);
      }
      return true;
    } catch (e2) { window.prompt('انسخ رابط المكان:', url); return false; }
  }
}
function tourismWireShareButtons(root) {
  if (!root) return;
  root.querySelectorAll('[data-share-id]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      tourismSharePlace(btn.getAttribute('data-share-id'), btn.getAttribute('data-share-name'), btn);
    });
  });
}

function tourismNormalizeCategory(category) {
  if (category === 'restaurant') return 'food';
  return category || 'landmark';
}

/* إحداثيات حقيقية فقط: أي قيمة غائبة/غير صالحة/خارج النطاق ترجع null،
   ولا نخترع موقعًا افتراضيًا (كان 34.8/37.0 يرسم كل مكان بلا إحداثيات
   بنفس النقطة الوهمية وسط سوريا). الصفحات تتعامل مع null بغياب marker. */
function tourismCoord(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  var n = Number(value);
  return (isFinite(n) && n >= min && n <= max && n !== 0) ? n : null;
}
function tourismHasCoords(p) {
  return !!p && tourismCoord(p.lat, -90, 90) !== null && tourismCoord(p.lng, -180, 180) !== null;
}

function tourismPlaceImages(row) {
  var raw = Array.isArray(row && row.images) ? row.images : [];
  var images = raw.filter(function (src) { return typeof src === 'string' && src.trim(); })
    .slice(0, 5)
    .map(tourismLocalImage);
  if (!images.length && row && row.image) images = [tourismLocalImage(row.image)];
  return images;
}

function tourismRowToPlace(row) {
  var images = tourismPlaceImages(row);
  var image = images[0] || null;
  return {
    id: row.id,
    name: row.name || 'مكان سياحي',
    category: tourismNormalizeCategory(row.category),
    region: row.region || null,
    city: row.city || row.region || 'سوريا',
    area: row.address || row.city || row.region || 'سوريا',
    lat: tourismCoord(row.lat != null ? row.lat : row.latitude, -90, 90),
    lng: tourismCoord(row.lng != null ? row.lng : row.longitude, -180, 180),
    phone: row.phone || null,
    /* سعر/وسم حقيقي فقط من السجل نفسه — بلا قيمة افتراضية وهمية. */
    price: row.price || row.price_level || row.priceLevel || null,
    tag: row.tag || row.vibe || null,
    submitterRole: row.submitter_role || row.submitterRole || null,
    image: image,
    images: images,
    desc: row.description || row.desc || '',
    videoUrl: row.video_url || row.videoUrl || '',
    status: row.status || 'approved',
    addedBy: row.added_by || null,
    createdAt: row.created_at || null
  };
}

// مفتاح مقارنة الأسماء: بلا مسافات زائدة ولا تشكيل ولا فرق بين أشكال الألف/الياء/التاء المربوطة
function tourismNameKey(name) {
  return String(name || '')
    .replace(/[ً-ْـ]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

function tourismStaticPlaces() {
  return (typeof PLACES_DATA !== 'undefined' ? PLACES_DATA : []).map(function (p) {
    var images = tourismPlaceImages(p);
    return Object.assign({}, p, {
      category: tourismNormalizeCategory(p.category),
      image: images[0] || null,
      price: p.price || p.price_level || null,
      tag: p.tag || p.vibe || null,
      images: images
    });
  });
}

async function tourismGetPlaces() {
  var local = tourismStaticPlaces();
  if (typeof sb === 'undefined') return local;
  try {
    var res = await sb.from('tourism_places')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false });
    if (res.error) throw res.error;
    var remote = (res.data || []).map(tourismRowToPlace);
    /* المعالم المدمجة (places-data.js) هي المرجع: روابطها slug ثابتة بالقوائم والـsitemap
       والرسم على السيرفر. نسخة مبذورة منها بـSupabase بنفس الاسم (من seed-landmarks.html
       القديمة) كانت تظهر كتكرار بالقوائم — منخفيها هون ومنخلّي المدمجة تفوز. */
    var localNames = {};
    local.forEach(function (p) { localNames[tourismNameKey(p.name)] = true; });
    var byId = {};
    local.forEach(function (p) { byId[p.id] = p; });
    remote.forEach(function (p) { if (!localNames[tourismNameKey(p.name)]) byId[p.id] = p; });
    return Object.keys(byId).map(function (id) { return byId[id]; });
  } catch (e) {
    console.error('tourismGetPlaces failed:', e);
    return local;
  }
}

async function tourismGetPlaceById(id) {
  if (!id) return null;
  /* صفحة المكان بتيجي مرسومة من السيرفر (ssr-place) ومعها السجل نفسه بـwindow.__SSR__.place —
     منستعمله بدل ما نعيد الاستعلام. لمّا السيرفر ما يلاقي المكان ما بيحقن شي، فمنكمّل بالطريق العادي. */
  var ssr = typeof window !== 'undefined' ? window.__SSR__ : null;
  if (ssr && 'place' in ssr) {
    var ssrRow = ssr.place;
    return ssrRow && String(ssrRow.id) === String(id) ? tourismRowToPlace(ssrRow) : null;
  }
  var local = placesGetById(id);
  if (typeof sb !== 'undefined' && tourismIsUuid(id)) {
    try {
      var res = await sb.from('tourism_places')
        .select('*')
        .eq('id', id)
        .eq('status', 'approved')
        .maybeSingle();
      if (res.error) throw res.error;
      if (res.data) return tourismRowToPlace(res.data);
    } catch (e) {
      console.error('tourismGetPlaceById failed:', e);
    }
  }
  return local ? tourismRowToPlace(local) : null;
}

function placesDistanceKm(a, b) {
  if (!tourismHasCoords(a) || !tourismHasCoords(b)) return Infinity;
  var R = 6371;
  var toRad = function (d) { return (d * Math.PI) / 180; };
  var dLat = toRad(b.lat - a.lat);
  var dLng = toRad(b.lng - a.lng);
  var h = Math.sin(dLat / 2) * Math.sin(dLat / 2)
        + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

function placesNearby(place, n) {
  if (typeof PLACES_DATA === 'undefined' || !tourismHasCoords(place)) return [];
  n = n || 4;
  return PLACES_DATA
    .filter(function (p) { return p.id !== place.id && tourismHasCoords(p); })
    .map(function (p) { return { place: p, km: placesDistanceKm(place, p) }; })
    .filter(function (x) { return isFinite(x.km); })
    .sort(function (a, b) { return a.km - b.km; })
    .slice(0, n);
}

/* ============= المراجعات (Reviews) =============
   مخزّنة في localStorage تحت مفتاح موحّد بلا اعتماد على باكند.
   لكل مراجعة: { placeId, name, email, rating, text, when } */
var REVIEWS_KEY = 'saaha_tourism_reviews';

function _loadReviews() {
  try { return JSON.parse(localStorage.getItem(REVIEWS_KEY)) || []; }
  catch (e) { return []; }
}
function _saveReviews(arr) { localStorage.setItem(REVIEWS_KEY, JSON.stringify(arr)); }

function placesGetReviews(placeId) {
  return _loadReviews().filter(function (r) { return r.placeId === placeId; });
}

function placesAverageRating(placeId) {
  var list = placesGetReviews(placeId);
  if (!list.length) return null;
  var sum = list.reduce(function (s, r) { return s + Number(r.rating || 0); }, 0);
  return sum / list.length;
}

function placesAddReview(placeId, review) {
  var all = _loadReviews();
  all.push({
    placeId: placeId,
    name: review.name || 'زائر',
    email: review.email || '',
    rating: Number(review.rating) || 5,
    text: review.text || '',
    when: Date.now(),
    date: new Date().toISOString(),
  });
  _saveReviews(all);
}

/* سجلات مسطّحة {placeId,name,email,rating,text,when,date} — الأحدث أولًا. */
function placesGetReviewsByUser(email) {
  if (!email) return [];
  return _loadReviews()
    .filter(function (r) { return r.email === email; })
    .sort(function (a, b) { return (Number(b.when) || 0) - (Number(a.when) || 0); });
}

/* ============= المصادقة (Auth) =============
   يحاول قراءة المستخدم من Supabase (نفس session ساحة) إن كان محمّلاً.
   يقع بأمان إلى null إذا Supabase مو محمّل — الصفحات ما تنكسر. */
function authGetUser() {
  // محاولة قراءة الاسم/البريد من localStorage الخاص بـsahat (نفس المفتاح الذي يستخدمه Supabase عند remember)
  try {
    var keys = Object.keys(localStorage);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].indexOf('supabase.auth.token') === 0 || keys[i].indexOf('sb-') === 0) {
        var raw = localStorage.getItem(keys[i]);
        var obj = JSON.parse(raw);
        var u = (obj && (obj.currentSession || obj)) || null;
        if (u && u.user) {
          return {
            id: u.user.id || null,
            name: (u.user.user_metadata && u.user.user_metadata.name) || (u.user.email || '').split('@')[0],
            email: u.user.email || '',
            /* عضو منذ: من created_at الحقيقي فقط، وإلا null فبينخفي بالواجهة. */
            joined: u.user.created_at || null,
          };
        }
      }
    }
  } catch (e) { /* تجاهل — نرجع null */ }
  return null;
}

function authLogin(_email, _password) {
  // التسجيل الفعلي يتم عبر ساحة (../login.html) — هذه الدالة موجودة لتوافق النداء فقط
  window.location.href = '../login.html?redirect=' + encodeURIComponent(window.location.pathname);
}
function authSignup(_email, _password) {
  window.location.href = '../login.html?redirect=' + encodeURIComponent(window.location.pathname);
}
function authLogout() {
  window.location.href = '../login.html';
}
function authContinueWithSaha() { authLogin(); }

/* ============= المفضلة (Favorites) — localStorage ============= */
var FAVORITES_KEY = 'saaha_tourism_favorites';

function favoritesGetAll() {
  try { return JSON.parse(localStorage.getItem(FAVORITES_KEY)) || []; }
  catch (e) { return []; }
}
function _saveFavorites(arr) { localStorage.setItem(FAVORITES_KEY, JSON.stringify(arr)); }

function favoritesToggle(id) {
  var favs = favoritesGetAll();
  var idx = favs.indexOf(id);
  if (idx >= 0) favs.splice(idx, 1); else favs.push(id);
  _saveFavorites(favs);
  return favs.indexOf(id) >= 0;
}

/* يوصّل كل زر داخل حاوية معيّنة (زر مفضلة): يبدّل الحالة عند الضغط */
function favoritesWireButtons(root) {
  if (!root) return;
  var favs = favoritesGetAll();
  var buttons = root.querySelectorAll('.fav-btn, [data-fav-id]');
  buttons.forEach(function (btn) {
    var id = btn.getAttribute('data-id') || btn.getAttribute('data-fav-id');
    if (!id) return;
    if (favs.indexOf(id) >= 0) btn.classList.add('is-fav');
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      var on = favoritesToggle(id);
      btn.classList.toggle('is-fav', on);
    });
  });
}

async function addedPlacesGetByUser(email) {
  if (typeof sb === 'undefined') return [];
  try {
    var userRes = await sb.auth.getUser();
    var user = userRes && userRes.data && userRes.data.user;
    if (!user && !email) return [];
    var q = sb.from('tourism_places')
      .select('*')
      .order('created_at', { ascending: false });
    if (user) q = q.eq('added_by', user.id);
    var res = await q;
    if (res.error) throw res.error;
    return (res.data || []).map(function (row) {
      var p = tourismRowToPlace(row);
      p.loc = [p.area, p.city].filter(Boolean).join('، ');
      p.status = row.status === 'approved' ? 'موافق عليه' : row.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة';
      return p;
    });
  } catch (e) {
    console.error('addedPlacesGetByUser failed:', e);
    return [];
  }
}
