// ===== أدوات مشتركة لصفحات التفاصيل (ملعب / مدرب / أكاديمية / موهبة) =====
// نفس مبدأ list-page.js: كل شي مشترك بمكان واحد بدل ما ينتكرر بأربع صفحات.
// لازم ينحمّل بعد data.js.

const DetailCore = {
  // ---------- المسافة الحقيقية ----------
  // Haversine على إحداثيات فعلية - "الأقرب" لازم تكون أقرب فعلاً مو ترتيب عشوائي
  distanceKm(a, b) {
    // إحداثيات ناقصة أو غير رقمية = لا مسافة (NaN/Infinity لا تُعرض أبداً)
    const coords = [a && a.lat, a && a.lng, b && b.lat, b && b.lng].map(Number);
    if (coords.some((n) => !Number.isFinite(n))) return Infinity;
    a = { lat: coords[0], lng: coords[1] }; b = { lat: coords[2], lng: coords[3] };
    const R = 6371;
    const toRad = (d) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2
      + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  },

  fmtDistance(km) {
    if (!Number.isFinite(Number(km))) return "";
    return km < 1 ? `${Math.round(km * 1000)} م` : `${km.toFixed(km < 10 ? 1 : 0)} كم`;
  },

  // بترجّع أقرب N عناصر مرتّبة تصاعدياً، مع حقل km مضاف
  nearest(item, list, n = 4) {
    // بلا إحداثيات حقيقية للطرفين ما في "أقرب": نرجّع عناصر ذات صلة بلا مسافة
    // بدل ترتيب NaN أو مسافة مخترعة.
    const withKm = list
      .filter((x) => x.id !== item.id)
      .map((x) => ({ ...x, km: this.distanceKm(item, x) }));
    const measurable = withKm.filter((x) => Number.isFinite(x.km));
    if (measurable.length) return measurable.sort((a, b) => a.km - b.km).slice(0, n);
    return this.related(item, list, n).map((x) => ({ ...x, km: Infinity }));
  },

  stars(n) {
    const r = Math.min(5, Math.max(0, Math.round(Number(n) || 0)));
    return "★".repeat(r) + "☆".repeat(5 - r);
  },

  // ---------- عناصر "أخرى" بدون إحداثيات ----------
  // المباريات/التمارين/الفعاليات ما إلها lat/lng، فبدل المسافة منرتّب: نفس المحافظة أول،
  // وضمنها نفس النوع/الرياضة، عشان "مباريات أخرى" تكون فعلاً ذات صلة مو عشوائية.
  related(item, list, n = 4) {
    const kind = item.sport || item.type;
    return list
      .filter((x) => x.id !== item.id)
      .map((x) => ({
        ...x,
        _score: (x.governorate === item.governorate ? 0 : 2) + ((x.sport || x.type) === kind ? 0 : 1),
      }))
      .sort((a, b) => a._score - b._score)
      .slice(0, n);
  },

  // إيموجي حسب الرياضة/النوع - للعناصر المُضافة من الفورمات (ما بيرفعوا صورة فعلية)
  sportEmoji(sport) {
    const map = {
      "كرة قدم": "⚽", "كرة صالات": "🥅", "كرة سلة": "🏀", "تنس": "🎾",
      "تنس طاولة": "🏓", "كرة طائرة": "🏐", "سباحة": "🏊", "جيم": "🏋️",
      "رياضات قتالية": "🥊", "لياقة بدنية": "💪", "يوغا": "🧘",
    };
    return map[sport] || "⚽";
  },

  // ---------- قراءة العنصر من الرابط ----------
  // بترجع العنصر المطلوب حسب ?id= بالضبط. لو ما في id أو الـid ما بيطابق شي،
  // بترجع null → الصفحة بتعرض notFoundHTML بدل ما تعرض عنصر عشوائي (يضلل المستخدم).
  fromQuery(list) {
    const raw = new URLSearchParams(location.search).get("id");
    if (!raw) return null;
    // الـid ممكن يكون رقم (SITE_DATA القديم) أو UUID string (Supabase).
    const asNum = Number(raw);
    return list.find((x) => x.id === raw || x.id === asNum) || null;
  },

  notFoundHTML(backHref, backLabel) {
    return `
      <div class="search-empty show">
        <div class="search-empty-icon">🔍</div>
        <p class="search-empty-title">ما لقينا هالصفحة</p>
        <p class="search-empty-hint">يمكن الرابط قديم أو العنصر انحذف.</p>
        <a href="${backHref}" class="btn btn-outline">${backLabel}</a>
      </div>`;
  },

  breadcrumbHTML(links) {
    return `<p class="detail-breadcrumb">${links.map((l, i) =>
      (i ? "<span>›</span>" : "") + (l.href ? `<a href="${l.href}">${l.label}</a>` : l.label)
    ).join("")}</p>`;
  },

  specsHTML(specs) {
    const shown = (specs || []).filter((s) => s && s.value != null && s.value !== "" && s.value !== "—");
    if (!shown.length) return "";
    return `<div class="detail-specs">${shown.map((s) => `
      <div class="detail-spec">
        <div class="detail-spec-icon">${s.icon}</div>
        <div class="detail-spec-label">${s.label}</div>
        <div class="detail-spec-value">${s.value}</div>
      </div>`).join("")}</div>`;
  },

  // ---------- التقييمات ----------
  // التوزيع محسوب من المراجعات الفعلية مو أرقام ثابتة
  reviewsHTML(reviews, avgRating, totalCount) {
    const list = reviews || [];
    const count = totalCount != null ? Number(totalCount) || 0 : list.length;
    if (!count && !list.length) {
      return `
      <div class="detail-panel">
        <h3>التقييمات</h3>
        <p class="muted" style="font-size:0.85em;">ما في تقييمات بعد.</p>
      </div>`;
    }
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    list.forEach((r) => { counts[r.rating] = (counts[r.rating] || 0) + 1; });
    // توزيع النجوم يظهر فقط إذا عنا قائمة تقييمات فعلية نحسب منها، مو أصفار.
    const bars = list.length ? [5, 4, 3, 2, 1].map((star) => {
      const c = counts[star];
      return `<div class="review-bar-row">
        <span>${star} ★</span>
        <span class="review-bar"><span class="review-bar-fill" style="width:${Math.round((c / list.length) * 100)}%"></span></span>
        <span>${c}</span>
      </div>`;
    }).join("") : "";

    const cards = list.map((r) => `
      <div class="review-card">
        <div class="review-card-head">
          <span class="review-card-name">${r.name}</span>
          <span class="review-card-when">${r.when || ""}</span>
        </div>
        <div class="review-card-stars">${this.stars(r.rating)}</div>
        <p class="review-card-text">${r.text || ""}</p>
      </div>`).join("");

    const avg = Number(avgRating);
    return `
      <div class="detail-panel">
        <h3>التقييمات (${count})</h3>
        <div class="review-summary">
          <div class="review-score">
            ${Number.isFinite(avg) && avg > 0 ? `<div class="review-score-num">${avg.toFixed(1)}</div>
            <div class="review-card-stars">${this.stars(avg)}</div>` : ""}
            <div class="review-score-meta">${count} تقييم</div>
          </div>
          ${bars ? `<div class="review-bars">${bars}</div>` : ""}
        </div>
        ${cards}
      </div>`;
  },

  // ---------- الموقع ----------
  // address: النص المعروض. lat/lng: اختياريان — لو موجودان يستخدم Directions API بالإحداثيات،
  // وإلا فallback لبحث Google Maps بالنص.
  mapPanelHTML(address, lat, lng) {
    const la = Number(lat), ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln) || (!la && !ln)) return "";
    const href = `https://www.google.com/maps/dir/?api=1&destination=${la},${ln}`;
    return `
      <div class="detail-panel">
        <h3>الموقع</h3>
        ${address ? `<p class="muted" style="font-size:0.85em;">${address}</p>` : ""}
        <a href="${href}" target="_blank" rel="noopener" class="btn btn-outline" style="display:block;text-align:center;">الاتجاهات</a>
      </div>`;
  },

  // ---------- زر المشاركة ----------
  wireShare(btn, title) {
    if (!btn) return;
    btn.addEventListener("click", async () => {
      const url = location.href;
      try {
        if (navigator.share) await navigator.share({ title, url });
        else { await navigator.clipboard.writeText(url); alert("تم نسخ الرابط"); }
      } catch (e) { /* المستخدم لغى المشاركة */ }
    });
  },

  // ---------- فترات الحجز ----------
  // لا معادلة وهمية ولا أوقات ثابتة: تظهر فقط ساعات أدخلها المالك/المدرب
  // بالبيانات، وكأوقات مقترحة للطلب لا كتوفر مؤكد.
  slotsHTML(seed, hours) {
    const list = Array.isArray(hours) ? hours.filter(Boolean) : [];
    if (!list.length) return "";
    return list.map((h) => {
      const label = typeof h === "string" ? h : (h.label || h.time || h.slot || "");
      if (!label) return "";
      return `<button type="button" class="slot" data-slot="${label}">
        <span class="slot-time">${label}</span>
        <span class="slot-state">وقت مقترح</span>
      </button>`;
    }).join("");
  },

  wireSlots(root, onPick) {
    const grid = root.querySelector(".slot-grid");
    if (!grid) return;
    grid.addEventListener("click", (e) => {
      const s = e.target.closest(".slot");
      if (!s || s.disabled || s.classList.contains("booked")) return;
      grid.querySelectorAll(".slot").forEach((x) => x.classList.remove("selected"));
      s.classList.add("selected");
      if (onPick) onPick(s.dataset.slot);
    });
  },
};
