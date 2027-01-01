// ===== جسر البيانات: Supabase → SITE_DATA =====
// صفحات القوائم مبنية على SITE_DATA (كائن جافاسكريبت). بدل ما نعيد كتابة كل صفحة،
// نجيب البيانات من Supabase، نحوّلها لشكل SITE_DATA (camelCase + حقول مشتقّة)، ونحطّها بمكانها.
// نتيجة: كل صفحة قائمة تشتغل بنفس منطق ListPage القديم، بس البيانات صارت حقيقية.
//
// الاستخدام:
//   await DataBridge.load('venues');  // يعبّي SITE_DATA.venues من Supabase (approved فقط)
//
// ملاحظة: RLS + onlyApproved:true يضمنان إن المستخدم يشوف بس المعتمَد (بالإضافة لما أنشأه هو).

const DataBridge = (() => {
  const cache = {};

  // إيموجي fallback لو الصورة/العنصر مالو صورة
  const SPORT_EMOJI = {
    "كرة قدم": "⚽", "كرة صالات": "🥅", "كرة سلة": "🏀", "تنس": "🎾", "كرة طائرة": "🏐",
    "سباحة": "🏊", "لياقة بدنية": "💪", "حراس مرمى": "🧤", "يوغا": "🧘", "كروس فت": "🏋️", "تأهيل إصابات": "🩺",
  };
  const TYPE_EMOJI = { "بطولة": "🏆", "دوري": "🥇", "يوم رياضي": "🎉", "مهرجان رياضي": "🎪", "مباراة استعراضية": "⭐" };

  function pickImage(row, sportKey) {
    // للجداول اللي عندها images[] → أول صورة؛ للجداول اللي عندها image (string) → يستعمل مباشرة؛
    // fallback: إيموجي حسب الرياضة/النوع.
    // كل الصفحات بتحط الناتج بالـHTML مباشرة (${v.image}) على أساس إنه إيموجي — فالصورة
    // المرفوعة (رابط) لازم ترجع كوسم <img> جاهز وإلا بيظهر الرابط كنص جوّا البطاقة.
    const src = (row.images && row.images.length) ? row.images[0] : row.image;
    if (src && /^https?:\/\//.test(String(src))) {
      return `<img class="db-img" src="${String(src).replace(/"/g, "&quot;").replace(/</g, "&lt;")}" alt="" loading="lazy">`;
    }
    if (src) return src;
    return SPORT_EMOJI[row.sport] || SPORT_EMOJI[row.specialty] || TYPE_EMOJI[row.type] || "🏟️";
  }

  // قيم حقيقية فقط: أي حقل غائب يبقى null/[] حتى تخفيه الواجهة، ولا نخترع بديلاً.
  const asArray = (v) => Array.isArray(v) ? v.filter((x) => x != null && x !== "") : [];
  const ownerHours = (r) => asArray(r.booking_hours || r.opening_hours || r.available_hours || r.hours || r.time_slots)
    .map((h) => typeof h === "string" ? h : (h && (h.label || h.time || h.slot)) || "")
    .filter(Boolean);

  // -------- المُحوّلات (Row من Supabase → شكل SITE_DATA المتوقّع) --------
  const MAPPERS = {
    venues: (r) => ({
      ...r,
      image: pickImage(r),
      rating: Number(r.rating_avg) || 0,
      reviews: Number(r.review_count) || 0,
      amenities: asArray(r.amenities),
      // الوقت/الأيام/الساعات تظهر فقط إذا أدخلها المالك فعلاً بالبيانات.
      time: asArray(r.time || r.periods),
      days: asArray(r.days || r.opening_days || r.working_days),
      bookingHours: ownerHours(r),
      // شارة متاح/غير متاح فقط إذا في قيمة منطقية صريحة بالبيانات.
      available: typeof r.available === "boolean" ? r.available : null,
      availabilityKnown: typeof r.available === "boolean",
      fieldCount: Number(r.field_count) > 0 ? Number(r.field_count) : null,
      payMode: r.pay_mode,
      // سعر واحد فقط كما أدخله المالك؛ لا نهار/ليل/عطلة من سعر واحد.
      // 1000 سعر رمزي عندنا = السعر عند التواصل، فيبقى price كما هو للفرز
      // لكن الواجهة وJSON-LD لا يعرضانه كسعر حقيقي.
      pricing: null,
      services: asArray(r.services),
      reviewList: [],
    }),
    coaches: (r) => ({
      ...r,
      image: pickImage(r),
      rating: Number(r.rating_avg) || 0,
      reviews: Number(r.review_count) || 0,
      bookingHours: ownerHours(r),
      pricePerSession: r.price_per_session,
      reviewList: [],
    }),
    academies: (r) => ({
      ...r,
      image: pickImage(r),
      rating: Number(r.rating_avg) || 0,
      reviews: Number(r.review_count) || 0,
      players: Number(r.players) > 0 ? Number(r.players) : 0,
      sports: r.sports || [],
      ageGroups: r.age_groups || [],
      monthlyFee: r.monthly_fee,
      reviewList: [],
    }),
    talents: (r) => ({
      ...r,
      image: pickImage(r),
      videos: r.videos || [],
    }),
    matches: (r) => ({
      ...r,
      image: pickImage(r),
      venueName: r.venue_name,
      dateLabel: r.date_label,
      ageGroup: r.age_group,
      maxParticipants: r.max_participants,
    }),
    trainings: (r) => ({
      ...r,
      image: pickImage(r),
      venueName: r.venue_name,
      dateLabel: r.date_label,
      maxParticipants: r.max_participants,
    }),
    events: (r) => ({
      ...r,
      image: pickImage(r),
      venueName: r.venue_name,
      dateLabel: r.date_label,
      maxTeams: r.max_teams,
    }),
  };

  async function load(type, opts = {}) {
    if (cache[type] && !opts.force) return cache[type];
    try {
      // صفحات التفاصيل بتيجي مرسومة من السيرفر (ssr-malaab) ومعها القائمة المعتمدة نفسها
      // بـwindow.__SSR__.malaab[type] — منستعملها بدل ما نعيد الاستعلام نفسه.
      const ssr = window.__SSR__ && window.__SSR__.malaab;
      const rows = (ssr && Array.isArray(ssr[type]) && !opts.force)
        ? ssr[type]
        : await MalaabakAPI.list(type, { onlyApproved: true });
      const mapper = MAPPERS[type] || ((r) => r);
      const mapped = rows.map(mapper);
      // استبدل SITE_DATA بالبيانات الحقيقية (بلا دمج مع الوهمي)
      if (typeof SITE_DATA !== "undefined") SITE_DATA[type] = mapped;
      cache[type] = mapped;
      if (typeof SITE_DATA !== "undefined") SITE_DATA[type + "LoadFailed"] = false;
      return mapped;
    } catch (err) {
      console.error(`DataBridge.load(${type}) failed:`, err);
      // fallback: خلي SITE_DATA فاضي بدل ما تنكسر الصفحة
      if (typeof SITE_DATA !== "undefined") { if (!SITE_DATA[type]) SITE_DATA[type] = []; SITE_DATA[type + "LoadFailed"] = true; }
      return SITE_DATA?.[type] || [];
    }
  }

  // تحميل عنصر واحد (لصفحات التفاصيل)
  async function loadOne(type, id) {
    const row = await MalaabakAPI.getById(type, id);
    const mapper = MAPPERS[type] || ((r) => r);
    return mapper(row);
  }

  return { load, loadOne };
})();
