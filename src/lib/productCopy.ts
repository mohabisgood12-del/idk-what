import type { Language } from '../../shared/contracts.ts';

export interface ProductCopy {
  navLearn: string;
  navGames: string;
  navStudio: string;
  navPassport: string;
  navVoyages: string;
  navCurate: string;
  navSoundscape: string;
  navChronicle: string;
  navWebsites: string;
  suiteHeading: string;
  suiteSubheading: string;
  learnKicker: string;
  learnTitle: string;
  learnDeck: string;
  curriculumTab: string;
  flashcardsTab: string;
  simulationLabel: string;
  listenLesson: string;
  stopAudio: string;
  markCompleted: string;
  completedBadge: string;
  lessonCheckTitle: string;
  submitCheck: string;
  flipCardPrompt: string;
  needPractice: string;
  masteredIt: string;
  shuffleDeck: string;
  deckProgress: string;
  gamesKicker: string;
  gamesTitle: string;
  gamesDeck: string;
  dailyChallengeTitle: string;
  dailyChallengeDesc: string;
  dailyCompleted: string;
  playDaily: string;
  playNow: string;
  playAgain: string;
  backToArcade: string;
  bestScore: string;
  scoreLabel: string;
  roundLabel: string;
  streakLabel: string;
  timerLabel: string;
  chronoTitle: string;
  chronoDesc: string;
  chronoPrompt: string;
  lockYear: string;
  actualYear: string;
  yearError: string;
  pinpointTitle: string;
  pinpointDesc: string;
  pinpointPrompt: string;
  lockPin: string;
  distanceError: string;
  matchTitle: string;
  matchDesc: string;
  matchPairsFound: string;
  matchMoves: string;
  outlawTitle: string;
  outlawDesc: string;
  outlawPrompt: string;
  scrambleTitle: string;
  scrambleDesc: string;
  capitalTitle: string;
  capitalDesc: string;
  duelTitle: string;
  duelDesc: string;
  excavateTitle: string;
  excavateDesc: string;
  nextRound: string;
  finishGame: string;
  studioKicker: string;
  studioTitle: string;
  studioDeck: string;
  compareMonuments: string;
  compareCivs: string;
  posterAtelier: string;
  randomDuel: string;
  leftSlot: string;
  rightSlot: string;
  gapYears: string;
  distanceApart: string;
  downloadPoster: string;
  posterStyle: string;
  passportKicker: string;
  passportTitle: string;
  passportDeck: string;
  stampsHeading: string;
  recordsHeading: string;
  unlockedLabel: string;
  lockedLabel: string;
  levelLabel: string;
  xpLabel: string;
  openModule: string;
}

