import hagiaSophiaPhoto from '../assets/images/monument_hagia_sophia_1797755210980.jpg';
import gizaPyramidPhoto from '../assets/images/monument_giza_pyramid_1797755212273.jpg';
import colosseumPhoto from '../assets/images/monument_colosseum_1797755213996.jpg';
import parthenonPhoto from '../assets/images/monument_parthenon_1797755213255.jpg';
import tajMahalPhoto from '../assets/images/monument_taj_mahal_1797755215253.jpg';
import petraPhoto from '../assets/images/monument_petra_1797755215870.jpg';

export interface PhotorealisticMonument {
  id: string;
  slug: string;
  name: string;
  nameTr: string;
  city: string;
  country: string;
  year: string;
  era: string;
  photo: string;
  headline: string;
  headlineTr: string;
  summary: string;
  summaryTr: string;
  coords: string;
  material: string;
  heightMeters: number;
  orbitAccent: string;
  layers: {
    name: string;
    nameTr: string;
    material: string;
    detail: string;
    detailTr: string;
    depthOffset: number;
  }[];
  surprisePrompt: string;
  surprisePromptTr: string;
}

export const PHOTOREALISTIC_MONUMENTS: PhotorealisticMonument[] = [
  {
    id: 'hagia-sophia',
    slug: 'hagia-sophia',
    name: 'Hagia Sophia',
    nameTr: 'Ayasofya',
    city: 'Istanbul',
    country: 'Turkey',
    year: '537 CE',
    era: 'Byzantine & Ottoman',
    photo: hagiaSophiaPhoto,
    headline: 'A dome suspended on light',
    headlineTr: 'Işık üzerinde asılı bir kubbe',
    summary:
      'Engineered by Anthemius of Tralles and Isidore of Miletus, its 31-meter dome floats atop forty perimeter windows and four sweeping spherical pendentives.',
    summaryTr:
      'Anthemius ve İsidoros tarafından tasarlanan 31 metrelik kubbe, kırk pencere ve dört büyük pandantif üzerinde yükselir.',
    coords: '41.0086° N, 28.9802° E',
    material: 'Hollow Rhodian brick · Hydraulic mortar · Lead sheathing',
    heightMeters: 55.6,
    orbitAccent: '#1D4ED8',
    layers: [
      {
        name: 'Outer Lead Dome',
        nameTr: 'Kurşun Kubbe',
        material: '40 ribbed brick segments',
        detail: 'Low-density porous brick keeps lateral thrust within the pendentive piers.',
        detailTr: 'Hafif gözenekli tuğlalar yatay yükü pandantif ayaklarına güvenle aktarır.',
        depthOffset: 1.0,
      },
      {
        name: 'Window Ring',
        nameTr: 'Pencere Çemberi',
        material: '40 arched clerestory openings',
        detail: 'Concentrated daylight makes the masonry shell appear weightless from the nave.',
        detailTr: 'Yoğun gün ışığı kubbenin gövdeden bağımsız asılı gibi görünmesini sağlar.',
        depthOffset: 0.65,
      },
      {
        name: 'Pendentives & Half-Domes',
        nameTr: 'Pandantifler ve Yarım Kubbeler',
        material: 'Limestone & pozzolana brick',
        detail: 'Four triangular curved vaults convert circular load smoothly onto square piers.',
        detailTr: 'Dört kavisli üçgen kemer dairesel yükü kare ayaklara pürüzsüzce indirir.',
        depthOffset: 0.3,
      },
    ],
    surprisePrompt: 'Tell me the surprising secret behind Hagia Sophia’s earthquake-resistant mortar and light engineering.',
    surprisePromptTr: 'Ayasofya’nın depreme dayanıklı harcı ve ışık mühendisliği hakkında şaşırtıcı detayları anlat.',
  },
  {
    id: 'giza-pyramid',
    slug: 'great-pyramids-of-giza',
    name: 'Great Pyramid of Giza',
    nameTr: 'Gize Büyük Piramidi',
    city: 'Giza',
    country: 'Egypt',
    year: '2560 BCE',
    era: 'Old Kingdom',
    photo: gizaPyramidPhoto,
    headline: 'Precision aligned to the stars',
    headlineTr: 'Yıldızlarla hizalanan hassasiyet',
    summary:
      'Built from 2.3 million quarried limestone and granite blocks, its four sides align to true cardinal north within three-sixtieths of a degree.',
    summaryTr:
      '2,3 milyon kireçtaşı ve granit bloktan inşa edilen yapının cepheleri gerçek kuzeye derecenin yüzde beşinden az sapmayla hizalanır.',
    coords: '29.9792° N, 31.1342° E',
    material: 'Nummulitic limestone · Tura casing · Aswan granite',
    heightMeters: 146.6,
    orbitAccent: '#B45309',
    layers: [
      {
        name: 'Polished White Casing',
        nameTr: 'Parlak Beyaz Kaplama',
        material: 'Tura fine limestone',
        detail: 'Originally mirrored the desert sun across the Nile Valley with razor-flat bevels.',
        detailTr: 'Orijinalinde pürüzsüz yüzeyiyle çöl güneşini Nil Vadisi boyunca yansıtıyordu.',
        depthOffset: 1.0,
      },
      {
        name: 'Relieving Chambers',
        nameTr: 'Yük Hafifletme Odaları',
        material: '50-ton Aswan granite beams',
        detail: 'Five stacked gable compartments divert millions of tons away from the King’s Chamber.',
        detailTr: 'Üst üste beş oda milyonlarca tonluk yükü Kral Odası’ndan kenarlara dağıtır.',
        depthOffset: 0.6,
      },
      {
        name: 'Stepped Limestone Core',
        nameTr: 'Basamaklı Kireçtaşı Çekirdek',
        material: 'Gypsum-mortared local blocks',
        detail: 'Leveled directly onto a carved bedrock plateau so settlement stayed minimal.',
        detailTr: 'Doğrudan oyulmuş ana kaya platosuna oturtularak çökme en aza indirildi.',
        depthOffset: 0.25,
      },
    ],
    surprisePrompt: 'Share astonishing engineering facts about how the Great Pyramid of Giza stays level after 4,500 years.',
    surprisePromptTr: 'Gize Büyük Piramidi’nin 4.500 yıl sonra hâlâ kusursuz dengede kalmasını sağlayan sırları anlat.',
  },
  {
    id: 'colosseum',
    slug: 'colosseum',
    name: 'Colosseum',
    nameTr: 'Kolezyum',
    city: 'Rome',
    country: 'Italy',
    year: '80 CE',
    era: 'Imperial Rome',
    photo: colosseumPhoto,
    headline: 'Concrete arches engineered for crowds',
    headlineTr: 'Kalabalıklar için tasarlanmış kemerler',
    summary:
      'Eighty numbered vaulted entrances allowed 50,000 spectators to fill or evacuate the elliptical travertine amphitheater in under fifteen minutes.',
    summaryTr:
      'Seksen numaralı kemerli giriş, 50.000 seyircinin on beş dakikadan kısa sürede stadyumu doldurup boşaltmasını sağlıyordu.',
    coords: '41.8902° N, 12.4922° E',
    material: 'Travertine · Volcanic tuff · Roman concrete',
    heightMeters: 48.5,
    orbitAccent: '#9A3412',
    layers: [
      {
        name: 'Velarium Sun Sail Ring',
        nameTr: 'Velarium Güneşlik Çemberi',
        material: '240 timber masts & linen',
        detail: 'Roman sailors rigged retractable shade awnings above the top attic cornice.',
        detailTr: 'Romalı denizciler üst çatı kornişi boyunca açılıp kapanan gölgelikler gererdi.',
        depthOffset: 1.0,
      },
      {
        name: 'Tiered Arcade Orders',
        nameTr: 'Katmanlı Kemer Dizileri',
        material: 'Travertine piers + iron clamps',
        detail: 'Transitions from Tuscan to Ionic to Corinthian columns to balance weight and rhythm.',
        detailTr: 'Ağırlık ve estetik için Toskana, İyon ve Korint düzenleri yukarı doğru hafifler.',
        depthOffset: 0.62,
      },
      {
        name: 'Hypogeum Substage',
        nameTr: 'Hypogeum Yeraltı Ağı',
        material: 'Two-level brick corridors',
        detail: 'Counterweight capstans lifted scenery, trapdoors, and performers straight onto the sand.',
        detailTr: 'Ağırlıklı vinçler dekorları ve kapakları doğrudan arena kumuna yükseltiyordu.',
        depthOffset: 0.28,
      },
    ],
    surprisePrompt: 'What hidden engineering systems powered the Colosseum’s retractable roof and underground elevators?',
    surprisePromptTr: 'Kolezyum’un açılır gölgelik ve yeraltı asansör sistemleri nasıl çalışıyordu?',
  },
  {
    id: 'parthenon',
    slug: 'acropolis-of-athens',
    name: 'Parthenon',
    nameTr: 'Parthenon',
    city: 'Athens',
    country: 'Greece',
    year: '432 BCE',
    era: 'Classical Greece',
    photo: parthenonPhoto,
    headline: 'Perfection carved from subtle curves',
    headlineTr: 'İnce eğrilerle oyulmuş kusursuzluk',
    summary:
      'There is virtually not a single dead-straight horizontal line in the Parthenon—every platform gently domes and every marble column leans inward.',
    summaryTr:
      'Parthenon’da neredeyse hiç tamamen düz yatay çizgi yoktur; her platform hafifçe kabarır ve her sütun içeri eğilir.',
    coords: '37.9715° N, 23.7257° E',
    material: 'Pentelic marble · Lead-sheathed iron clamps',
    heightMeters: 13.7,
    orbitAccent: '#0369A1',
    layers: [
      {
        name: 'Sculpted Entablature',
        nameTr: 'Oymalı Arşitrav ve Friz',
        material: 'Painted Pentelic marble',
        detail: 'Originally alive with mineral blues, ochre, and vermilion pigments.',
        detailTr: 'Orijinalinde mavi, aşıboyası ve kırmızı mineral boyalarla canlıydı.',
        depthOffset: 0.96,
      },
      {
        name: 'Entasis Doric Columns',
        nameTr: 'Entasis Dor Sütunları',
        material: 'Stacked marble drums',
        detail: 'Slight convex swelling tricks the human eye into perceiving absolute straightness.',
        detailTr: 'Hafif dışbükey kavisi insan gözüne kusursuz düzlük algısı verir.',
        depthOffset: 0.58,
      },
      {
        name: 'Curved Stylobate Base',
        nameTr: 'Kavisli Stilobat Tabanı',
        material: 'Interlocked ashlar marble',
        detail: 'Rises 11 cm at center along the long flanks to shed rain and counter optical sag.',
        detailTr: 'Yağmur suyunu akıtmak ve optik çökmeyi dengelemek için ortada 11 cm yükselir.',
        depthOffset: 0.22,
      },
    ],
    surprisePrompt: 'Explain the optical illusions intentionally carved into the Parthenon by Ictinus and Callicrates.',
    surprisePromptTr: 'Parthenon’a bilinçli olarak işlenen optik yanılsamaları anlat.',
  },
  {
    id: 'taj-mahal',
    slug: 'taj-mahal',
    name: 'Taj Mahal',
    nameTr: 'Tac Mahal',
    city: 'Agra',
    country: 'India',
    year: '1653 CE',
    era: 'Mughal Empire',
    photo: tajMahalPhoto,
    headline: 'Mirror symmetry in glowing marble',
    headlineTr: 'Işıldayan mermerde ayna simetrisi',
    summary:
      'Constructed from luminous translucent Makrana marble inlaid with jade, jasper, and lapis lazuli, its color shifts gently from rose dawn to pearl noon.',
    summaryTr:
      'Yeşim, jasper ve lacivert taşı işlenmiş yarı saydam Makrana mermeri gün doğuşunda pembeye, öğlen inci beyazına döner.',
    coords: '27.1751° N, 78.0421° E',
    material: 'Makrana white marble · Pietra dura · Red sandstone',
    heightMeters: 73.0,
    orbitAccent: '#4338CA',
    layers: [
      {
        name: 'Double Onion Dome',
        nameTr: 'Çift Kabuklu Kubbe',
        material: '35-meter marble outer shell',
        detail: 'Inner vault keeps interior acoustics warm while the tall outer shell commands the sky.',
        detailTr: 'İç kubbe akustiği yumuşatırken dış kubbe gökyüzünde anıtsal bir oran kurar.',
        depthOffset: 1.0,
      },
      {
        name: 'Outward-Tilted Minarets',
        nameTr: 'Dışa Eğimli Minareler',
        material: 'Marble-clad masonry towers',
        detail: 'Each minaret leans roughly 2 degrees outward so quakes push debris clear of the tomb.',
        detailTr: 'Her minare depremde türbeden uzağa düşmesi için yaklaşık 2 derece dışa eğimlidir.',
        depthOffset: 0.62,
      },
      {
        name: 'Timber-Well Foundation',
        nameTr: 'Ahşap Kuyulu Temel',
        material: 'River-fed masonry wells',
        detail: 'Ebony and sal timber submerged below the Yamuna water table resists decay indefinitely.',
        detailTr: 'Yamuna Nehri su seviyesinin altındaki ahşap kazıklar çürümeye karşı yüzyıllardır dayanır.',
        depthOffset: 0.28,
      },
    ],
    surprisePrompt: 'Share the fascinating engineering trick behind the Taj Mahal’s riverbank foundation and tilting minarets.',
    surprisePromptTr: 'Tac Mahal’in nehir kıyısı temeli ve dışa eğimli minarelerinin sırrını anlat.',
  },
  {
    id: 'petra',
    slug: 'petra-al-khazneh',
    name: 'Al-Khazneh, Petra',
    nameTr: 'El-Hazne, Petra',
    city: 'Wadi Musa',
    country: 'Jordan',
    year: '1st c. CE',
    era: 'Nabataean Kingdom',
    photo: petraPhoto,
    headline: 'A classical facade carved top-down',
    headlineTr: 'Yukarıdan aşağı oyulan taş cephe',
    summary:
      'Nabataean sculptors carved this 40-meter Hellenistic treasury straight out of living desert sandstone, starting at the upper urn with zero scaffolding.',
    summaryTr:
      'Nebati ustalar 40 metrelik bu cepheyi iskele kurmadan, doğrudan üstteki vazo hizasından başlayıp aşağı doğru yontarak çıkardı.',
    coords: '30.3222° N, 35.4519° E',
    material: 'Monolithic Umm Ishrin rose sandstone',
    heightMeters: 39.2,
    orbitAccent: '#BE123C',
    layers: [
      {
        name: 'Upper Tholos & Urn',
        nameTr: 'Üst Tholos ve Vazo',
        material: 'Monolithic living cliff',
        detail: 'Carved first from natural horizontal ledges so workers always stood on solid rock.',
        detailTr: 'İşçilerin sağlam kaya üzerinde çalışması için önce üst katmanlar yontuldu.',
        depthOffset: 0.96,
      },
      {
        name: 'Corinthian Portico',
        nameTr: 'Korint Revaklı Cephe',
        material: 'Carved fluted columns',
        detail: 'Footholds chiseled into cliff margins remain visible today as mason ladders.',
        detailTr: 'Yan kaya yüzeylerindeki oyuk basamaklar ustaların merdiveni olarak hâlâ görülebilir.',
        depthOffset: 0.56,
      },
      {
        name: 'Flash-Flood Channels',
        nameTr: 'Sel Suyu Kanalları',
        material: 'Terracotta pipe networks',
        detail: 'Hidden rock-cut gutters diverted desert flash floods into subterranean cisterns.',
        detailTr: 'Kayaya oyulu gizli oluklar çöl sellerini yeraltı sarnıçlarına yönlendiriyordu.',
        depthOffset: 0.22,
      },
    ],
    surprisePrompt: 'How did Nabataean engineers carve Petra’s Treasury without scaffolding and protect it from desert floods?',
    surprisePromptTr: 'Nebatiler Petra El-Hazne’yi iskele olmadan nasıl oydu ve çöl sellerinden nasıl korudu?',
  },
];
