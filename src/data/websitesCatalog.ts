import type { DomainArtKind } from '../lib/domainArt.ts';

export type WebsiteCategory =
  | 'architecture'
  | 'scholars'
  | 'pigments'
  | 'scripts'
  | 'trade'
  | 'acoustics-skies';

export type WebsiteEngineType =
  | 'blueprint'
  | 'salon'
  | 'pigment'
  | 'script'
  | 'trade'
  | 'organ'
  | 'cosmos'
  | 'atlas';

export interface CreativeWebsiteDef {
  slug: string;
  category: WebsiteCategory;
  engine: WebsiteEngineType;
  title: string;
  tagline: string;
  essay: string;
  atlasQuery: string;
  yearRange: string;
  themeAccent: string;
  artKind: DomainArtKind;
  spec: {
    // Blueprint
    spanMeters?: number;
    material?: string;
    hotspots?: { label: string; detail: string }[];
    // Pigment
    swatches?: { name: string; hex: string; origin: string }[];
    // Script
    scriptMode?: 'roman' | 'babylonian' | 'quipu' | 'runic';
    sampleInput?: string;
    // Organ / Acoustics
    freqs?: { note: string; hz: number }[];
    rt60?: string;
    // Trade
    goods?: { name: string; baseSilver: number; unitKg: number }[];
    // Cosmos
    latitude?: number;
    observatoryCity?: string;
    // Salon
    theses?: { speaker: string; claim: string; counterpoint: string }[];
    // Atlas
    coords?: { lat: number; lng: number; elevM: number; climate: string };
  };
}

export const WEBSITE_CATEGORY_LABELS: Record<
  WebsiteCategory,
  { en: string; tr: string; descEn: string; descTr: string }
> = {
  architecture: {
    en: 'Engineering & Vaults',
    tr: 'Mühendislik ve Kubbeler',
    descEn: 'Interactive stress blueprints, hydraulic aqueducts, and stone equilibrium labs.',
    descTr: 'Etkileşimli yapı planları, su kemerleri ve taş denge laboratuvarları.',
  },
  scholars: {
    en: 'Scholar Salons',
    tr: 'Bilgin Meclisleri',
    descEn: 'Debate propositions from House of Wisdom, Renaissance workshops, and imperial academies.',
    descTr: 'Beytülhikme, Rönesans atölyeleri ve kadim akademilerden tartışma meclisleri.',
  },
  pigments: {
    en: 'Pigments & Atelier',
    tr: 'Renk ve Atölye',
    descEn: 'Blend ground lapis lazuli, Tyrian purple, cinnabar, and botanical dyes.',
    descTr: 'Lacivert taşı, Sur moru, zencefre ve doğal boyaları harmanlayın.',
  },
  scripts: {
    en: 'Scripts & Ciphers',
    tr: 'Yazıt ve Şifreler',
    descEn: 'Convert modern text & numerals into Babylonian base-60, Roman inscriptions, Quipu knots, and runes.',
    descTr: 'Modern metin ve sayıları Babil, Roma, Quipu düğüm ve runik yazılara dönüştürün.',
  },
  trade: {
    en: 'Trade & Voyages',
    tr: 'Ticaret ve Rotalar',
    descEn: 'Simulate Silk Road caravans, Hansa timber cogs, and Indian Ocean monsoon manifests.',
    descTr: 'İpek Yolu kervanlarını, Hansa gemilerini ve muson ticareti yüklerini hesaplayın.',
  },
  'acoustics-skies': {
    en: 'Acoustics & Skies',
    tr: 'Akustik ve Gökyüzü',
    descEn: 'Play ancient modal scales in Web Audio and trace solar gnomon shadows across latitudes.',
    descTr: 'Kadim makamları canlı dinleyin ve enlemlere göre güneş saati gölgelerini izleyin.',
  },
};

