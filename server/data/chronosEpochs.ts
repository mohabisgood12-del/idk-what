export interface ChronosEpochDTO {
  id: string;
  labelTr: string;
  labelEn: string;
  startYear: number;
  endYear: number;
  color: string;
  summaryTr: string;
  summaryEn: string;
}

export const CHRONOS_EPOCHS: ChronosEpochDTO[] = [
  {
    id: 'prehistory-bronze',
    labelTr: 'Tarih Öncesi ve Erken Tunç',
    labelEn: 'Prehistory & Early Bronze',
    startYear: -15000,
    endYear: -1200,
    color: '#F59E0B',
    summaryTr: 'Göbeklitepe’den tarım devrimine, yazı icadı, Sümer, Eski Mısır, İndus Vadisi ve Hitit uygarlıklarının yükselişi.',
    summaryEn: 'From Göbekli Tepe and the Neolithic transition through writing, Sumer, Old Kingdom Egypt, the Indus Valley, and the Hittites.',
  },
  {
    id: 'classical',
    labelTr: 'Klasik Antik Çağ',
    labelEn: 'Classical Antiquity',
    startYear: -1200,
    endYear: 500,
    color: '#38BDF8',
    summaryTr: 'Pers, Yunan polisleri, Büyük İskender, Roma, Han Çin’i, Maurya ve Maya şehir devletlerinin felsefe ve mimari çağı.',
    summaryEn: 'The era of Achaemenid Persia, Greek city-states, Rome, Han China, Maurya India, and Classic Maya astronomy and philosophy.',
  },
  {
    id: 'medieval',
    labelTr: 'Orta Çağ ve Altın Çağlar',
    labelEn: 'Medieval & Golden Ages',
    startYear: 500,
    endYear: 1450,
    color: '#A78BFA',
    summaryTr: 'Bizans, Abbasi Bilgelik Evi, Selçuklu, Tang ve Song Çin’i, Angkor, Mali ve İnkaların bilim, ticaret ve mühendislik çağı.',
    summaryEn: 'Byzantium, the Abbasid House of Wisdom, Seljuks, Tang/Song China, Angkor, Mali, and Andean highway networks.',
  },
  {
    id: 'renaissance',
    labelTr: 'Rönesans ve Erken Modern',
    labelEn: 'Renaissance & Early Modern',
    startYear: 1450,
    endYear: 1789,
    color: '#34D399',
    summaryTr: 'Osmanlı, Safevi, Babür, İtalyan Rönesansı, matbaa, okyanus keşifleri ve bilimsel devrimin başlangıcı.',
    summaryEn: 'Ottoman, Safavid, and Mughal empires, the Italian Renaissance, printing, oceanic navigation, and the Scientific Revolution.',
  },
  {
    id: 'industrial',
    labelTr: 'Sanayi ve Modern Çağ',
    labelEn: 'Industrial & Modern Era',
    startYear: 1789,
    endYear: 1945,
    color: '#60A5FA',
    summaryTr: 'Buhar gücü, elektrik, anayasal cumhuriyetler, Türkiye Cumhuriyeti’nin kuruluşu ve modern fizik devrimi.',
    summaryEn: 'Steam power, electricity, constitutional republics, the founding of the Turkish Republic, and modern physics.',
  },
  {
    id: 'contemporary',
    labelTr: 'Çağdaş ve Uzay Çağı',
    labelEn: 'Contemporary & Space Age',
    startYear: 1945,
    endYear: 2026,
    color: '#2DD4BF',
    summaryTr: 'Bilgisayar bilimi, uydu gözlemi, uzay yolculuğu, genomik ve küresel kültürel mirasın dijital korunması.',
    summaryEn: 'Computing, satellite earth observation, spaceflight, genomics, and digital preservation of world heritage.',
  },
];