const EN_COPY: ProductCopy = {
  navLearn: 'Academy',
  navGames: 'Arcade',
  navStudio: 'Compare Studio',
  navPassport: 'Field Passport',
  navVoyages: 'Expeditions',
  navCurate: 'Curator Gallery',
  navSoundscape: 'Acoustic Lab',
  navChronicle: 'Time Chronicle',
  navWebsites: 'Topics',
  suiteHeading: 'Academy, Arcade & Atlas Topics',
  suiteSubheading: 'Explore architectural engineering, play historical minigames, read interactive subject pages, curate exhibitions, and trace global voyages.',
  learnKicker: 'HERITAGE ACADEMY',
  learnTitle: 'Architectural & Historical Learning Lab',
  learnDeck: 'Explore interactive structural simulations, voice-narrated dossiers, and spaced-repetition flashcards built from the live global atlas.',
  curriculumTab: 'Interactive Modules',
  flashcardsTab: 'Flashcard Deck',
  simulationLabel: 'Live Structural Simulation',
  listenLesson: 'Listen Narration',
  stopAudio: 'Stop Audio',
  markCompleted: 'Complete Module (+60 XP)',
  completedBadge: 'Completed',
  lessonCheckTitle: 'Module Check',
  submitCheck: 'Check Answer',
  flipCardPrompt: 'Click card to inspect historical summary',
  needPractice: 'Need Practice',
  masteredIt: 'Mastered (+15 XP)',
  shuffleDeck: 'Shuffle Deck',
  deckProgress: 'Mastered in Archive',
  gamesKicker: 'HERITAGE ARCADE',
  gamesTitle: 'Chronicle & Atlas Minigames',
  gamesDeck: 'Interactive historical challenges spanning puzzles, logic grids, acoustics, strategy sims, coordinates, and thousands of historical figures.',
  dailyChallengeTitle: 'Daily Global Dispatch',
  dailyChallengeDesc: 'Seeded 5-round Chrono & Atlas run refreshed every UTC day (+80 bonus XP).',
  dailyCompleted: 'Daily Completed',
  playDaily: 'Play Daily Run',
  playNow: 'Play Mode',
  playAgain: 'Play Again',
  backToArcade: 'All Games',
  bestScore: 'Best',
  scoreLabel: 'Score',
  roundLabel: 'Round',
  streakLabel: 'Streak',
  timerLabel: 'Time',
  chronoTitle: 'Chrono Guesser',
  chronoDesc: 'Pinpoint the construction year or birth century of an artifact or figure on the timeline.',
  chronoPrompt: 'Slide to estimate the founding or birth year:',
  lockYear: 'Lock Guess',
  actualYear: 'Actual Year',
  yearError: 'Delta',
  pinpointTitle: 'Atlas Pinpoint',
  pinpointDesc: 'Drop a survey pin on the world coordinate grid using architectural and era clues.',
  pinpointPrompt: 'Click anywhere on the world grid to place your pin:',
  lockPin: 'Confirm Coordinates',
  distanceError: 'Distance Error',
  matchTitle: 'Relic Match',
  matchDesc: 'Pair world monuments with their historic cities and eras before the timer climbs.',
  matchPairsFound: 'Pairs',
  matchMoves: 'Moves',
  outlawTitle: 'Era Outlaw',
  outlawDesc: 'Spot the single figure or monument that belongs to a different historical epoch in 45 seconds.',
  outlawPrompt: 'Three belong together. Select the chronological outsider:',
  scrambleTitle: 'Cipher Unscrambler',
  scrambleDesc: 'Decode scrambled monument titles letter by letter using archival plate clues and hints.',
  capitalTitle: 'Imperial Capitals',
  capitalDesc: 'Match 8 ancient and medieval civilizations to their true historic capital cities under speed bonus.',
  duelTitle: 'Older or Newer?',
  duelDesc: 'Rapid-fire comparative timeline duel: pick which monument or figure came earlier in history.',
  excavateTitle: 'Strata Excavation',
  excavateDesc: 'Probe a 5x5 archaeological dig grid using radar proximity readings to unearth 4 hidden relics.',
  nextRound: 'Next Round',
  finishGame: 'Finish Run',
  studioKicker: 'COMPARATIVE STUDIO',
  studioTitle: 'Monument & Civilization Comparator',
  studioDeck: 'Place any two monuments or empires side by side across centuries, great-circle distance, and custom field posters.',
  compareMonuments: 'Monument vs Monument',
  compareCivs: 'Civilization vs Civilization',
  posterAtelier: 'Field Poster Atelier',
  randomDuel: 'Surprise Pair',
  leftSlot: 'Specimen A',
  rightSlot: 'Specimen B',
  gapYears: 'Chronological Gap',
  distanceApart: 'Great-Circle Distance',
  downloadPoster: 'Download PNG Poster',
  posterStyle: 'Print Edition',
  passportKicker: 'EXPLORER CREDENTIAL',
  passportTitle: 'Field Passport & Mastery Ledger',
  passportDeck: 'Your verified study modules, mastered archive cards, arcade personal bests, creative site visits, AI conversations, and collectible stamps.',
  stampsHeading: 'Field Stamps',
  recordsHeading: 'Arcade Personal Bests',
  unlockedLabel: 'Unlocked',
  lockedLabel: 'Locked',
  levelLabel: 'Tier',
  xpLabel: 'XP',
  openModule: 'Launch',
};

