import type { Language } from '../../shared/contracts.ts';

export const UI_COPY: Record<
  Language,
  {
    navAtlas: string;
    navMap: string;
    navCameras: string;
    navQuests: string;
    navAssistant: string;
    signIn: string;
    account: string;
    heroKicker: string;
    heroTitle: string;
    heroDeck: string;
    exploreAtlas: string;
    viewMap: string;
    searchPlaceholder: string;
    allCities: string;
    allCategories: string;
    allEras: string;
    clearFilters: string;
    noResults: string;
    camerasTitle: string;
    camerasSubtitle: string;
    openOfficialPage: string;
    questsTitle: string;
    quizzesTitle: string;
    assistantTitle: string;
    assistantPlaceholder: string;
    askButton: string;
    privacy: string;
    contribute: string;
    adminConsole: string;
    dir: 'ltr' | 'rtl';
  }
> = {
  en: {
    navAtlas: 'Atlas',
    navMap: 'Map',
    navCameras: 'Cameras',
    navQuests: 'Quests',
    navAssistant: 'Assistant',
    signIn: 'Sign in',
    account: 'Account',
    heroKicker: 'Global Historical Atlas · All Continents',
    heroTitle: 'Explore the present, read the layers of the past',
    heroDeck:
      'A source-backed world archive of 72 monuments across 6 continents, built-in landmark & device AR cameras, chronological timelines, and interactive 3D architectural studies.',
    exploreAtlas: 'Browse world collection',
    viewMap: 'Open world map',
    searchPlaceholder: 'Search monuments, ancient names, countries, or cities (e.g. Giza, Colosseum, Ayasofya)...',
    allCities: 'All cities',
    allCategories: 'All types',
    allEras: 'All eras',
    clearFilters: 'Reset filters',
    noResults: 'No monuments matched your search criteria.',
    camerasTitle: 'Built-in Global Cameras',
    camerasSubtitle:
      'Watch embedded public landmark portals directly inside HeritageAR, switch to your own device camera with a live historical AR overlay, or view local daylight reference plates.',
    openOfficialPage: 'Open official viewing page',
    questsTitle: 'Curated Field Quests',
    quizzesTitle: 'Source-Cited Knowledge Quizzes',
    assistantTitle: 'Grounded Research Assistant',
    assistantPlaceholder: 'Ask about any place in the archive (e.g. When was Hagia Sophia built?)',
    askButton: 'Ask archive',
    privacy: 'Privacy',
    contribute: 'Contribute',
    adminConsole: 'Admin Console',
    dir: 'ltr',
  },
  tr: {
    navAtlas: 'Atlas',
    navMap: 'Harita',
    navCameras: 'Kameralar',
    navQuests: 'Rotalar',
    navAssistant: 'Asistan',
    signIn: 'Giriş yap',
    account: 'Hesap',
    heroKicker: 'Küresel Tarih Atlası · Tüm Kıtalar',
    heroTitle: 'Bugünü keşfedin, geçmişin katmanlarını okuyun',
    heroDeck:
      '6 kıtada 72 kaynak destekli anıt, uygulama içi yerleşik kameralar ve cihaz AR kamerası, kronolojik zaman çizelgeleri ve etkileşimli 3B mimari incelemeler.',
    exploreAtlas: 'Dünya koleksiyonunu incele',
    viewMap: 'Dünya haritasını aç',
    searchPlaceholder: 'Anıt, ülke, tarihi ad veya şehir ara (ör. Ayasofya, Kolezyum, Gize)...',
    allCities: 'Tüm şehirler',
    allCategories: 'Tüm türler',
    allEras: 'Tüm dönemler',
    clearFilters: 'Filtreleri temizle',
    noResults: 'Aramanızla eşleşen kayıt bulunamadı.',
    camerasTitle: 'Yerleşik Küresel Kameralar',
    camerasSubtitle:
      'Dünya genelindeki yetkili anıt kameralarını doğrudan uygulama içinde izleyin, canlı AR katmanıyla kendi cihaz kameranızı açın veya gün ışığı referans görüntüsüne geçin.',
    openOfficialPage: 'Resmî izleme sayfasını aç',
    questsTitle: 'Seçilmiş Keşif Rotaları',
    quizzesTitle: 'Kaynaklı Bilgi Testleri',
    assistantTitle: 'Kaynak Destekli Araştırma Asistanı',
    assistantPlaceholder: 'Arşivdeki herhangi bir mekân hakkında soru sorun (ör. Ayasofya ne zaman yapıldı?)',
    askButton: 'Arşive sor',
    privacy: 'Gizlilik',
    contribute: 'Katkı yap',
    adminConsole: 'Yönetim Paneli',
    dir: 'ltr',
  },
  ar: {
    navAtlas: 'الأطلس',
    navMap: 'الخريطة',
    navCameras: 'الكاميرات',
    navQuests: 'المسارات',
    navAssistant: 'المساعد',
    signIn: 'دخول',
    account: 'الحساب',
    heroKicker: 'أطلس تاريخي عالمي · جميع القارات',
    heroTitle: 'استكشف الحاضر واقرأ طبقات الماضي',
    heroDeck:
      'أرشيف عالمي موثق يضم 72 معلماً عبر 6 قارات، وكاميرات مدمجة ووضع كاميرا الواقع المعزز، وخطوطاً زمنية ودراسات معمارية ثلاثية الأبعاد.',
    exploreAtlas: 'تصفح المجموعة العالمية',
    viewMap: 'افتح خريطة العالم',
    searchPlaceholder: 'ابحث عن معلم أو دولة أو مدينة (مثال: الجيزة، الكولوسيوم، آيا صوفيا)...',
    allCities: 'كل المدن',
    allCategories: 'كل الأنواع',
    allEras: 'كل العصور',
    clearFilters: 'إعادة ضبط',
    noResults: 'لا توجد نتائج مطابقة للبحث.',
    camerasTitle: 'الكاميرات العالمية المدمجة',
    camerasSubtitle:
      'شاهد البوابات العامة المدمجة مباشرة داخل التطبيق، أو شغّل كاميرا جهازك بواجهة تاريخية مباشرة، أو اعرض صورة مرجعية مع التوقيت الشمسي المحلي.',
    openOfficialPage: 'افتح الصفحة الرسمية',
    questsTitle: 'مسارات الاستكشاف المختارة',
    quizzesTitle: 'اختبارات معرفية موثقة بالمصادر',
    assistantTitle: 'مساعد البحث الموثق',
    assistantPlaceholder: 'اسأل عن أي معلم في الأرشيف (مثال: متى بُنيت آيا صوفيا؟)',
    askButton: 'اسأل الأرشيف',
    privacy: 'الخصوصية',
    contribute: 'مساهمة',
    adminConsole: 'لوحة الإدارة',
    dir: 'rtl',
  },
};

export function formatCategoryLabel(slug: string): string {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function formatYear(year: number | null): string {
  if (year === null) return 'Undated';
  if (year < 0) return `${Math.abs(year)} BCE`;
  return `${year} CE`;
}

export function formatStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
