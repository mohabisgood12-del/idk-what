package com.heritagear.app.data

import kotlin.math.abs

data class UiStrings(
    val navAtlas: String,
    val navResearch: String,
    val navMap: String,
    val navDistricts: String,
    val navCameras: String,
    val navProfile: String,
    val navFigures: String,
    val navCivs: String,
    val navTimeline: String,
    val navSolar: String,
    val navMonitor: String,
    val navQuests: String,
    val navAssistant: String,
    val heroKicker: String,
    val heroTitle: String,
    val heroSubtitle: String,
    val searchHint: String,
    val scan: String,
    val viewMap: String,
    val primeResearch: String,
    val exploreModules: String,
    val featuredLandmarks: String,
    val worldCollection: String,
    val all: String,
    val allTypes: String,
    val openDossier: String,
    val curatedMonuments: String,
    val globalDistricts: String,
    val cameraStations: String,
    val countries: String,
    val quickAccess: String,
    val dragGlobeHint: String,
    val openOfficialPage: String,
    val arMode: String,
    val liveWeather: String,
    val timeline: String,
    val comparisons: String,
    val nearbyCameras: String,
    val relatedSites: String,
    val refresh: String,
    val saved: String,
    val contributions: String,
    val privacy: String,
    val languageLabel: String
)