const TR_COPY: ProductCopy = {
  navLearn: 'Akademi',
  navGames: 'Oyunlar',
  navStudio: 'Karşılaştırma',
  navPassport: 'Pasaport',
  navVoyages: 'Keşif Rotaları',
  navCurate: 'Sergi Küratörü',
  navSoundscape: 'Akustik Lab',
  navChronicle: 'Zaman Gazetesi',
  navWebsites: 'Konular',
  suiteHeading: 'Akademi, Oyunlar ve Atlas Konuları',
  suiteSubheading: 'Mimariyi öğrenin, tarih mini oyunları oynayın, etkileşimli konu sayfalarını keşfedin, sergi kurun ve rotaları gezin.',
  learnKicker: 'MİRAS AKADEMİSİ',
  learnTitle: 'Mimari ve Tarih Öğrenme Laboratuvarı',
  learnDeck: 'Canlı küresel atlastan beslenen etkileşimli yapı simülasyonlarını, sesli anlatımları ve bilgi kartlarını keşfedin.',
  curriculumTab: 'Etkileşimli Modüller',
  flashcardsTab: 'Bilgi Kartları',
  simulationLabel: 'Canlı Yapısal Simülasyon',
  listenLesson: 'Sesli Dinle',
  stopAudio: 'Sesi Durdur',
  markCompleted: 'Modülü Tamamla (+60 XP)',
  completedBadge: 'Tamamlandı',
  lessonCheckTitle: 'Modül Kontrolü',
  submitCheck: 'Yanıtı Kontrol Et',
  flipCardPrompt: 'Tarihsel özeti görmek için karta dokunun',
  needPractice: 'Tekrar Gerekiyor',
  masteredIt: 'Öğrendim (+15 XP)',
  shuffleDeck: 'Desteyi Karıştır',
  deckProgress: 'Arşivde Öğrenilen',
  gamesKicker: 'MİRAS OYUN ALANI',
  gamesTitle: 'Kronoloji ve Atlas Mini Oyunları',
  gamesDeck: 'Gerçek anıtlar, mantık bulmacaları, strateji simülasyonları, koordinatlar ve binlerce tarihsel şahsiyetle özgün oyunlar.',
  dailyChallengeTitle: 'Günün Küresel Görevi',
  dailyChallengeDesc: 'Her gün yenilenen 5 turluk Kronoloji koşusu (+80 bonus XP).',
  dailyCompleted: 'Bugün Tamamlandı',
  playDaily: 'Günün Oyununu Başlat',
  playNow: 'Oyna',
  playAgain: 'Tekrar Oyna',
  backToArcade: 'Tüm Oyunlar',
  bestScore: 'Rekor',
  scoreLabel: 'Puan',
  roundLabel: 'Tur',
  streakLabel: 'Seri',
  timerLabel: 'Süre',
  chronoTitle: 'Zaman Avcısı',
  chronoDesc: 'Bir yapının inşa yılını veya tarihsel bir şahsiyetin doğum dönemini zaman çizelgesinde tahmin edin.',
  chronoPrompt: 'İnşa veya doğum yılını tahmin etmek için sürükleyin:',
  lockYear: 'Tahmini Kilitle',
  actualYear: 'Gerçek Yıl',
  yearError: 'Fark',
  pinpointTitle: 'Atlas İğnesi',
  pinpointDesc: 'Mimari ve dönem ipuçlarından yararlanarak dünya koordinat ağına pini yerleştirin.',
  pinpointPrompt: 'Konumu tahmin etmek için dünya haritasına tıklayın:',
  lockPin: 'Koordinatı Onayla',
  distanceError: 'Mesafe Farkı',
  matchTitle: 'Yadigâr Eşleştirme',
  matchDesc: 'Dünya anıtlarını şehirleri ve dönemleriyle eşleştirerek hafızanızı sınayın.',
  matchPairsFound: 'Eşleşme',
  matchMoves: 'Hamle',
  outlawTitle: 'Anakronizm Avı',
  outlawDesc: '45 saniyede farklı bir tarihsel çağa ait tek yapıyı veya kişiyi yakalayın.',
  outlawPrompt: 'Üçü aynı döneme ait. Zaman dışı olanı seçin:',
  scrambleTitle: 'Yazıt Şifresi',
  scrambleDesc: 'Görsel ve ülke ipuçlarından yararlanarak karışık harflerden anıt adını çözün.',
  capitalTitle: 'İmparatorluk Başkentleri',
  capitalDesc: 'Antik ve orta çağ medeniyetlerini gerçek tarihî başkentleriyle eşleştirin.',
  duelTitle: 'Hangisi Daha Eski?',
  duelDesc: 'Hızlı düello: Yan yana gelen iki anıt veya şahsiyetten tarihte önce olanı seçin.',
  excavateTitle: 'Arkeolojik Kazı',
  excavateDesc: '5x5 kazı alanında radar mesafe sinyalleriyle 4 gizli eseri en az kazıda çıkarın.',
  nextRound: 'Sonraki Tur',
  finishGame: 'Oyunu Bitir',
  studioKicker: 'KARŞILAŞTIRMA STÜDYOSU',
  studioTitle: 'Anıt ve Medeniyet Kıyaslama Stüdyosu',
  studioDeck: 'İki anıtı veya imparatorluğu yüzyıllar, kuş uçuşu mesafe ve özel baskı saha posterleriyle yan yana inceleyin.',
  compareMonuments: 'Anıt ve Anıt',
  compareCivs: 'Medeniyet ve Medeniyet',
  posterAtelier: 'Saha Posteri Atölyesi',
  randomDuel: 'Rastgele Eşleşme',
  leftSlot: 'Örnek A',
  rightSlot: 'Örnek B',
  gapYears: 'Kronolojik Fark',
  distanceApart: 'Kuş Uçuşu Mesafe',
  downloadPoster: 'PNG Posteri İndir',
  posterStyle: 'Baskı Teması',
  passportKicker: 'KEŞİFÇİ KİMLİĞİ',
  passportTitle: 'Saha Pasaportu ve Ustalık Defteri',
  passportDeck: 'Tamamlanan akademi modülleri, öğrenilen kartlar, oyun rekorlarınız, yaratıcı site ziyaretleriniz, AI sohbetleriniz ve miras damgalarınız.',
  stampsHeading: 'Saha Damgaları',
  recordsHeading: 'Oyun Rekorları',
  unlockedLabel: 'Kazanıldı',
  lockedLabel: 'Kilitli',
  levelLabel: 'Seviye',
  xpLabel: 'XP',
  openModule: 'Aç',
};

export function getProductCopy(lang: Language): ProductCopy {
  if (lang === 'tr') return TR_COPY;
  return EN_COPY;
}