export const WEBSITES_CATALOG: CreativeWebsiteDef[] = [
  // === 1–9: ENGINEERING & VAULTS ===
  {
    slug: 'sinan-masonry-lab',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Sinan’s Seismic Masonry Studio',
    tagline: 'Test lead-damped pendentives and grand mosque dome thrust ratios.',
    essay: 'Ottoman Chief Architect Mimar Sinan stabilized 27-meter domes above earthquake faults by flanking a central shell with semi-domes and hollow terracotta jar acoustics.',
    atlasQuery: 'Suleymaniye Mosque',
    yearRange: '1550–1557 CE',
    themeAccent: '#38BDF8',
    artKind: 'monument',
    spec: {
      spanMeters: 27,
      material: 'Cut Küfeki Limestone & Lead Sheets',
      hotspots: [
        { label: 'Central Pier', detail: 'Four elephant piers carry vertical thrust straight to bedrock.' },
        { label: 'Semi-Dome Skirt', detail: 'Flanking half-domes dissipate outward hoop tension.' },
        { label: 'Pendentive Shell', detail: 'Spherical triangles transition square bay to circular drum.' },
      ],
    },
  },
  {
    slug: 'pantheon-oculus-optics',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Pantheon Ocular Vault Press',
    tagline: 'Inspect Rome’s unreinforced coffered concrete hemisphere.',
    essay: 'Roman engineers varied aggregate weight from heavy travertine at the base to volcanic pumice around the 8.9-meter open oculus ring.',
    atlasQuery: 'Pantheon',
    yearRange: '125 CE',
    themeAccent: '#F59E0B',
    artKind: 'monument',
    spec: {
      spanMeters: 43,
      material: 'Graded Roman Pozzolana Concrete',
      hotspots: [
        { label: 'Open Oculus', detail: 'Compression ring eliminates dead load right at the crown.' },
        { label: 'Sunken Coffers', detail: 'Five stepped rings shave structural weight without losing stiffness.' },
        { label: 'Step Rings', detail: 'Seven external brick haunches brace lower lateral shear.' },
      ],
    },
  },
  {
    slug: 'nimes-aqueduct-hydraulics',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Pont du Gard Gradient Ledger',
    tagline: 'Explore 50-kilometer Roman water channels sloped at 24 cm per km.',
    essay: 'Roman surveyors leveled triple-tiered limestone arcades using chorobates water sights to keep spring water flowing under gravity for centuries.',
    atlasQuery: 'Pont du Gard',
    yearRange: '40–60 CE',
    themeAccent: '#06B6D4',
    artKind: 'monument',
    spec: {
      spanMeters: 49,
      material: 'Dry-Fitted Yellow Molasse Ashlar',
      hotspots: [
        { label: 'Specus Channel', detail: 'Lined with hydraulic opus signinum plaster to stay watertight.' },
        { label: '6-Ton Voussoirs', detail: 'Precision wedged blocks lock without mortar.' },
        { label: 'Cutwater Piers', detail: 'Triangular stone noses split seasonal Gardon floods.' },
      ],
    },
  },
  {
    slug: 'angkor-baray-hydrology',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Angkor Monsoon Reservoir Matrix',
    tagline: 'Balance tropical canal embankments, laterite spillways, and rice basins.',
    essay: 'Khmer hydraulic engineers transformed Angkor into the largest low-density urban complex of the medieval world through interconnected rectangular barays.',
    atlasQuery: 'Angkor Wat',
    yearRange: '802–1431 CE',
    themeAccent: '#10B981',
    artKind: 'civilization',
    spec: {
      spanMeters: 65,
      material: 'Laterite Core & Dressed Sandstone',
      hotspots: [
        { label: 'West Baray Dike', detail: 'Holds 50 million cubic meters of monsoon runoff for dry-season irrigation.' },
        { label: 'Perimeter Moat', detail: 'Stabilizes the high sandy water table beneath central temple towers.' },
        { label: 'Naga Causeway', detail: 'Spans axial drainage channels in ceremonial symmetry.' },
      ],
    },
  },
  {
    slug: 'brunelleschi-herringbone-dome',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Duomo Herringbone Timberlessness',
    tagline: 'Study Florence’s self-supporting double brick shell without wooden centering.',
    essay: 'Filippo Brunelleschi invented vertical spina di pesce brickwork courses that locked each rising ring before scaffolding could ever collapse.',
    atlasQuery: 'Florence',
    yearRange: '1420–1436 CE',
    themeAccent: '#FB7185',
    artKind: 'monument',
    spec: {
      spanMeters: 45,
      material: 'Terracotta Brick & Pietra Forte Chain',
      hotspots: [
        { label: 'Herringbone Bricks', detail: 'Vertical keys bite into horizontal beds to halt inward sliding.' },
        { label: 'Inner / Outer Shell', detail: 'Hollow cavity cuts weight by a third and hides maintenance stairs.' },
        { label: 'Chestnut Tension Chain', detail: '24 timber beams clamped with iron pins resist outward burst.' },
      ],
    },
  },
  {
    slug: 'machu-picchu-seismic-ashlar',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Inca Dancing Ashlar Simulator',
    tagline: 'See how polygonal granite blocks settle back after Andean tremors.',
    essay: 'Inca master masons shaped interlocking polyhedral walls with slightly battered inward slopes that dance briefly during earthquakes and lock back together.',
    atlasQuery: 'Machu Picchu',
    yearRange: '1450 CE',
    themeAccent: '#A78BFA',
    artKind: 'monument',
    spec: {
      spanMeters: 22,
      material: 'Mortarless Andean Granite',
      hotspots: [
        { label: 'L-Shaped Corner Locks', detail: 'Steps carved across corners prevent vertical seam tearing.' },
        { label: '13-Degree Batter', detail: 'Inward taper shifts gravity toward the hill slope.' },
        { label: 'Sub-Terrace Gravel', detail: 'Crushed granite drainage beds carry 1.8m annual rainfall safely away.' },
      ],
    },
  },
  {
    slug: 'petra-siq-flash-dams',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Nabataean Sandstone Cistern Atlas',
    tagline: 'Map subterranean rock-cut pipes channeling desert flash floods.',
    essay: 'By sealing terraced canyon basins and ceramic pipe conduits across Petra, the Nabataeans sustained vineyards and fountains deep in Jordan’s rose desert.',
    atlasQuery: 'Petra',
    yearRange: '300 BCE–106 CE',
    themeAccent: '#F97316',
    artKind: 'monument',
    spec: {
      spanMeters: 38,
      material: 'Carved Sandstone & Terracotta Piping',
      hotspots: [
        { label: 'Diversion Tunnel', detail: '88-meter bypass protects the Siq canyon from winter torrents.' },
        { label: 'Pressurized Clay Pipe', detail: 'Socketed jars sealed with lime-ash mortar withstand head pressure.' },
        { label: 'Subsurface Cistern', detail: 'Shaded rock reservoirs cut evaporation by over 90%.' },
      ],
    },
  },
  {
    slug: 'gotland-cog-shipyard',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Baltic Clinker Hull & Windlass',
    tagline: 'Inspect overlapping oak strakes and sternpost rudders of the Hanseatic seas.',
    essay: 'Flat-bottomed northern cogs combined high cargo capacity with shallow beaching versatility across Visby, Lübeck, and Novgorod.',
    atlasQuery: 'Baltic',
    yearRange: '1250–1450 CE',
    themeAccent: '#60A5FA',
    artKind: 'district',
    spec: {
      spanMeters: 28,
      material: 'Quarter-Sawn Baltic Oak & Pine Tar',
      hotspots: [
        { label: 'Flush Bottom Strakes', detail: 'Lets vessels sit upright on tidal harbor flats at low tide.' },
        { label: 'Sternpost Rudder', detail: 'Centerline pintles outperform fragile side steering oars in swells.' },
        { label: 'Single Square Sail', detail: 'Reef points adapt wind canvas swiftly in sudden squalls.' },
      ],
    },
  },
  {
    slug: 'yazd-qanat-windcatcher',
    category: 'architecture',
    engine: 'blueprint',
    title: 'Persian Badgir & Qanat Cooling',
    tagline: 'Pass desert breezes across underground snow-fed water channels.',
    essay: 'Paired wind towers and deep qanat aqueducts dropped mudbrick indoor temperatures by 14°C in Yazd without a single mechanical compressor.',
    atlasQuery: 'Persepolis',
    yearRange: '500 BCE–1700 CE',
    themeAccent: '#34D399',
    artKind: 'civilization',
    spec: {
      spanMeters: 34,
      material: 'Sun-Baked Straw Mudbrick (Kahgel)',
      hotspots: [
        { label: 'Multi-Directional Shaft', detail: 'Captures cool high-altitude breeze from any azimuth.' },
        { label: 'Qanat Evaporative Well', detail: 'Humidifies descending dry desert air above subterranean stream.' },
        { label: 'Thermal Dome Vent', detail: 'Solar stack effect expels warm ceiling air at noon.' },
      ],
    },
  },

  // === 10–17: SCHOLAR SALONS ===
  {
    slug: 'baghdad-house-of-wisdom',
    category: 'scholars',
    engine: 'salon',
    title: 'Bayt al-Hikma Translation Hall',
    tagline: 'Step inside 9th-century Baghdad debates on algebra, optics, and astronomy.',
    essay: 'Polylingual scholars in Abbasid Baghdad synthesized Greek geometry, Indian positional numerals, and Persian star tables into foundational mathematical treatises.',
    atlasQuery: 'Al-Khwarizmi',
    yearRange: '786–860 CE',
    themeAccent: '#FBBF24',
    artKind: 'figure',
    spec: {
      theses: [
        {
          speaker: 'Muhammad ibn Musa al-Khwarizmi',
          claim: 'Every quadratic unknown can be balanced symmetrically into general algorithmic rules.',
          counterpoint: 'Traditional surveyors still rely on problem-by-problem geometric diagrams.',
        },
        {
          speaker: 'Al-Kindi',
          claim: 'Natural philosophy progresses only when rational proof tests inherited authorities.',
          counterpoint: 'Strict literati warn against mixing foreign logic with established philology.',
        },
        {
          speaker: 'Banu Musa Brothers',
          claim: 'Self-regulating pneumatic valves can play flutes and pour mixed fluids autonomously.',
          counterpoint: 'Artisans ask whether automata hold civic utility beyond royal courts.',
        },
      ],
    },
  },
  {
    slug: 'alexandria-mouseion-scrolls',
    category: 'scholars',
    engine: 'salon',
    title: 'Mouseion of Alexandria Commons',
    tagline: 'Compare Eratosthenes’ Earth circumference with Archimedes’ lever proofs.',
    essay: 'Funded by Ptolemaic patronage, scholars along Alexandria’s harbor measured solar solstice angles in Syene and built pneumatic steam spheres.',
    atlasQuery: 'Archimedes',
    yearRange: '295–48 BCE',
    themeAccent: '#38BDF8',
    artKind: 'figure',
    spec: {
      theses: [
        {
          speaker: 'Eratosthenes of Cyrene',
          claim: 'A single solstice shadow angle and caravan pace suffice to gauge Earth’s circumference.',
          counterpoint: 'Skeptics doubt straight camel-pacing distances across Upper Egypt.',
        },
        {
          speaker: 'Hypatia of Alexandria',
          claim: 'Conic sections and astrolabe stereographics unlock universal planetary tables.',
          counterpoint: 'Factional civic unrest threatens secular mathematical schools.',
        },
      ],
    },
  },
  {
    slug: 'bologna-glossators-guild',
    category: 'scholars',
    engine: 'salon',
    title: 'Bologna Universitas Guild',
    tagline: 'Debate medieval student charters, civic law glosses, and disputation norms.',
    essay: 'Founded in 1088, the student nations of Bologna hired their own professors and fined lecturers who skipped difficult legal passages.',
    atlasQuery: 'University of Bologna',
    yearRange: '1088–1350 CE',
    themeAccent: '#F43F5E',
    artKind: 'monument',
    spec: {
      theses: [
        {
          speaker: 'Irnerius',
          claim: 'Close textual glosses recover living Roman municipal order for growing Italian communes.',
          counterpoint: 'Feudal magnates assert unwritten customary oaths over written Digest statutes.',
        },
        {
          speaker: 'Bettisia Gozzadini',
          claim: 'Disputation honors belong to lucid legal reasoning regardless of civic gender customs.',
          counterpoint: 'Conservatives demand closed clerical robes for public lectures.',
        },
      ],
    },
  },
  {
    slug: 'sankore-timbuktu-courtyard',
    category: 'scholars',
    engine: 'salon',
    title: 'Timbuktu Manuscript Scriptorium',
    tagline: 'Trace West African jurisprudence, Sahara star charts, and paper caravans.',
    essay: 'Over 300,000 manuscripts circulated across Timbuktu’s mudbrick courtyard libraries, valuing fine books above gold salt ingots in Songhai markets.',
    atlasQuery: 'Mali Empire',
    yearRange: '1327–1591 CE',
    themeAccent: '#F59E0B',
    artKind: 'civilization',
    spec: {
      theses: [
        {
          speaker: 'Ahmad Baba al-Timbukti',
          claim: 'Over 1,600 volumes preserve African historiography, ethics, and astronomy across the Sahel.',
          counterpoint: 'Trans-Saharan paper supply delays compel dense marginal commentary inks.',
        },
        {
          speaker: 'Mahmud Kati',
          claim: 'Askia’s imperial reforms tie river-port tax records to literate judges in every town.',
          counterpoint: 'Pastoral confederations negotiate seasonal independence along Niger bends.',
        },
      ],
    },
  },
  {
    slug: 'nalanda-monastic-colloquium',
    category: 'scholars',
    engine: 'salon',
    title: 'Nalanda Nine-Story Debate Gate',
    tagline: 'Enter the gatekeeper logic exam admitting travelers to ancient Bihar’s university.',
    essay: 'For seven centuries, scholars from Tibet, Java, China, and India debated Sanskrit grammar, medicine, and Buddhist epistemology under red-brick stupas.',
    atlasQuery: 'Maurya Empire',
    yearRange: '427–1197 CE',
    themeAccent: '#FB923C',
    artKind: 'civilization',
    spec: {
      theses: [
        {
          speaker: 'Dharmakirti',
          claim: 'Valid cognition rests strictly on direct perception and non-circular inference.',
          counterpoint: 'Realist Nyaya logicians defend eternal universals beyond mental constructs.',
        },
        {
          speaker: 'Xuanzang',
          claim: 'Standardized Sanskrit-to-Chinese lexicons harmonize cross-Himalayan scripture exchanges.',
          counterpoint: 'Poetic nuances inevitably shift across distinct tonal languages.',
        },
      ],
    },
  },
  {
    slug: 'samarkand-ulugbek-seminar',
    category: 'scholars',
    engine: 'salon',
    title: 'Registan Observatory Colleagues',
    tagline: 'Join Ulugh Beg, Ali Qushji, and al-Kashi refining sine tables to nine decimals.',
    essay: 'The Timurid Renaissance turned Samarkand into an instrument factory where royal patronage met trenchant trigonometry.',
    atlasQuery: 'Ulugh Beg',
    yearRange: '1417–1449 CE',
    themeAccent: '#22D3EE',
    artKind: 'figure',
    spec: {
      theses: [
        {
          speaker: 'Ali Qushji',
          claim: 'Astronomy does not depend on Aristotelian metaphysics; Earth’s motion deserves empirical test.',
          counterpoint: 'Traditional commentators hesitate to decouple celestial spheres from philosophy.',
        },
        {
          speaker: 'Jamshid al-Kashi',
          claim: 'Iterative sexagesimal approximation yields 16 decimal digits of 2π without flaw.',
          counterpoint: 'Scribes demand parallel Indian decimal conversions for merchant clerks.',
        },
      ],
    },
  },
  {
    slug: 'florence-bottega-perspectiva',
    category: 'scholars',
    engine: 'salon',
    title: 'Medici Optical Perspective Atelier',
    tagline: 'Debate vanishing points, anatomical dissections, and oil glaze chemistry.',
    essay: 'In Renaissance workshops, painting, bronze casting, military fortifications, and mirror optics formed a unified craft of measured observation.',
    atlasQuery: 'Leonardo da Vinci',
    yearRange: '1465–1515 CE',
    themeAccent: '#E879F9',
    artKind: 'figure',
    spec: {
      theses: [
        {
          speaker: 'Leon Battista Alberti',
          claim: 'A canvas is a transparent Euclidean plane intersecting visual rays toward one horizon point.',
          counterpoint: 'High gothic masters prefer hierarchical gold leaf scale over optical depth.',
        },
        {
          speaker: 'Leonardo da Vinci',
          claim: 'Water eddies and bird wing vortices obey comparable geometric force lines.',
          counterpoint: 'Patrons press for completed altar commissions rather than notebook experiments.',
        },
      ],
    },
  },
  {
    slug: 'royal-society-candle-room',
    category: 'scholars',
    engine: 'salon',
    title: 'Nullius in Verba Experiment Room',
    tagline: 'Witness spring mechanics, air-pump bells, and compound flea microscopy.',
    essay: 'Seventeenth-century natural philosophers traded secretive alchemy for witnessed public demonstrations and printed correspondence.',
    atlasQuery: 'Isaac Newton',
    yearRange: '1660–1727 CE',
    themeAccent: '#818CF8',
    artKind: 'figure',
    spec: {
      theses: [
        {
          speaker: 'Robert Hooke',
          claim: 'Microscopic lenses expose hidden cellular pores throughout ordinary cork and moss.',
          counterpoint: 'Optical chromatic aberration sparks dispute over artifact fringes.',
        },
        {
          speaker: 'Robert Boyle',
          claim: 'Published failures teach experimentalists as much as triumphant air-pump vacuum trials.',
          counterpoint: 'Aristotelian scholars still argue nature inherently abhors a void.',
        },
      ],
    },
  },

  // === 18–25: PIGMENTS & ATELIER ===
  {
    slug: 'badakhshan-lapis-guild',
    category: 'pigments',
    engine: 'pigment',
    title: 'Badakhshan Ultramarine Mills',
    tagline: 'Extract pure blue lazurite crystals using wax-pine resin kneading.',
    essay: 'Raw Afghan lapis turned dull gray if ground bluntly; Venetian color-men kneaded crushed stone in wax dough inside lye water to draw out pure ultramarine.',
    atlasQuery: 'Herat',
    yearRange: '1200–1600 CE',
    themeAccent: '#2563EB',
    artKind: 'district',
    spec: {
      swatches: [
        { name: 'Ultramarine Ash', hex: '#4B77BE', origin: 'Second extraction wash' },
        { name: 'Pure Lazurite', hex: '#1D4ED8', origin: 'Badakhshan Mine, Afghanistan' },
        { name: 'Gilded Saffron Binder', hex: '#EAB308', origin: 'Egg tempera glaze' },
      ],
    },
  },
  {
    slug: 'iznik-quartz-fritware',
    category: 'pigments',
    engine: 'pigment',
    title: 'Iznik Coral Red Kiln Palette',
    tagline: 'Mix white quartz slip, cobalt oxides, and relief Armenian bole glaze.',
    essay: 'Sixteenth-century Iznik master potters perfected an opaque iron-oxide tomato red that stood slightly proud beneath crystal lead glaze.',
    atlasQuery: 'Istanbul',
    yearRange: '1555–1620 CE',
    themeAccent: '#EF4444',
    artKind: 'monument',
    spec: {
      swatches: [
        { name: 'Armenian Bole Red', hex: '#DC2626', origin: 'Kiln relief slip' },
        { name: 'Turquoise Copper', hex: '#0D9488', origin: 'Anatolian copper slag' },
        { name: 'Cobalt Underglaze', hex: '#1E3A8A', origin: 'Kashan import pigment' },
      ],
    },
  },
  {
    slug: 'tyrian-murex-vats',
    category: 'pigments',
    engine: 'pigment',
    title: 'Phoenician Murex Dye Vats',
    tagline: 'Combine sea-snail hypobranchial secretions with sunlit wool mordants.',
    essay: 'Twelve thousand Murex brandaris shells yielded scarcely 1.5 grams of fast imperial purple dye that grew brighter rather than fading in Mediterranean sun.',
    atlasQuery: 'Phoenicia',
    yearRange: '1200 BCE–300 CE',
    themeAccent: '#9333EA',
    artKind: 'civilization',
    spec: {
      swatches: [
        { name: 'Imperial Tyrian', hex: '#7E22CE', origin: 'Sunlit Murex trunculus' },
        { name: 'Byssus Sea Silk', hex: '#D97706', origin: 'Golden mussel fiber' },
        { name: 'Cretan Lichen Pink', hex: '#EC4899', origin: 'Orchil rock moss' },
      ],
    },
  },
  {
    slug: 'fayum-encaustic-wax',
    category: 'pigments',
    engine: 'pigment',
    title: 'Fayum Beeswax Portrait Kit',
    tagline: 'Blend hot Punic beeswax with red ochre and Egyptian Frit blue.',
    essay: 'Greco-Egyptian panel painters used heated bronze cauteria to fuse luminous, lifelike wax portraits onto oasis cedar wood planks.',
    atlasQuery: 'Egypt',
    yearRange: '50 BCE–250 CE',
    themeAccent: '#D97706',
    artKind: 'civilization',
    spec: {
      swatches: [
        { name: 'Egyptian Blue Frit', hex: '#0284C7', origin: 'First synthetic pigment (3000 BCE)' },
        { name: 'Sinopia Earth Red', hex: '#B45309', origin: 'Iron oxide quarry' },
        { name: 'Bleached Punic Wax', hex: '#FEF3C7', origin: 'Sun-boiled beeswax binder' },
      ],
    },
  },
  {
    slug: 'mughal-miniature-mineral-box',
    category: 'pigments',
    engine: 'pigment',
    title: 'Agra Miniature Gilding Tray',
    tagline: 'Crush malachite, cochineal lac, and shell gold with acacia gum arabic.',
    essay: 'Court artists burnished layered mineral pigments using smooth agate stones so jewel-bright manuscripts gleamed under palace lamps.',
    atlasQuery: 'Taj Mahal',
    yearRange: '1556–1658 CE',
    themeAccent: '#10B981',
    artKind: 'monument',
    spec: {
      swatches: [
        { name: 'Indian Yellow (Peori)', hex: '#FACC15', origin: 'Traditional luminous glaze' },
        { name: 'Verdigris Emerald', hex: '#059669', origin: 'Ground malachite stone' },
        { name: 'Kermes Crimson', hex: '#BE123C', origin: 'Resin lac scale dye' },
      ],
    },
  },
  {
    slug: 'edo-ukiyo-woodblock-inks',
    category: 'pigments',
    engine: 'pigment',
    title: 'Edo Woodblock Pigment Press',
    tagline: 'Layer fugitive dayflower blue, Prussian bero-ai, and cherry-wood keyblocks.',
    essay: 'Hokusai and Hiroshige revolutionized 19th-century Edo prints when synthetic Prussian blue arrived via Nagasaki Dutch traders.',
    atlasQuery: 'Kyoto',
    yearRange: '1765–1860 CE',
    themeAccent: '#0EA5E9',
    artKind: 'district',
    spec: {
      swatches: [
        { name: 'Bero-Ai Indigo', hex: '#0369A1', origin: 'Imported Berlin Blue' },
        { name: 'Beni Safflower', hex: '#E11D48', origin: 'Fermented Benibana petal' },
        { name: 'Sumi Pine Soot', hex: '#1E293B', origin: 'Aged lampblack inkstick' },
      ],
    },
  },
  {
    slug: 'maya-paliguarskite-blue',
    category: 'pigments',
    engine: 'pigment',
    title: 'Chichen Maya Blue Crucible',
    tagline: 'Bake indigo leaves inside palygorskite clay lattices against acid decay.',
    essay: 'Mesoamerican chemists cooked plant indigo into microporous needle-clay, forging a turquoise pigment practically immune to rain or solvents for 1,200 years.',
    atlasQuery: 'Chichen Itza',
    yearRange: '600–1500 CE',
    themeAccent: '#06B6D4',
    artKind: 'monument',
    spec: {
      swatches: [
        { name: 'Maya Clay Indigo', hex: '#0891B2', origin: 'Ticul palygorskite fusion' },
        { name: 'Cinnabar Vermilion', hex: '#DC2626', origin: 'Quicksilver ore mercury sulfide' },
        { name: 'Copal Smoke Amber', hex: '#92400E', origin: 'Sacred pine tree resin' },
      ],
    },
  },
  {
    slug: 'kells-vellum-gall-ink',
    category: 'pigments',
    engine: 'pigment',
    title: 'Insular Oak-Gall & Orpiment Bench',
    tagline: 'Grind yellow arsenic-gold, woad indigo, and fermented oak-gall iron ink.',
    essay: 'Monastic scribes balanced razor-trimmed goose quills across calfskin vellum using iron-sulfate gall ink that bit permanently into parchment pores.',
    atlasQuery: 'Dublin',
    yearRange: '700–850 CE',
    themeAccent: '#CA8A04',
    artKind: 'district',
    spec: {
      swatches: [
        { name: 'Orpiment Gold', hex: '#EAB308', origin: 'Golden mineral sulfide' },
        { name: 'Caledonian Woad', hex: '#2563EB', origin: 'Fermented Isatis leaf' },
        { name: 'Aged Iron-Gall', hex: '#451A03', origin: 'Wasp oak-gall + copperas' },
      ],
    },
  },

  // === 26–33: SCRIPTS & CIPHERS ===
  {
    slug: 'babylonian-base60-tablet',
    category: 'scripts',
    engine: 'script',
    title: 'Babylonian Base-60 Wet Clay Lab',
    tagline: 'Translate modern numbers into positional sexagesimal wedges.',
    essay: 'Mesopotamian astronomers bequeathed humanity 60-minute hours and 360-degree circles through a sleek two-symbol reed stylus positional system.',
    atlasQuery: 'Babylon',
    yearRange: '1900–539 BCE',
    themeAccent: '#F59E0B',
    artKind: 'civilization',
    spec: { scriptMode: 'babylonian', sampleInput: '142' },
  },
  {
    slug: 'roman-lapidary-chisel',
    category: 'scripts',
    engine: 'script',
    title: 'Trajan Epigraphy & Numerals Forge',
    tagline: 'Compute subtractive Roman numerals for triumphal arch dedications.',
    essay: 'Monumental Roman inscriptions omitted lowercase cursives, pairing V-cut shadow serifs with compact additive/subtractive calendar dates.',
    atlasQuery: 'Colosseum',
    yearRange: '100 BCE–400 CE',
    themeAccent: '#E11D48',
    artKind: 'monument',
    spec: { scriptMode: 'roman', sampleInput: '1453' },
  },
  {
    slug: 'cusco-quipu-knot-ledger',
    category: 'scripts',
    engine: 'script',
    title: 'Cusco Quipu Cotton Knot Encoder',
    tagline: 'Encode decimal census quantities into twisted alpaca and cotton knot tiers.',
    essay: 'Without alphabetical ink, Tawantinsuyu khipukamayuq record-keepers tracked llamas, maize tribute, and military levies in dyed knotted cords.',
    atlasQuery: 'Cusco',
    yearRange: '1400–1532 CE',
    themeAccent: '#34D399',
    artKind: 'district',
    spec: { scriptMode: 'quipu', sampleInput: '248' },
  },
  {
    slug: 'rosetta-elder-futhark-cipher',
    category: 'scripts',
    engine: 'script',
    title: 'Elder Futhark Stone Stave Translator',
    tagline: 'Transliterate names into crisp angular Norse-Germanic woodcarving runes.',
    essay: 'Designed deliberately without horizontal grain-splitting strokes, runic staves adapted naturally to beech staves, bog silver, and granite monoliths.',
    atlasQuery: 'Oslo',
    yearRange: '150–800 CE',
    themeAccent: '#38BDF8',
    artKind: 'district',
    spec: { scriptMode: 'runic', sampleInput: 'HERITAGE' },
  },
  {
    slug: 'plimpton-322-trig-studio',
    category: 'scripts',
    engine: 'script',
    title: 'Plimpton 322 Clay Trigonometry',
    tagline: 'Encode exact right-triangle ratios in Old Babylonian base-60 columns.',
    essay: 'Dating a millennium before Pythagoras, clay tablet Plimpton 322 catalogues clean Pythagorean triples via sexagesimal reciprocals without irrational roots.',
    atlasQuery: 'Mesopotamia',
    yearRange: '1800 BCE',
    themeAccent: '#FBBF24',
    artKind: 'civilization',
    spec: { scriptMode: 'babylonian', sampleInput: '360' },
  },
  {
    slug: 'pompeii-tavern-wax-ledger',
    category: 'scripts',
    engine: 'script',
    title: 'Pompeii Archival Date Stamper',
    tagline: 'Convert modern dates & inventory values into Roman Imperial numerals.',
    essay: 'Carbonized wax tablets recovered from Pompeii’s houses still preserve bankers’ auction receipts inked with bone styluses.',
    atlasQuery: 'Pompeii',
    yearRange: '79 CE',
    themeAccent: '#FB7185',
    artKind: 'monument',
    spec: { scriptMode: 'roman', sampleInput: '2026' },
  },
  {
    slug: 'ollantaytambo-census-string',
    category: 'scripts',
    engine: 'script',
    title: 'Sacred Valley Tribute Knots',
    tagline: 'Translate storage silo counts into triple-knot decimal pendant cords.',
    essay: 'Storehouse accountants balanced imperial storehouses stretching across 4,000 kilometers of Qhapaq Ñan mountain highways.',
    atlasQuery: 'Inca Empire',
    yearRange: '1438–1533 CE',
    themeAccent: '#10B981',
    artKind: 'civilization',
    spec: { scriptMode: 'quipu', sampleInput: '735' },
  },
  {
    slug: 'jelling-harald-runestone',
    category: 'scripts',
    engine: 'script',
    title: 'Jelling Carvers Workshop',
    tagline: 'Engrave digital salutations into Scandinavian runic letterforms.',
    essay: 'Twisting sea-serpent bands wrapped royal runestones proclaiming bridges built and alliances forged across coastal fjords.',
    atlasQuery: 'Copenhagen',
    yearRange: '965 CE',
    themeAccent: '#60A5FA',
    artKind: 'district',
    spec: { scriptMode: 'runic', sampleInput: 'ATLAS' },
  },

  // === 34–41: TRADE & VOYAGES ===
  {
    slug: 'sogdian-caravan-exchange',
    category: 'trade',
    engine: 'trade',
    title: 'Sogdian Chang’an-Samarkand Manifest',
    tagline: 'Balance bolt silk, raw musk, and blown Roman glass across Pamir passes.',
    essay: 'Sogdian merchant letters preserved near Dunhuang reveal complex family credit networks underwriting four-year trans-Asian camel convoys.',
    atlasQuery: 'Silk Road',
    yearRange: '300–800 CE',
    themeAccent: '#F59E0B',
    artKind: 'civilization',
    spec: {
      goods: [
        { name: 'Mulberry Silk Bolts', baseSilver: 45, unitKg: 4 },
        { name: 'Kashmir Saffron', baseSilver: 95, unitKg: 1 },
        { name: 'Syrian Blown Glass', baseSilver: 60, unitKg: 3 },
      ],
    },
  },
  {
    slug: 'venetian-arsenal-galley-deck',
    category: 'trade',
    engine: 'trade',
    title: 'Venetian Muda Convoy Ledger',
    tagline: 'Plan spice and alum tonnage for state-auctioned Mediterranean galleys.',
    essay: 'Inside the Venice Arsenal, assembly-line shipwrights armed standardized merchant galleys sailing yearly convoys toward Alexandria and Constantinople.',
    atlasQuery: 'Venice',
    yearRange: '1300–1550 CE',
    themeAccent: '#38BDF8',
    artKind: 'district',
    spec: {
      goods: [
        { name: 'Malabar Black Pepper', baseSilver: 85, unitKg: 2 },
        { name: 'Chios Mastic Resin', baseSilver: 55, unitKg: 2 },
        { name: 'Phocaea Loom Alum', baseSilver: 30, unitKg: 8 },
      ],
    },
  },
  {
    slug: 'kilwa-monsoon-dhow-harbor',
    category: 'trade',
    engine: 'trade',
    title: 'Kilwa Swahili Dhow Monsoon Desk',
    tagline: 'Chart gold dust, porcelain, and cowrie manifests on seasonal Indian Ocean winds.',
    essay: 'Northeast winter monsoons pushed teak dhows south from Aden to Kilwa Kisiwani before summer winds carried cargo swiftly home.',
    atlasQuery: 'Zanzibar',
    yearRange: '1000–1500 CE',
    themeAccent: '#10B981',
    artKind: 'district',
    spec: {
      goods: [
        { name: 'Longquan Celadon Ware', baseSilver: 70, unitKg: 5 },
        { name: 'Monomotapa Gold Thread', baseSilver: 140, unitKg: 1 },
        { name: 'Dhofar Frankincense', baseSilver: 50, unitKg: 3 },
      ],
    },
  },
  {
    slug: 'malacca-spice-strait-toll',
    category: 'trade',
    engine: 'trade',
    title: 'Malacca Harbor Polyglot Guild',
    tagline: 'Manage Banda nutmeg, Sumatran camphor, and Ming porcelain harbor tariffs.',
    essay: 'Eighty-four spoken tongues met on Malacca’s bridges where Malay harbor masters coordinated Gujaratis, Javanese, Fujianese, and Ryukyu pilots.',
    atlasQuery: 'Malacca',
    yearRange: '1400–1511 CE',
    themeAccent: '#22D3EE',
    artKind: 'district',
    spec: {
      goods: [
        { name: 'Moluccan Whole Cloves', baseSilver: 110, unitKg: 1 },
        { name: 'Banda Mace & Nutmeg', baseSilver: 125, unitKg: 1 },
        { name: 'Jingdezhen Blue Bowls', baseSilver: 65, unitKg: 4 },
      ],
    },
  },
  {
    slug: 'nile-grain-barque-registry',
    category: 'trade',
    engine: 'trade',
    title: 'Ptolemaic Nile Grain Barge Log',
    tagline: 'Load annual Alexandrian wheat barges along flooding Nilometer marks.',
    essay: 'Stone Nilometers at Elephantine predicted harvest surplus before wheat fleets departed Alexandria across the Aegean.',
    atlasQuery: 'Alexandria',
    yearRange: '250 BCE–150 CE',
    themeAccent: '#FBBF24',
    artKind: 'district',
    spec: {
      goods: [
        { name: 'Delta Emmer Wheat', baseSilver: 22, unitKg: 12 },
        { name: 'Nile Papyrus Rolls', baseSilver: 48, unitKg: 2 },
        { name: 'Nubian Ebony Logs', baseSilver: 90, unitKg: 6 },
      ],
    },
  },
  {
    slug: 'novgorod-amber-fur-ledger',
    category: 'trade',
    engine: 'trade',
    title: 'Novgorod River Birchbark Market',
    tagline: 'Calculate Baltic amber, beeswax barrels, and sable pelts bound for Bruges.',
    essay: 'Hundreds of ordinary birchbark letters show medieval Novgorod citizens settling debts, loans, and river freight by letter across Eurasia.',
    atlasQuery: 'Novgorod',
    yearRange: '1100–1478 CE',
    themeAccent: '#A78BFA',
    artKind: 'district',
    spec: {
      goods: [
        { name: 'Forest Wax Cakes', baseSilver: 38, unitKg: 7 },
        { name: 'Arctic Sable Pelts', baseSilver: 130, unitKg: 1 },
        { name: 'Samland Raw Amber', baseSilver: 78, unitKg: 2 },
      ],
    },
  },
  {
    slug: 'taghaza-saharan-salt-train',
    category: 'trade',
    engine: 'trade',
    title: 'Saharan Salt & Kola Caravan Desk',
    tagline: 'Trade quarry salt slabs pound-for-pound against southern forest kola nuts.',
    essay: 'Camel trains up to 12,000 animals strong linked Taghaza rock-salt mines to Timbuktu, Gao, and the Akans’ alluvial goldfields.',
    atlasQuery: 'Timbuktu',
    yearRange: '900–1590 CE',
    themeAccent: '#F97316',
    artKind: 'district',
    spec: {
      goods: [
        { name: 'Taghaza Rock Salt Slab', baseSilver: 52, unitKg: 15 },
        { name: 'Forest Kola Pods', baseSilver: 40, unitKg: 4 },
        { name: 'Beaten Brass Basins', baseSilver: 68, unitKg: 5 },
      ],
    },
  },
  {
    slug: 'chola-coromandel-fleet',
    category: 'trade',
    engine: 'trade',
    title: 'Chola Bay of Bengal Guild',
    tagline: 'Outlay Tamil temple bronze statues, warhorses, and Indonesian sandalwood.',
    essay: 'Merchant guilds like the Ayyavole 500 raised royal stone inscriptions from Sumatra to Sri Lanka defending maritime trade autonomy.',
    atlasQuery: 'Brihadisvara Temple',
    yearRange: '985–1279 CE',
    themeAccent: '#EC4899',
    artKind: 'monument',
    spec: {
      goods: [
        { name: 'Chola Lost-Wax Bronze', baseSilver: 115, unitKg: 9 },
        { name: 'Coromandel Muslin', baseSilver: 58, unitKg: 2 },
        { name: 'Timor Sandalwood', baseSilver: 72, unitKg: 4 },
      ],
    },
  },

  // === 42–50: ACOUSTICS & SKIES ===
  {
    slug: 'epidaurus-limestone-octave',
    category: 'acoustics-skies',
    engine: 'organ',
    title: 'Epidaurus Theatre Resonance Keys',
    tagline: 'Hear pure Pythagorean fifths modeled against 14,000 terraced stone seats.',
    essay: 'Corrugated limestone seat rows act as an acoustic high-pass filter, damping low crowd murmur while carrying crisp vocal harmonics up 60 meters.',
    atlasQuery: 'Epidauros',
    yearRange: '340 BCE',
    themeAccent: '#38BDF8',
    artKind: 'monument',
    spec: {
      rt60: '1.1s Crisp Trap',
      freqs: [
        { note: 'Hypate E3', hz: 164.81 },
        { note: 'Parhypate F3', hz: 174.61 },
        { note: 'Lichanos G3', hz: 196.0 },
        { note: 'Mese A3', hz: 220.0 },
        { note: 'Paramese B3', hz: 246.94 },
        { note: 'Nete E4', hz: 329.63 },
      ],
    },
  },
  {
    slug: 'anatolian-hicaz-makam-synth',
    category: 'acoustics-skies',
    engine: 'organ',
    title: 'Ottoman Darüşşifa Music Therapy',
    tagline: 'Play modal pentachord drones used inside Edirne’s 15th-century courtyards.',
    essay: 'Seljuk and Ottoman healing complexes paired splashing courtyard fountains with Rast, Rehavi, and Hicaz instrumental ensembles for acoustic calm.',
    atlasQuery: 'Edirne',
    yearRange: '1488 CE',
    themeAccent: '#2DD4BF',
    artKind: 'district',
    spec: {
      rt60: '2.4s Courtyard Stone',
      freqs: [
        { note: 'Dügâh A3', hz: 220.0 },
        { note: 'Dik Kürdi Bb', hz: 235.5 },
        { note: 'Nim Hicaz C#', hz: 278.4 },
        { note: 'Neva D4', hz: 293.66 },
        { note: 'Hüseyni E4', hz: 329.63 },
        { note: 'Gerdaniye G4', hz: 392.0 },
      ],
    },
  },
  {
    slug: 'stonehenge-bluestone-ring',
    category: 'acoustics-skies',
    engine: 'organ',
    title: 'Salisbury Sarsen Sound Chamber',
    tagline: 'Trigger ringing Preseli dolerite and sarsen lintel standing waves.',
    essay: 'Welsh Preseli spotted dolerites produce clear metallic lithophone tones when tapped, echoing softly inside the concentric stone ring.',
    atlasQuery: 'Stonehenge',
    yearRange: '2500 BCE',
    themeAccent: '#A78BFA',
    artKind: 'monument',
    spec: {
      rt60: '0.6s Open-Sky Reflect',
      freqs: [
        { note: 'Sarsen Drone G2', hz: 98.0 },
        { note: 'Bluestone I', hz: 261.63 },
        { note: 'Bluestone II', hz: 293.66 },
        { note: 'Bluestone III', hz: 349.23 },
        { note: 'Lintel Harmonic', hz: 523.25 },
      ],
    },
  },
  {
    slug: 'hagia-sophia-marble-echo',
    category: 'acoustics-skies',
    engine: 'organ',
    title: 'Hagia Sophia Pendentive Reverb',
    tagline: 'Test choral intervals beneath a 55-meter Byzantine dome acoustic canopy.',
    essay: 'Modern acoustic sweeps of Hagia Sophia reveal an 11-second reverberation decay tail at low frequencies that wraps single voices in choral shimmer.',
    atlasQuery: 'Hagia Sophia',
    yearRange: '537 CE',
    themeAccent: '#FBBF24',
    artKind: 'monument',
    spec: {
      rt60: '11.4s Vaulted Tail',
      freqs: [
        { note: 'Byzantine Ison C3', hz: 130.81 },
        { note: 'Pa D3', hz: 146.83 },
        { note: 'Vou E3', hz: 164.81 },
        { note: 'Ga F3', hz: 174.61 },
        { note: 'Di G3', hz: 196.0 },
        { note: 'Ke A3', hz: 220.0 },
      ],
    },
  },
  {
    slug: 'jaipur-jantar-mantar-gnomon',
    category: 'acoustics-skies',
    engine: 'cosmos',
    title: 'Samrat Yantra Equinoctial Dial',
    tagline: 'Simulate India’s 27-meter marble gnomon casting 2-second solar readings.',
    essay: 'Maharaja Jai Singh II built giant masonry sundials across Jaipur so shadow fringes move one millimeter every second along calibrated quadrants.',
    atlasQuery: 'Jaipur',
    yearRange: '1734 CE',
    themeAccent: '#F97316',
    artKind: 'district',
    spec: { latitude: 26.92, observatoryCity: 'Jaipur, India' },
  },
  {
    slug: 'maragheh-tusi-observatory',
    category: 'acoustics-skies',
    engine: 'cosmos',
    title: 'Maragheh Brass Meridian Arc',
    tagline: 'Track solar noon elevations calculated by Nasir al-Din al-Tusi’s team.',
    essay: 'Rising in 1259 in northwestern Iran, Maragheh hosted astronomers from Damascus to China refining the Tusi-couple geometric planetary theorems.',
    atlasQuery: 'Nasir al-Din al-Tusi',
    yearRange: '1259 CE',
    themeAccent: '#38BDF8',
    artKind: 'figure',
    spec: { latitude: 37.38, observatoryCity: 'Maragheh, Iran' },
  },
  {
    slug: 'chichen-equinox-serpent',
    category: 'acoustics-skies',
    engine: 'cosmos',
    title: 'El Castillo Equinox Shadow Projector',
    tagline: 'Adjust solar declination and hour angle along Yucatán’s stepped pyramid.',
    essay: 'Twice every year at spring and autumn equinoxes, seven triangles of sunlight link with carved stone plumed-serpent heads at the balustrade base.',
    atlasQuery: 'Chichen Itza',
    yearRange: '1050 CE',
    themeAccent: '#10B981',
    artKind: 'monument',
    spec: { latitude: 20.68, observatoryCity: 'Yucatán, Mexico' },
  },
  {
    slug: 'uraniborg-tycho-quadrant',
    category: 'acoustics-skies',
    engine: 'cosmos',
    title: 'Hven Island Brass Sextant Almanac',
    tagline: 'Plot pre-telescopic naked-eye star altitudes across Scandinavian latitude 55°N.',
    essay: 'On wind-swept Ven island, Tycho Brahe achieved 1-arcminute star precision that later allowed Johannes Kepler to uncover elliptical planetary orbits.',
    atlasQuery: 'Tycho Brahe',
    yearRange: '1576–1597 CE',
    themeAccent: '#818CF8',
    artKind: 'figure',
    spec: { latitude: 55.9, observatoryCity: 'Hven Island, Øresund' },
  },
  {
    slug: 'machu-intihuatana-ridge-atlas',
    category: 'acoustics-skies',
    engine: 'atlas',
    title: 'Andean Intihuatana Crest Station',
    tagline: 'Survey high-altitude microclimates, agricultural terraces, and cloud-forest pass coordinates.',
    essay: 'Perched 2,430 meters above the meandering Urubamba canyon, Machu Picchu bridges frozen glacier summits and warm Amazon foothills.',
    atlasQuery: 'Machu Picchu',
    yearRange: '1450 CE',
    themeAccent: '#34D399',
    artKind: 'monument',
    spec: {
      coords: { lat: -13.1631, lng: -72.545, elevM: 2430, climate: 'Subtropical Highland Cloud Forest' },
    },
  },
];