fun uiStrings(lang: AppLanguage): UiStrings = when (lang) {
    AppLanguage.TR -> UiStrings(
        navAtlas = "Atlas",
        navResearch = "Araştır",
        navMap = "Harita",
        navDistricts = "İlçeler",
        navCameras = "Kamera",
        navProfile = "Profil",
        navFigures = "Figürler",
        navCivs = "Medeniyet",
        navTimeline = "Zaman",
        navSolar = "Uzay",
        navMonitor = "Haber",
        navQuests = "Rotalar",
        navAssistant = "Asistan",
        heroKicker = "Küresel Tarih & Mimari Atlası",
        heroTitle = "Her ilçeyi, anıtı ve canlı kamerayı tek cam arayüzde inceleyin.",
        heroSubtitle = "72 dünya anıtı, 152 kamera istasyonu, 301 il ve ilçe, 356 seçkin tarihi figür, 218 medeniyet ve canlı Wikipedia araştırması.",
        searchHint = "İlçe, şehir veya anıt ara… (örn. İstanbul, Roma)",
        scan = "Tara",
        viewMap = "Dünya haritası",
        primeResearch = "Prime Araştır",
        exploreModules = "Arşiv ve Araçları Keşfet",
        featuredLandmarks = "Öne Çıkan Eserler",
        worldCollection = "Dünya Koleksiyonu",
        all = "Tümü",
        allTypes = "Tüm türler",
        openDossier = "Dosyayı aç",
        curatedMonuments = "Kayıtlı Anıt",
        globalDistricts = "İl & İlçe",
        cameraStations = "Kamera İstasyonu",
        countries = "Ülke Kapsamı",
        quickAccess = "Hızlı erişim:",
        dragGlobeHint = "İnteraktif küre · sürükleyerek döndürün",
        openOfficialPage = "Resmî izleme sayfasını aç",
        arMode = "AR Kamera",
        liveWeather = "Canlı Hava",
        timeline = "Kronoloji",
        comparisons = "Önce / Sonra",
        nearbyCameras = "Yakındaki Kameralar",
        relatedSites = "İlgili Yapılar",
        refresh = "Yenile",
        saved = "Kayıtlı",
        contributions = "Katkı Gönder",
        privacy = "Gizlilik",
        languageLabel = "Uygulama Dili"
    )
    AppLanguage.EN -> UiStrings(
        navAtlas = "Atlas",
        navResearch = "Research",
        navMap = "Map",
        navDistricts = "Districts",
        navCameras = "Cameras",
        navProfile = "Profile",
        navFigures = "Figures",
        navCivs = "Civs",
        navTimeline = "Timeline",
        navSolar = "Solar",
        navMonitor = "News",
        navQuests = "Quests",
        navAssistant = "Assistant",
        heroKicker = "Global Historical & Architectural Atlas",
        heroTitle = "Every district, monument, and public camera in one unified atlas.",
        heroSubtitle = "72 curated monuments, 152 camera stations, 301 cities & districts, 356 historical figures, 218 civilizations, and live Wikipedia research.",
        searchHint = "Search any district, city, or monument…",
        scan = "Scan",
        viewMap = "World map",
        primeResearch = "Prime Research",
        exploreModules = "Explore Archives & Tools",
        featuredLandmarks = "Featured Landmarks",
        worldCollection = "World Collection",
        all = "All",
        allTypes = "All types",
        openDossier = "Open dossier",
        curatedMonuments = "Curated Monuments",
        globalDistricts = "Cities & Districts",
        cameraStations = "Camera Stations",
        countries = "Countries",
        quickAccess = "Quick access:",
        dragGlobeHint = "Interactive globe · drag to rotate",
        openOfficialPage = "Open official portal",
        arMode = "Field AR",
        liveWeather = "Live Weather",
        timeline = "Timeline",
        comparisons = "Before / After",
        nearbyCameras = "Nearby Cameras",
        relatedSites = "Related Monuments",
        refresh = "Refresh",
        saved = "Saved",
        contributions = "Contribute",
        privacy = "Privacy",
        languageLabel = "Language"
    )
    AppLanguage.AR -> UiStrings(
        navAtlas = "الأطلس",
        navResearch = "بحث",
        navMap = "الخريطة",
        navDistricts = "المناطق",
        navCameras = "الكاميرات",
        navProfile = "الملف",
        navFigures = "شخصيات",
        navCivs = "حضارات",
        navTimeline = "الزمن",
        navSolar = "الفضاء",
        navMonitor = "الأخبار",
        navQuests = "المسارات",
        navAssistant = "المساعد",
        heroKicker = "أطلس تاريخي ومعماري عالمي",
        heroTitle = "كل منطقة ومعلم وكاميرا عامة في أطلس واحد متكامل.",
        heroSubtitle = "72 معلماً موثقاً، 152 محطة كاميرا، 301 مدينة ومنطقة، 356 شخصية تاريخية، 218 حضارة، وبحث مباشر في ويكيبيديا.",
        searchHint = "ابحث عن منطقة أو مدينة أو معلم…",
        scan = "مسح",
        viewMap = "خريطة العالم",
        primeResearch = "البحث الشامل",
        exploreModules = "استكشف الأرشيف والأدوات",
        featuredLandmarks = "أبرز المعالم",
        worldCollection = "المجموعة العالمية",
        all = "الكل",
        allTypes = "كل الأنواع",
        openDossier = "افتح الملف",
        curatedMonuments = "معلم موثق",
        globalDistricts = "مدن ومناطق",
        cameraStations = "محطة كاميرا",
        countries = "دولة",
        quickAccess = "وصول سريع:",
        dragGlobeHint = "كرة تفاعلية · اسحب للتدوير",
        openOfficialPage = "افتح البوابة الرسمية",
        arMode = "واقع معزز",
        liveWeather = "الطقس المباشر",
        timeline = "الخط الزمني",
        comparisons = "قبل / بعد",
        nearbyCameras = "كاميرات قريبة",
        relatedSites = "معالم ذات صلة",
        refresh = "تحديث",
        saved = "المحفوظات",
        contributions = "مساهمة",
        privacy = "الخصوصية",
        languageLabel = "لغة التطبيق"
    )
}

fun formatYear(year: Int?, lang: AppLanguage, isLiving: Boolean = false): String {
    if (isLiving || (year != null && year >= 2026)) {
        return when (lang) {
            AppLanguage.TR -> "Günümüz"
            AppLanguage.AR -> "الحاضر"
            AppLanguage.EN -> "Present"
        }
    }
    if (year == null) {
        return when (lang) {
            AppLanguage.TR -> "Tarihsiz"
            AppLanguage.AR -> "غير مؤرخ"
            AppLanguage.EN -> "Undated"
        }
    }
    return if (year < 0) {
        when (lang) {
            AppLanguage.TR -> "MÖ ${abs(year)}"
            AppLanguage.AR -> "${abs(year)} ق.م"
            AppLanguage.EN -> "${abs(year)} BCE"
        }
    } else {
        "$year"
    }
}

fun formatCategoryLabel(slug: String): String =
    slug.split("-", "_")
        .filter { it.isNotBlank() }
        .joinToString(" ") { part ->
            part.lowercase().replaceFirstChar { it.uppercase() }
        }
