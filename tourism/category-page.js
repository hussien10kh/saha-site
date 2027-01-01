/* Shared tourism category page runtime.
   Loads approved Supabase places through helpers.js, with local fallback. */
(async function () {
  var config = window.TOURISM_CATEGORY_PAGE || {};
  var category = config.category || 'landmark';
  /* بلا سعر/وسم افتراضي: بيظهروا بس إذا السجل نفسه فيه قيمة حقيقية. */
  var center = config.center || [34.8, 37.0];
  var zoom = config.zoom || 7;

  var all = typeof tourismGetPlaces === 'function' ? await tourismGetPlaces() : tourismStaticPlaces();
  var PLACES = all
    .filter(function (p) { return p.category === category; })
    .map(function (p) {
      return Object.assign({}, p, {
        loc: [p.area, p.city].filter(Boolean).join('، '),
        price: p.price || null,
        tag: p.tag || null
      });
    });

  var PAGE_SIZE = 4;
  var currentPage = 1;
  var sortBy = '';
  var queryFilter = '';
  var priceFilter = '';
  var vibeFilter = '';
  var cityFilter = '';
  var areaFilter = '';

  var heartIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7.5-4.7-10-9.3C.4 8 2 4.5 5.6 4c2-.3 3.8.7 4.9 2.4C11.6 4.7 13.4 3.7 15.4 4c3.6.5 5.2 4 3.6 7.7C16.5 16.3 12 21 12 21Z"/></svg>';
  var shareIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>';

  var list = document.getElementById('cList');
  var pagination = document.getElementById('cPagination');
  var sortSelect = document.getElementById('cSort');
  var priceSelect = document.getElementById('cPriceFilter');
  var vibeSelect = document.getElementById('cVibeFilter');
  var citySelect = document.getElementById('cCityFilter');
  var areaSelect = document.getElementById('cAreaFilter');
  var searchInput = document.getElementById('cSearchInput');
  var searchBtn = document.getElementById('cSearchBtn');
  var filtersEl = document.getElementById('cFilters');
  var mapCard = document.getElementById('cMapCard');
  var mapBtn = document.getElementById('cMapBtn');

  function uniqueValues(key, scoped) {
    var values = [];
    (scoped || PLACES).forEach(function (p) {
      if (p[key] && values.indexOf(p[key]) === -1) values.push(p[key]);
    });
    return values;
  }

  function setOptions(select, first, values) {
    if (!select) return;
    select.innerHTML = '<option value="">' + first + '</option>' +
      values.map(function (v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
  }

  var realPrices = uniqueValues('price');
  var realTags = uniqueValues('tag');
  setOptions(vibeSelect, 'الجو العام: الكل', realTags);
  setOptions(citySelect, 'المدينة: الكل', uniqueValues('city'));
  if (priceSelect) {
    setOptions(priceSelect, 'كل الأسعار', realPrices);
    var priceWrap = document.querySelector('[data-price-wrap]');
    if (priceWrap) priceWrap.hidden = !realPrices.length;
  }
  document.querySelectorAll('[data-price-option]').forEach(function (opt) {
    var show = realPrices.length > 0;
    opt.hidden = !show; opt.disabled = !show;
  });
  var vibeWrap = document.querySelector('[data-vibe-wrap]');
  if (vibeWrap) vibeWrap.hidden = realTags.length < 2;
  var hasData = PLACES.length > 0;
  if (filtersEl) filtersEl.hidden = !hasData;
  var searchWrap = document.querySelector('.c-search-wrap');
  if (searchWrap) searchWrap.hidden = !hasData;

  function refreshAreaOptions() {
    var scoped = cityFilter ? PLACES.filter(function (p) { return p.city === cityFilter; }) : PLACES;
    var areas = uniqueValues('area', scoped);
    setOptions(areaSelect, 'المنطقة: الكل', areas);
    if (areas.indexOf(areaFilter) === -1) areaFilter = '';
    if (areaSelect) areaSelect.value = areaFilter;
  }
  refreshAreaOptions();

  function priceWeight(p) {
    if (!p) return 99;
    if (p === '$') return 1;
    if (p === '$$') return 2;
    if (p === '$$$') return 3;
    var n = Number(String(p).replace(/[^0-9.]/g, ''));
    return isFinite(n) && n > 0 ? n : 50;
  }
  var PLACEHOLDER = 'data:image/svg+xml;charset=UTF-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%27800%27 height=%27520%27 viewBox=%270 0 800 520%27%3E%3Crect width=%27800%27 height=%27520%27 fill=%27%23e8eef2%27/%3E%3Cpath d=%27M400 150c-55 0-95 40-95 92 0 70 95 148 95 148s95-78 95-148c0-52-40-92-95-92z%27 fill=%27none%27 stroke=%27%2394a3ad%27 stroke-width=%2718%27/%3E%3Ccircle cx=%27400%27 cy=%27242%27 r=%2734%27 fill=%27none%27 stroke=%27%2394a3ad%27 stroke-width=%2718%27/%3E%3C/svg%3E';
  function imgSrc(p) {
    if (!p.image) return PLACEHOLDER;
    return (String(p.image).indexOf('http') === 0 || String(p.image).indexOf('data:') === 0) ? p.image : 'images/' + p.image;
  }
  function searchKey(v) {
    return (typeof tourismNameKey === 'function') ? tourismNameKey(v) : String(v || '').toLowerCase();
  }

  function getFiltered() {
    var qKey = searchKey(queryFilter);
    return PLACES.filter(function (p) {
      if (qKey) {
        var hay = searchKey([p.name, p.desc, p.city, p.area, p.tag || ''].join(' '));
        if (hay.indexOf(qKey) === -1) return false;
      }
      if (priceFilter && p.price !== priceFilter) return false;
      if (vibeFilter && p.tag !== vibeFilter) return false;
      if (cityFilter && p.city !== cityFilter) return false;
      if (areaFilter && p.area !== areaFilter) return false;
      return true;
    }).sort(function (a, b) {
      if (sortBy === 'price-asc') return priceWeight(a.price) - priceWeight(b.price);
      if (sortBy === 'price-desc') return priceWeight(b.price) - priceWeight(a.price);
      if (sortBy === 'rating-desc') {
        var ra = placesAverageRating(a.id), rb = placesAverageRating(b.id);
        return (rb || 0) - (ra || 0);
      }
      return 0;
    });
  }

  function cardHtml(p) {
    return '<a class="c-card" href="place.html?id=' + p.id + '">' +
      '<div class="c-card-media"><img src="' + imgSrc(p) + '" alt="' + p.name + '" loading="lazy">' +
        ((Array.isArray(p.images) && p.images.length > 1)
          ? '<span style="position:absolute;bottom:6px;inset-inline-start:6px;background:rgba(15,42,61,.72);color:#fff;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:700;">📷 ' + p.images.length + '</span>'
          : '') +
      '</div>' +
      '<div class="c-card-body">' +
        '<div class="c-card-top"><h3>' + p.name + '</h3>' +
          '<div class="c-card-actions">' +
            '<button type="button" class="fav-btn" data-id="' + p.id + '" aria-label="مفضلة">' + heartIcon + '</button>' +
            '<button type="button" class="share-btn" data-share-id="' + p.id + '" data-share-name="' + String(p.name || '').replace(/"/g, '&quot;') + '" aria-label="مشاركة">' + shareIcon + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="c-card-loc">' + p.loc + '</div>' +
        ((p.price || p.tag)
          ? '<div class="c-card-meta">' +
            (p.price ? '<span class="c-card-price">' + p.price + '</span>' : '') +
            (p.tag ? '<span class="c-card-tag">' + p.tag + '</span>' : '') +
            '</div>'
          : '') +
      '</div>' +
    '</a>';
  }

  function renderList(items) {
    if (!items.length) {
      list.innerHTML = '<div class="c-empty">' + (PLACES.length ? 'ما في نتائج مطابقة للبحث أو الفلترة الحالية' : 'لسا ما في أماكن بهالقسم — ضيف أول مكان من زر «أضف مكان».') + '</div>';
      return;
    }
    var start = (currentPage - 1) * PAGE_SIZE;
    list.innerHTML = items.slice(start, start + PAGE_SIZE).map(cardHtml).join('');
    favoritesWireButtons(list);
    if (typeof tourismWireShareButtons === 'function') tourismWireShareButtons(list);
  }

  function renderPagination(total) {
    var pageCount = Math.ceil(total / PAGE_SIZE);
    if (pageCount <= 1) { pagination.innerHTML = ''; return; }
    var html = '<button class="c-page-btn" id="cPrev"' + (currentPage === 1 ? ' disabled' : '') + '>السابق</button>';
    for (var p = 1; p <= pageCount; p++) {
      html += '<button class="c-page-btn' + (p === currentPage ? ' active' : '') + '" data-page="' + p + '">' + p + '</button>';
    }
    html += '<button class="c-page-btn" id="cNext"' + (currentPage === pageCount ? ' disabled' : '') + '>التالي</button>';
    pagination.innerHTML = html;
    var prev = document.getElementById('cPrev');
    var next = document.getElementById('cNext');
    if (prev) prev.addEventListener('click', function () { goToPage(currentPage - 1); });
    if (next) next.addEventListener('click', function () { goToPage(currentPage + 1); });
    pagination.querySelectorAll('[data-page]').forEach(function (b) {
      b.addEventListener('click', function () { goToPage(+b.dataset.page); });
    });
  }

  function refresh() {
    var items = getFiltered();
    renderList(items);
    renderPagination(items.length);
  }

  /* Meta Pixel — فلترة بادرها المستخدم. مو جوّا refresh() لأنها بتنستدعى
     بالرندر الأولي وعند تنقّل الصفحات كمان.
     citySelect هوّي أخشن فلتر جغرافي بهالصفحة (وقيمه محافظات فعلياً بالبيانات
     الحالية)، فمنعتمده كـgovernorate للتقارير. */
  function trackFilterSearch() {
    window.MetaPixel?.search({
      category: config.label || category,
      city: cityFilter, governorate: cityFilter,
      section: 'tourism', type: 'place',
    });
  }

  function goToPage(p) {
    currentPage = p;
    refresh();
    window.scrollTo({ top: list.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' });
  }

  if (sortSelect) sortSelect.addEventListener('change', function () { sortBy = sortSelect.value; currentPage = 1; refresh(); trackFilterSearch(); });
  if (priceSelect) priceSelect.addEventListener('change', function () { priceFilter = priceSelect.value; currentPage = 1; refresh(); trackFilterSearch(); });
  if (vibeSelect) vibeSelect.addEventListener('change', function () { vibeFilter = vibeSelect.value; currentPage = 1; refresh(); trackFilterSearch(); });
  if (citySelect) citySelect.addEventListener('change', function () {
    cityFilter = citySelect.value;
    areaFilter = '';
    refreshAreaOptions();
    currentPage = 1;
    refresh();
    trackFilterSearch();
  });
  if (areaSelect) areaSelect.addEventListener('change', function () { areaFilter = areaSelect.value; currentPage = 1; refresh(); trackFilterSearch(); });

  function applySearch() {
    queryFilter = searchInput ? searchInput.value.trim() : '';
    currentPage = 1;
    refresh();
  }
  if (searchInput) {
    searchInput.addEventListener('input', applySearch);
    searchInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applySearch(); } });
  }
  if (searchBtn) searchBtn.addEventListener('click', applySearch);

  refresh();

  /* خريطة حقيقية: markers فقط لأماكن معتمدة عندها إحداثيات فعلية.
     مكان بلا lat/lng لا يظهر على الخريطة أبدًا (لا نقطة افتراضية وهمية). */
  var mapEl = document.getElementById('cMap');
  var withCoords = PLACES.filter(function (p) {
    return (typeof tourismHasCoords === 'function') ? tourismHasCoords(p)
      : (p.lat != null && p.lng != null && isFinite(Number(p.lat)) && isFinite(Number(p.lng)));
  });
  if (!mapEl || typeof L === 'undefined' || !withCoords.length) {
    if (mapCard) mapCard.hidden = true;
    if (mapBtn) mapBtn.hidden = true;
  } else {
    if (mapCard) mapCard.hidden = false;
    if (mapBtn) {
      mapBtn.hidden = false;
      mapBtn.addEventListener('click', function () {
        if (mapCard) mapCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    var map = L.map('cMap', { scrollWheelZoom: false }).setView(center, zoom);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, HERE, Garmin, USGS, Intermap, INCREMENT P, NRCan, Esri Japan, METI, Esri China (Hong Kong), Esri Korea, Esri (Thailand), NGCC, &copy; OpenStreetMap contributors, and the GIS User Community', maxZoom: 18
    }).addTo(map);
    var esc = function (v) {
      return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    var bounds = [];
    PLACES.forEach(function (p) {
      var has = (typeof tourismHasCoords === 'function')
        ? tourismHasCoords(p)
        : (p.lat != null && p.lng != null && isFinite(Number(p.lat)) && isFinite(Number(p.lng)));
      if (!has) return;
      bounds.push([Number(p.lat), Number(p.lng)]);
      L.marker([Number(p.lat), Number(p.lng)]).addTo(map).bindPopup(
        '<b>' + esc(p.name) + '</b><br>' +
        '<a href="place.html?id=' + encodeURIComponent(p.id) + '" style="color:#0d9488;font-weight:700;text-decoration:underline;">عرض المكان</a>' +
        ' · <a href="https://www.google.com/maps/dir/?api=1&destination=' + Number(p.lat) + ',' + Number(p.lng) + '" target="_blank" rel="noopener" style="color:#0d9488;font-weight:700;text-decoration:underline;">🧭 الاتجاهات</a>'
      );
    });
    if (bounds.length === 1) map.setView(bounds[0], 13);
    else if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24] });
  }
})();
