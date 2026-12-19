// server.ts
import path from "node:path";
import fs from "node:fs";
import express2 from "express";

// server/app.ts
import crypto3 from "node:crypto";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";

// shared/contracts.ts
import { z } from "zod";
var ROLES = [
  "USER",
  "READ_ONLY_REVIEWER",
  "CONTENT_EDITOR",
  "MEDIA_MODERATOR",
  "CAMERA_MANAGER",
  "ADMIN",
  "SUPER_ADMIN"
];
var ADMIN_ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "CONTENT_EDITOR",
  "MEDIA_MODERATOR",
  "CAMERA_MANAGER",
  "READ_ONLY_REVIEWER"
];
var CONTENT_WRITER_ROLES = ["SUPER_ADMIN", "ADMIN", "CONTENT_EDITOR"];
var MEDIA_MODERATOR_ROLES = ["SUPER_ADMIN", "ADMIN", "MEDIA_MODERATOR"];
var CAMERA_MANAGER_ROLES = ["SUPER_ADMIN", "ADMIN", "CAMERA_MANAGER"];
var SYSTEM_ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN"];
var LANGUAGES = ["en", "tr", "ar"];
var VERIFICATION_STATUSES = [
  "VERIFIED",
  "SINGLE_SOURCE",
  "CONFLICTING",
  "AI_GENERATED",
  "UNVERIFIED",
  "REJECTED"
];
var CONFIDENCE_LEVELS = ["HIGH", "MEDIUM", "LOW", "UNKNOWN"];
var DATE_PRECISIONS = [
  "EXACT_DAY",
  "EXACT_MONTH",
  "EXACT_YEAR",
  "APPROX_DECADE",
  "APPROX_CENTURY",
  "UNKNOWN"
];
var CAMERA_AUTH_STATES = [
  "AUTHORIZED",
  "PENDING_REVIEW",
  "UNAUTHORIZED",
  "REVOKED"
];
var CAMERA_STREAM_TYPES = ["HLS", "DASH", "WEBRTC", "IFRAME", "EXTERNAL_LINK"];
var CAMERA_CATEGORIES = [
  "TOURISM_WEBCAM",
  "CITY_WEBCAM",
  "MUSEUM_WEBCAM",
  "HISTORICAL_SITE_WEBCAM",
  "PUBLIC_SQUARE_CAMERA",
  "PUBLIC_LANDSCAPE_CAMERA",
  "PANORAMIC_SYSTEM"
];
var SUBMISSION_TYPES = [
  "LOCATION_CORRECTION",
  "HISTORICAL_INFORMATION",
  "HISTORICAL_PHOTOGRAPH",
  "HISTORICAL_DOCUMENT",
  "SOURCE_REFERENCE"
];
var AR_VERIFICATION_STATUSES = [
  "VERIFIED",
  "PARTIALLY_VERIFIED",
  "UNVERIFIED",
  "AI_ASSISTED"
];
var LOCATION_CATEGORIES = [
  "mosque",
  "church",
  "palace",
  "fortress",
  "cistern",
  "monument",
  "bazaar",
  "aqueduct",
  "library",
  "archaeological-site",
  "city-wall",
  "bridge"
];
var CAMERA_NEARBY_RADIUS_KM = 1.5;
var httpUrlSchema = z.string().trim().max(2048).refine((val) => {
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}, "Must be an absolute http:// or https:// URL");
var optionalHttpUrlSchema = z.string().trim().max(2048).optional().transform((val) => val === "" ? void 0 : val).refine((val) => {
  if (!val) return true;
  try {
    const u = new URL(val);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}, "Must be an absolute http:// or https:// URL");
var registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  displayName: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional().default("en")
});
var loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200)
});
var adminBootstrapSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, "Password must be at least 10 characters").max(200),
  displayName: z.string().trim().min(1).max(80).optional()
});
var profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional()
});
var changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, "New password must be at least 10 characters").max(200)
});
var forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254)
});
var resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(200),
  newPassword: z.string().min(10).max(200)
});
var deleteAccountSchema = z.object({
  password: z.string().min(1).max(200)
});
var assistantAskSchema = z.object({
  locationId: z.string().trim().max(120).optional().nullable(),
  question: z.string().trim().min(2).max(500),
  language: z.enum(LANGUAGES).optional(),
  history: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().max(1e3)
    })
  ).max(6).optional()
});
var submissionCreateSchema = z.object({
  locationId: z.string().trim().max(120).optional().nullable(),
  type: z.enum(SUBMISSION_TYPES),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5e3),
  sourceUrl: optionalHttpUrlSchema,
  sourceName: z.string().trim().max(160).optional(),
  rightsConfirmed: z.literal(true)
});
var moderateSubmissionSchema = z.object({
  decision: z.enum(["APPROVED", "NEEDS_REVIEW", "REJECTED"]),
  reviewNotes: z.string().trim().max(1e3).optional()
});
var promoteSubmissionSchema = z.object({
  target: z.enum(["claim", "event"]),
  startYear: z.number().int().min(-4e3).max(2100).optional().nullable()
});
var cameraCreateSchema = z.object({
  name: z.string().trim().min(3).max(140),
  publisher: z.string().trim().min(2).max(120),
  publisherWebsite: httpUrlSchema,
  locationId: z.string().trim().max(120).optional().nullable(),
  category: z.enum(CAMERA_CATEGORIES),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  viewerPageUrl: httpUrlSchema,
  streamUrl: optionalHttpUrlSchema,
  streamType: z.enum(CAMERA_STREAM_TYPES),
  embeddable: z.boolean().default(false),
  accessConditions: z.string().trim().min(5).max(500),
  license: z.string().trim().max(160).optional().default("Publisher terms"),
  coverage: z.string().trim().max(240).optional().default("Public landmark vista"),
  authorizationState: z.enum(["PENDING_REVIEW", "UNAUTHORIZED", "REVOKED"]).default("PENDING_REVIEW"),
  verificationNotes: z.string().trim().max(1e3).optional().default("")
});
var cameraUpdateSchema = z.object({
  name: z.string().trim().min(3).max(140).optional(),
  publisher: z.string().trim().min(2).max(120).optional(),
  publisherWebsite: httpUrlSchema.optional(),
  viewerPageUrl: httpUrlSchema.optional(),
  accessConditions: z.string().trim().min(5).max(500).optional(),
  license: z.string().trim().max(160).optional(),
  coverage: z.string().trim().max(240).optional(),
  active: z.boolean().optional()
});
var cameraAuthorizationSchema = z.object({
  authorizationState: z.enum(CAMERA_AUTH_STATES),
  notes: z.string().trim().max(1e3).optional()
});
var locationCreateSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/),
  officialName: z.string().trim().min(2).max(160),
  altNames: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  historicalNames: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  description: z.string().trim().min(10).max(3e3),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(80).default("Marmara"),
  country: z.string().trim().min(2).max(80).default("T\xFCrkiye"),
  address: z.string().trim().max(240).optional().default(""),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  category: z.enum(LOCATION_CATEGORIES),
  periodSlug: z.string().trim().max(80).optional().default("ottoman"),
  periodLabel: z.string().trim().max(120).optional().default("Historical Era"),
  constructionDateText: z.string().trim().max(120).optional().default("Unknown"),
  datePrecision: z.enum(DATE_PRECISIONS).optional().default("APPROX_CENTURY"),
  currentCondition: z.string().trim().max(240).optional().default("Standing monument"),
  historicalSignificance: z.string().trim().max(1e3).optional().default(""),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional().default("SINGLE_SOURCE"),
  confidence: z.enum(CONFIDENCE_LEVELS).optional().default("MEDIUM"),
  wikidataId: z.string().trim().max(30).optional().nullable(),
  wikipediaUrl: optionalHttpUrlSchema
});
var arModelCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  format: z.enum(["GLB", "GLTF", "USDZ", "PROCEDURAL"]).default("GLB"),
  url: optionalHttpUrlSchema,
  creator: z.string().trim().min(2).max(140),
  reconstructionMethod: z.string().trim().min(5).max(500),
  periodLabel: z.string().trim().min(2).max(120),
  sourceMaterial: z.string().trim().max(600).optional().default(""),
  architecturalReferences: z.string().trim().max(600).optional().default(""),
  estimatedAccuracy: z.string().trim().max(400).optional().default("Illustrative massing"),
  knownUncertainties: z.string().trim().max(600).optional().default(""),
  license: z.string().trim().min(2).max(160),
  licenseUrl: optionalHttpUrlSchema,
  version: z.string().trim().max(30).optional().default("1.0"),
  verificationStatus: z.enum(AR_VERIFICATION_STATUSES).default("PARTIALLY_VERIFIED")
});
var arExperienceCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  periodLabel: z.string().trim().min(2).max(120),
  modelId: z.string().trim().min(1).max(120),
  anchorType: z.enum(["SURFACE", "IMAGE_TARGET", "QR", "GEO_ANCHOR"]).default("SURFACE"),
  supportedDevices: z.array(z.string().trim().max(80)).max(10).optional().default([]),
  verificationStatus: z.enum(AR_VERIFICATION_STATUSES).default("PARTIALLY_VERIFIED"),
  version: z.string().trim().max(30).optional().default("1.0"),
  preset: z.enum(["domed-basilica", "imperial-mosque", "cylindrical-tower", "colonnade-cistern", "fortress-keep", "palace-pavilion", "classical-facade", "aqueduct-arcade"]).optional()
});
var quizSubmitSchema = z.object({
  answers: z.array(z.number().int().min(0).max(10)).min(1).max(50)
});
var questProgressSchema = z.object({
  stepIndex: z.number().int().min(0).max(50)
});

// server/store.ts
import crypto2 from "node:crypto";

// server/data/seed.ts
var SEED_SOURCES = {
  unesco_istanbul: {
    id: "src-unesco-istanbul",
    title: "Historic Areas of Istanbul",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/356/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  unesco_selimiye: {
    id: "src-unesco-selimiye",
    title: "Selimiye Mosque and its Social Complex",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/1366/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  unesco_ephesus: {
    id: "src-unesco-ephesus",
    title: "Ephesus",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/1018/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  wiki_hagia_sophia: {
    id: "src-wiki-hs",
    title: "Hagia Sophia",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Hagia_Sophia",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_blue_mosque: {
    id: "src-wiki-bm",
    title: "Blue Mosque, Istanbul",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Blue_Mosque,_Istanbul",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_suleymaniye: {
    id: "src-wiki-sul",
    title: "S\xFCleymaniye Mosque",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/S%C3%BCleymaniye_Mosque",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_topkapi: {
    id: "src-wiki-top",
    title: "Topkap\u0131 Palace",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Topkap%C4%B1_Palace",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_cistern: {
    id: "src-wiki-cis",
    title: "Basilica Cistern",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Basilica_Cistern",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_chora: {
    id: "src-wiki-cho",
    title: "Chora Church",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Chora_Church",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_galata: {
    id: "src-wiki-gal",
    title: "Galata Tower",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Galata_Tower",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_grand_bazaar: {
    id: "src-wiki-gb",
    title: "Grand Bazaar, Istanbul",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Grand_Bazaar,_Istanbul",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_spice_bazaar: {
    id: "src-wiki-sb",
    title: "Spice Bazaar, Istanbul",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Spice_Bazaar,_Istanbul",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_dolmabahce: {
    id: "src-wiki-dol",
    title: "Dolmabah\xE7e Palace",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Dolmabah%C3%A7e_Palace",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_maidens: {
    id: "src-wiki-mt",
    title: "Maiden's Tower",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Maiden%27s_Tower",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_little_hs: {
    id: "src-wiki-lhs",
    title: "Little Hagia Sophia",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Little_Hagia_Sophia",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_pammakaristos: {
    id: "src-wiki-pam",
    title: "Pammakaristos Church",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Pammakaristos_Church",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_walls: {
    id: "src-wiki-walls",
    title: "Walls of Constantinople",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Walls_of_Constantinople",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_column: {
    id: "src-wiki-col",
    title: "Column of Constantine",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Column_of_Constantine",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_valens: {
    id: "src-wiki-val",
    title: "Aqueduct of Valens",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Aqueduct_of_Valens",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_silivri: {
    id: "src-wiki-sil",
    title: "Silivri",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Silivri",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_rumeli: {
    id: "src-wiki-rum",
    title: "Rumelihisar\u0131",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Rumelihisar%C4%B1",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_anadolu: {
    id: "src-wiki-ana",
    title: "Anadoluhisar\u0131",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Anadoluhisar%C4%B1",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_hippodrome: {
    id: "src-wiki-hip",
    title: "Hippodrome of Constantinople",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Hippodrome_of_Constantinople",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_obelisk: {
    id: "src-wiki-obe",
    title: "Obelisk of Theodosius",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Obelisk_of_Theodosius",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_yedikule: {
    id: "src-wiki-yed",
    title: "Yedikule Fortress",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Yedikule_Fortress",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_beylerbeyi: {
    id: "src-wiki-bey",
    title: "Beylerbeyi Palace",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Beylerbeyi_Palace",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_rustem: {
    id: "src-wiki-rus",
    title: "R\xFCstem Pasha Mosque",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/R%C3%BCstem_Pasha_Mosque",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_zeyrek: {
    id: "src-wiki-zey",
    title: "Zeyrek Mosque",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Zeyrek_Mosque",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_tekfur: {
    id: "src-wiki-tek",
    title: "Palace of the Porphyrogenitus",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Palace_of_the_Porphyrogenitus",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  },
  wiki_celsus: {
    id: "src-wiki-cel",
    title: "Library of Celsus",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Library_of_Celsus",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  }
};
var IMG_HAGIA = "/src/assets/images/hero_hagia_sophia_1797664428707.jpg";
var IMG_GALATA = "/src/assets/images/galata_tower_istanbul_1797664429364.jpg";
var IMG_CISTERN = "/src/assets/images/basilica_cistern_istanbul_1797664430294.jpg";
var IMG_TOPKAPI = "/src/assets/images/topkapi_palace_courtyard_1797664430891.jpg";
var IMG_BLUE = "/src/assets/images/sultan_ahmed_mosque_1797664430603.jpg";
var IMG_MAIDEN = "/src/assets/images/maidens_tower_bosphorus_1797664431440.jpg";
function makeTranslations(nameEn, nameTr, nameAr, descEn, descTr, descAr, sigEn, sigTr, sigAr, periodEn, periodTr, periodAr) {
  return {
    en: { name: nameEn, description: descEn, historicalSignificance: sigEn, periodLabel: periodEn },
    tr: { name: nameTr, description: descTr, historicalSignificance: sigTr, periodLabel: periodTr },
    ar: { name: nameAr, description: descAr, historicalSignificance: sigAr, periodLabel: periodAr }
  };
}
var SEED_LOCATIONS = [
  {
    id: "loc-hagia-sophia",
    slug: "hagia-sophia",
    accessionCode: "HAR-IST-001",
    officialName: "Hagia Sophia",
    altNames: ["Ayasofya", "Ayasofya-i Kebir Cami-i \u015Eerifi", "Church of Holy Wisdom"],
    historicalNames: ["Megale Ekklesia", "Sancta Sophia"],
    description: "Built under Emperor Justinian I between 532 and 537 CE by the architects Anthemius of Tralles and Isidore of Miletus, Hagia Sophia reshaped late antique engineering with a massive pendentive dome spanning nearly 31 meters. It served as the principal cathedral of the Byzantine Empire, became an imperial Ottoman mosque in 1453, opened as a museum in 1935, and returned to mosque status in 2020.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Sultan Ahmet, Ayasofya Meydan\u0131 No:1, Fatih, Istanbul",
    latitude: 41.0086,
    longitude: 28.9802,
    elevationM: 32,
    category: "mosque",
    periodSlug: "byzantine",
    periodLabel: "Byzantine \xB7 Ottoman",
    constructionDateText: "532\u2013537 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing monument; active mosque and upper-gallery visitor route",
    historicalSignificance: "Defines a millennium of pendentive dome architecture across both Byzantine and Ottoman traditions.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q12506",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Hagia_Sophia",
    thumbnailUrl: IMG_HAGIA,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-15T12:00:00Z",
    translations: makeTranslations(
      "Hagia Sophia",
      "Ayasofya",
      "\u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627",
      "Built under Emperor Justinian I between 532 and 537 CE by Anthemius of Tralles and Isidore of Miletus, Hagia Sophia pioneered the monumental pendentive dome.",
      "\u0130mparator I. Justinianus d\xF6neminde Trallesli Anthemius ve Miletli Isidorus taraf\u0131ndan 532\u2013537 y\u0131llar\u0131 aras\u0131nda in\u015Fa edilen Ayasofya, an\u0131tsal pandantifli kubbesiyle mimarl\u0131k tarihini d\xF6n\xFC\u015Ft\xFCrd\xFC.",
      "\u0634\u064F\u064A\u0650\u0651\u062F\u062A \u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0641\u064A \u0639\u0647\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u062C\u0633\u062A\u0646\u064A\u0627\u0646 \u0627\u0644\u0623\u0648\u0644 \u0628\u064A\u0646 \u0639\u0627\u0645\u064A 532 \u0648537 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0639\u0644\u0649 \u064A\u062F \u0623\u0646\u062B\u064A\u0645\u064A\u0648\u0633 \u0648\u0625\u064A\u0632\u064A\u062F\u0648\u0631\u060C \u0648\u062A\u064F\u0639\u062F \u0639\u0644\u0627\u0645\u0629 \u0641\u0627\u0631\u0642\u0629 \u0641\u064A \u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0642\u0628\u0627\u0628 \u0627\u0644\u0636\u062E\u0645\u0629.",
      "Defines a millennium of pendentive dome architecture across both Byzantine and Ottoman traditions.",
      "Hem Bizans hem Osmanl\u0131 mimari geleneklerinde bin y\u0131ll\u0131k kubbe in\u015Faat\u0131n\u0131 bi\xE7imlendirdi.",
      "\u0634\u0643\u0651\u0644\u062A \u0645\u0631\u062C\u0639\u0627\u064B \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B \u0644\u0644\u0642\u0628\u0627\u0628 \u0627\u0644\u0636\u062E\u0645\u0629 \u0639\u0628\u0631 \u0627\u0644\u0639\u0635\u0631\u064A\u0646 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A \u0648\u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Byzantine \xB7 Ottoman",
      "Bizans \xB7 Osmanl\u0131",
      "\u0628\u064A\u0632\u0646\u0637\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Ayasofya-i Kebir Cami-i \u015Eerifi",
      accessibility: "Ground floor prayer hall and separate upper gallery visitor access.",
      openingHours: "Check official Ministry of Culture and Tourism notices before visiting.",
      restorationStatus: "Ongoing phased conservation of dome ribs, masonry, and mosaics.",
      visitorInfo: "Modest dress expected for mosque entry; upper gallery uses ticketed access.",
      recentUpdates: "Visitor circulation separated from active worship area in 2024.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-hs-1",
        title: "Justinianic Basilica Dedicated",
        description: "Following the Nika riots of 532, the third basilica was consecrated on December 27, 537 CE.",
        startYear: 532,
        endYear: 537,
        datePrecision: "EXACT_DAY",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "ev-hs-2",
        title: "Dome Collapse and Reconstruction",
        description: "Earthquakes cracked the original flatter dome; Isidore the Younger rebuilt it roughly 6 meters higher by 562.",
        startYear: 558,
        endYear: 562,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "ev-hs-3",
        title: "Conversion to Imperial Ottoman Mosque",
        description: "Sultan Mehmed II ordered the cathedral converted into a mosque in 1453, initiating minaret and buttress additions.",
        startYear: 1453,
        endYear: 1453,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_istanbul"
      },
      {
        id: "ev-hs-4",
        title: "Fossati Restoration",
        description: "Swiss-Italian brothers Gaspare and Giuseppe Fossati stabilized the structure and documented interior mosaics (1847\u20131849).",
        startYear: 1847,
        endYear: 1849,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "ev-hs-5",
        title: "UNESCO World Heritage Inscription",
        description: "Inscribed as part of the Historic Areas of Istanbul.",
        startYear: 1985,
        endYear: 1985,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_istanbul"
      }
    ],
    claims: [
      {
        id: "cl-hs-1",
        text: "The central dome rises approximately 55.6 meters above the marble floor and rests on four triangular pendentives.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "cl-hs-2",
        text: "Hagia Sophia forms part of the UNESCO-listed Historic Areas of Istanbul (Criterion i, ii, iii, iv).",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "unesco_istanbul"
      }
    ],
    media: [
      {
        id: "med-hs-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Hagia Sophia courtyard at dusk",
        description: "Contemporary architectural plate showing the central dome, western buttresses, and Ottoman minarets.",
        url: IMG_HAGIA,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-hs-1",
        title: "Justinianic Basilica vs. Imperial Ottoman Complex",
        viewpointNote: "Western plaza elevation looking northeast toward the central dome.",
        historicalLabel: "Byzantine Cathedral Phase",
        historicalYear: "562\u20131453 CE",
        historicalDetail: "Single atrium entrance, exposed brick dome profile without minarets, imperial mosaic program across nave and apse.",
        currentLabel: "Ottoman & Present Complex",
        currentYear: "1453\u2013Present",
        currentDetail: "Four corner minarets, exterior Mimar Sinan buttressing, imperial tombs (t\xFCrbeler) framing the south courtyard, and calligraphic medallions.",
        imageUrl: IMG_HAGIA,
        confidence: "HIGH",
        approximate: false
      }
    ]
  },
  {
    id: "loc-sultan-ahmed",
    slug: "sultan-ahmed-mosque",
    accessionCode: "HAR-IST-002",
    officialName: "Sultan Ahmed Mosque",
    altNames: ["Blue Mosque", "Sultanahmet Camii"],
    historicalNames: ["Sultan Ahmed K\xFClliyesi"],
    description: "Commissioned by Sultan Ahmed I and designed by Sedefk\xE2r Mehmed A\u011Fa between 1609 and 1617, the Sultan Ahmed Mosque stands opposite Hagia Sophia. Its six slender minarets and cascading lead-clad semi-domes culminate in an interior lined with over 20,000 handmade \u0130znik ceramic tiles.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Binbirdirek, At Meydan\u0131 Cd No:10, Fatih, Istanbul",
    latitude: 41.0054,
    longitude: 28.9768,
    elevationM: 29,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "1609\u20131617 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque; major multi-year restoration completed in 2023",
    historicalSignificance: "Culmination of two centuries of classical Ottoman imperial mosque composition.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q39251",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Blue_Mosque,_Istanbul",
    thumbnailUrl: IMG_BLUE,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-14T10:00:00Z",
    translations: makeTranslations(
      "Sultan Ahmed Mosque",
      "Sultanahmet Camii",
      "\u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F",
      "Commissioned by Sultan Ahmed I and designed by Sedefk\xE2r Mehmed A\u011Fa (1609\u20131617), renowned for six minarets and more than 20,000 \u0130znik tiles.",
      "Sultan I. Ahmed taraf\u0131ndan yapt\u0131r\u0131lan ve Sedefk\xE2r Mehmed A\u011Fa taraf\u0131ndan 1609\u20131617 aras\u0131nda in\u015Fa edilen cami, alt\u0131 minaresi ve 20 bini a\u015Fk\u0131n \u0130znik \xE7inisiyle tan\u0131n\u0131r.",
      "\u0623\u064F\u0646\u0634\u0626 \u0628\u0623\u0645\u0631 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F \u0627\u0644\u0623\u0648\u0644 \u0648\u0635\u0645\u0645\u0647 \u0635\u062F\u0641\u0643\u0627\u0631 \u0645\u062D\u0645\u062F \u0622\u063A\u0627 \u0628\u064A\u0646 \u0639\u0627\u0645\u064A 1609 \u06481617\u060C \u0648\u064A\u0634\u062A\u0647\u0631 \u0628\u0645\u0622\u0630\u0646\u0647 \u0627\u0644\u0633\u062A \u0648\u0623\u0643\u062B\u0631 \u0645\u0646 \u0639\u0634\u0631\u064A\u0646 \u0623\u0644\u0641 \u0628\u0644\u0627\u0637\u0629 \u0625\u0632\u0646\u064A\u0642.",
      "Culmination of classical Ottoman mosque geometry.",
      "Klasik Osmanl\u0131 cami mimarisinin doruk \xF6rneklerinden biridir.",
      "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u0644\u0644\u0645\u0633\u0627\u062C\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "Sultanahmet Camii",
      accessibility: "Level courtyard approach; visitor entrance on the Hippodrome side.",
      openingHours: "Open daily outside prayer times; verify Friday schedule locally.",
      restorationStatus: "Major dome, courtyard, and tile conservation reopened in 2023.",
      visitorInfo: "Free admission; head coverings and quiet conduct requested inside.",
      recentUpdates: "Freshly conserved stained glass and marble courtyard paving.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-bm-1",
        title: "Foundation and Construction",
        description: "Built on the site of the former Byzantine Great Palace under architect Sedefk\xE2r Mehmed A\u011Fa.",
        startYear: 1609,
        endYear: 1617,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_blue_mosque"
      },
      {
        id: "ev-bm-2",
        title: "Comprehensive 21st-Century Restoration",
        description: "Six-year structural and decorative conservation completed in April 2023.",
        startYear: 2017,
        endYear: 2023,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_blue_mosque"
      }
    ],
    claims: [
      {
        id: "cl-bm-1",
        text: "The main dome spans 23.5 meters in diameter and rises to 43 meters at its apex.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_blue_mosque"
      }
    ],
    media: [
      {
        id: "med-bm-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Inner marble courtyard at dawn",
        description: "Shad\u0131rvan ablution pavilion framed by domed arcades and slender minarets.",
        url: IMG_BLUE,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-bm-1",
        title: "Byzantine Great Palace Footprints vs. Mosque Courtyard",
        viewpointNote: "Courtyard axis facing south toward the mihrab wall.",
        historicalLabel: "17th-Century Imperial Complex",
        historicalYear: "1617 CE",
        historicalDetail: "Included a madrasa, imperial pavilion, hospital, primary school, and vaulted market street.",
        currentLabel: "Conserved Mosque Precinct",
        currentYear: "2023\u2013Present",
        currentDetail: "Main prayer hall, six minarets, ablution courtyard, and landscaped Sultanahmet park.",
        imageUrl: IMG_BLUE,
        confidence: "HIGH",
        approximate: true
      }
    ]
  },
  {
    id: "loc-suleymaniye",
    slug: "suleymaniye-mosque",
    accessionCode: "HAR-IST-003",
    officialName: "S\xFCleymaniye Mosque",
    altNames: ["S\xFCleymaniye Camii", "Suleymaniye"],
    historicalNames: ["S\xFCleymaniye K\xFClliyesi"],
    description: "Designed by imperial architect Mimar Sinan for Sultan Suleiman the Magnificent (1550\u20131557), the S\xFCleymaniye crowns Istanbul\u2019s Third Hill as a complete civic complex featuring madrasas, a hospital, baths, soup kitchen, and the mausoleums of Suleiman and H\xFCrrem Sultan.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "S\xFCleymaniye, Prof. S\u0131dd\u0131k Sami Onar Cd. No:1, Fatih, Istanbul",
    latitude: 41.0161,
    longitude: 28.9639,
    elevationM: 58,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "1550\u20131557 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing monument; active mosque and historic hillside gardens",
    historicalSignificance: "Landmark achievement of Mimar Sinan\u2019s structural and acoustic mastery.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q180758",
    wikipediaUrl: "https://en.wikipedia.org/wiki/S%C3%BCleymaniye_Mosque",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "S\xFCleymaniye Mosque",
      "S\xFCleymaniye Camii",
      "\u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u064A\u0645\u0627\u0646\u064A\u0629",
      "Designed by Mimar Sinan for Sultan Suleiman the Magnificent between 1550 and 1557, crowning Istanbul\u2019s Third Hill.",
      "Mimar Sinan taraf\u0131ndan Kanuni Sultan S\xFCleyman i\xE7in 1550\u20131557 aras\u0131nda in\u015Fa edilen k\xFClliye, \u0130stanbul\u2019un \xFC\xE7\xFCnc\xFC tepesine h\xE2kimdir.",
      "\u0635\u0645\u0645\u0647 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0644\u0644\u0633\u0644\u0637\u0627\u0646 \u0633\u0644\u064A\u0645\u0627\u0646 \u0627\u0644\u0642\u0627\u0646\u0648\u0646\u064A \u0628\u064A\u0646 1550 \u06481557 \u0648\u064A\u062A\u0631\u0628\u0639 \u0639\u0644\u0649 \u0627\u0644\u062A\u0644\u0629 \u0627\u0644\u062B\u0627\u0644\u062B\u0629 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Landmark achievement of Mimar Sinan.",
      "Mimar Sinan\u2019\u0131n yap\u0131sal ve akustik ustal\u0131\u011F\u0131n\u0131n ba\u015Fyap\u0131t\u0131d\u0131r.",
      "\u0625\u0646\u062C\u0627\u0632 \u0645\u0639\u0645\u0627\u0631\u064A \u0648\u0635\u0648\u062A\u064A \u0628\u0627\u0631\u0632 \u0644\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "S\xFCleymaniye Camii ve K\xFClliyesi",
      accessibility: "Step-free access available from outer terrace gates.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Well-preserved following comprehensive 2007\u20132010 conservation.",
      visitorInfo: "Includes terrace views overlooking the Golden Horn and tombs in the garden.",
      recentUpdates: "Surrounding historic wooden houses and madrasa streets remain active.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-sul-1",
        title: "Imperial Complex Completed",
        description: "Mimar Sinan completed the mosque and its surrounding social foundations in seven years.",
        startYear: 1550,
        endYear: 1557,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_suleymaniye"
      }
    ],
    claims: [
      {
        id: "cl-sul-1",
        text: "Hollow earthenware resonators were embedded around the dome drum to balance indoor acoustics.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_suleymaniye"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-topkapi",
    slug: "topkapi-palace",
    accessionCode: "HAR-IST-004",
    officialName: "Topkap\u0131 Palace",
    altNames: ["Topkapi", "Topkap\u0131 Saray\u0131"],
    historicalNames: ["Saray-\u0131 Cedid-i Amire"],
    description: "For nearly four centuries after Mehmed II began construction in 1459, Topkap\u0131 Palace served as the primary residence and administrative heart of the Ottoman Empire. Four sequential courtyards transition from public state councils to the private Harem and Bosphorus pavilions.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Cankurtaran, Fatih, Istanbul",
    latitude: 41.0115,
    longitude: 28.9834,
    elevationM: 40,
    category: "palace",
    periodSlug: "ottoman",
    periodLabel: "Ottoman Imperial",
    constructionDateText: "1459\u20131465 CE (expanded through 18th c.)",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Museum complex administered by the National Palaces Directorate",
    historicalSignificance: "Seat of Ottoman court governance, diplomacy, and imperial collections.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q167605",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Topkap%C4%B1_Palace",
    thumbnailUrl: IMG_TOPKAPI,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-12T10:00:00Z",
    translations: makeTranslations(
      "Topkap\u0131 Palace",
      "Topkap\u0131 Saray\u0131",
      "\u0642\u0635\u0631 \u0637\u0648\u0628 \u0642\u0627\u0628\u064A",
      "Primary residence and administrative center of the Ottoman sultans for nearly 400 years, arranged around four landscaped courtyards.",
      "Neredeyse 400 y\u0131l boyunca Osmanl\u0131 padi\u015Fahlar\u0131n\u0131n ikametg\xE2h\u0131 ve y\xF6netim merkezi olan saray, d\xF6rt ard\u0131\u015F\u0131k avlu \xFCzerine kuruludur.",
      "\u0627\u0644\u0645\u0642\u0631 \u0627\u0644\u0631\u0626\u064A\u0633\u064A \u0648\u0645\u0631\u0643\u0632 \u0627\u0644\u0625\u062F\u0627\u0631\u0629 \u0644\u0644\u0633\u0644\u0627\u0637\u064A\u0646 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u064A\u0646 \u0644\u0642\u0631\u0627\u0628\u0629 \u0623\u0631\u0628\u0639\u0629 \u0642\u0631\u0648\u0646\u060C \u064A\u062A\u0623\u0644\u0641 \u0645\u0646 \u0623\u0631\u0628\u0639\u0629 \u0623\u0641\u0646\u064A\u0629 \u0645\u062A\u062A\u0627\u0644\u064A\u0629.",
      "Seat of Ottoman court governance and imperial collections.",
      "Osmanl\u0131 saray y\xF6netiminin ve imparatorluk koleksiyonlar\u0131n\u0131n kalbidir.",
      "\u0645\u0631\u0643\u0632 \u0627\u0644\u062D\u0643\u0645 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A \u0648\u0627\u0644\u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629.",
      "Ottoman Imperial",
      "Osmanl\u0131 \u0130mparatorlu\u011Fu",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A"
    ),
    presentInfo: {
      presentName: "Topkap\u0131 Saray\u0131 M\xFCzesi",
      accessibility: "Courtyards are mostly cobbled; partial ramp access exists.",
      openingHours: "Closed Tuesdays historically; verify National Palaces schedule.",
      restorationStatus: "Continuous conservation across Harem, kitchens, and treasury wings.",
      visitorInfo: "Combined ticket options typically include Harem and Hagia Irene.",
      recentUpdates: "Rotating exhibitions of archival maps and manuscripts.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-top-1",
        title: "Founding Under Mehmed II",
        description: "Construction of the inner palace complex overlooking the Golden Horn and Sea of Marmara.",
        startYear: 1459,
        endYear: 1465,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_topkapi"
      },
      {
        id: "ev-top-2",
        title: "Converted to Public Museum",
        description: "By decree of the Republic of T\xFCrkiye, the palace opened as a public museum in 1924.",
        startYear: 1924,
        endYear: 1924,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_topkapi"
      }
    ],
    claims: [
      {
        id: "cl-top-1",
        text: "Imperial residence relocated primarily to Dolmabah\xE7e Palace in the mid-19th century.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_topkapi"
      }
    ],
    media: [
      {
        id: "med-top-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Arched marble courtyard and plane trees",
        description: "Ottoman colonnade framing a carved marble kiosk fountain.",
        url: IMG_TOPKAPI,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-top-1",
        title: "Courtly Complex vs. National Museum",
        viewpointNote: "Second Court colonnade looking east toward the Imperial Council wing.",
        historicalLabel: "Active Ottoman Court",
        historicalYear: "16th\u201318th c.",
        historicalDetail: "Thousands of palace pages, artisans, cooks, and guards operated daily across the courtyards.",
        currentLabel: "Open Museum Grounds",
        currentYear: "1924\u2013Present",
        currentDetail: "Preserved pavilions, archival display halls, and historic plane-tree gardens open to visitors.",
        imageUrl: IMG_TOPKAPI,
        confidence: "HIGH",
        approximate: true
      }
    ]
  },
  {
    id: "loc-basilica-cistern",
    slug: "basilica-cistern",
    accessionCode: "HAR-IST-005",
    officialName: "Basilica Cistern",
    altNames: ["Yerebatan Sarn\u0131c\u0131", "Sunken Palace"],
    historicalNames: ["Basilike Kinterna"],
    description: "Constructed in 532 CE under Emperor Justinian I to supply water to the Great Palace of Constantinople, the Basilica Cistern holds 336 reused classical marble columns arranged in twelve vaulted rows above a subterranean basin.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Alemdar, Yerebatan Cd. 1/3, Fatih, Istanbul",
    latitude: 41.0084,
    longitude: 28.9779,
    elevationM: 12,
    category: "cistern",
    periodSlug: "byzantine",
    periodLabel: "Byzantine",
    constructionDateText: "532 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Restored underground museum open daily",
    historicalSignificance: "Largest surviving covered cistern from Byzantine Constantinople, fed via the Valens Aqueduct system.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q180756",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Basilica_Cistern",
    thumbnailUrl: IMG_CISTERN,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-12T10:00:00Z",
    translations: makeTranslations(
      "Basilica Cistern",
      "Yerebatan Sarn\u0131c\u0131",
      "\u0635\u0647\u0631\u064A\u062C \u0627\u0644\u0628\u0627\u0632\u064A\u0644\u064A\u0643",
      "Built in 532 CE under Justinian I, supported by 336 classical marble columns reflected in shallow subterranean water.",
      "532 y\u0131l\u0131nda I. Justinianus taraf\u0131ndan yapt\u0131r\u0131lan sarn\u0131\xE7, 336 mermer s\xFCtun ve tu\u011Fla \xE7apraz tonozlar\u0131yla ayaktad\u0131r.",
      "\u0628\u064F\u0646\u064A \u0639\u0627\u0645 532 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0641\u064A \u0639\u0647\u062F \u062C\u0633\u062A\u0646\u064A\u0627\u0646 \u0627\u0644\u0623\u0648\u0644\u060C \u0648\u064A\u0633\u062A\u0646\u062F \u0625\u0644\u0649 336 \u0639\u0645\u0648\u062F\u0627\u064B \u0631\u062E\u0627\u0645\u064A\u0627\u064B \u062A\u0646\u0639\u0643\u0633 \u0641\u064A \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u062C\u0648\u0641\u064A\u0629.",
      "Largest surviving Byzantine covered cistern.",
      "Bizans Konstantinopolisi\u2019nden g\xFCn\xFCm\xFCze ula\u015Fan en b\xFCy\xFCk kapal\u0131 sarn\u0131\xE7t\u0131r.",
      "\u0623\u0643\u0628\u0631 \u0635\u0647\u0631\u064A\u062C \u0645\u063A\u0637\u0649 \u0628\u0627\u0642\u064D \u0645\u0646 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629.",
      "Byzantine",
      "Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A"
    ),
    presentInfo: {
      presentName: "Yerebatan Sarn\u0131c\u0131 M\xFCzesi",
      accessibility: "Modern low-profile steel walkways suspended over shallow water; elevator access added.",
      openingHours: "Open daily; extended evening hours often offered.",
      restorationStatus: "Major seismic strengthening and lighting overhaul completed in 2022.",
      visitorInfo: "Highlights include the two reused Medusa column bases in the northwest corner.",
      recentUpdates: "Low-glare warm lighting reveals brick groin vaulting without water glare.",
      officialUrl: "https://yerebatan.com/"
    },
    events: [
      {
        id: "ev-cis-1",
        title: "Imperial Water Reservoir Built",
        description: "Commissioned under Justinian I beneath the former Stoa Basilica.",
        startYear: 532,
        endYear: 532,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_cistern"
      },
      {
        id: "ev-cis-2",
        title: "Seismic & Walkway Restoration",
        description: "Corrosion-resistant walkways and steel tension cables completed in July 2022.",
        startYear: 2017,
        endYear: 2022,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_cistern"
      }
    ],
    claims: [
      {
        id: "cl-cis-1",
        text: "Approximately 138 meters long by 65 meters wide, historically holding up to 80,000 cubic meters of water.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_cistern"
      }
    ],
    media: [
      {
        id: "med-cis-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Subterranean marble colonnade",
        description: "Corinthian capitals and brick groin vaults mirrored in still basin water.",
        url: IMG_CISTERN,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: []
  },
  {
    id: "loc-chora",
    slug: "chora-church",
    accessionCode: "HAR-IST-006",
    officialName: "Chora Church",
    altNames: ["Kariye", "Kariye Camii", "Kariye Mosque"],
    historicalNames: ["Church of the Holy Saviour in Chora"],
    description: "Celebrated for its late Byzantine Palaiologan mosaics and frescoes commissioned by statesman Theodore Metochites (c. 1315\u20131321), Chora preserves one of the most complete surviving cycles of medieval narrative iconography in the Mediterranean.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Dervi\u015F Ali, Kariye Cami Sk. No:18, Fatih, Istanbul",
    latitude: 41.0312,
    longitude: 28.9392,
    elevationM: 55,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Late Byzantine",
    constructionDateText: "11th c. (mosaics 1315\u20131321 CE)",
    datePrecision: "APPROX_DECADE",
    currentCondition: "Restored monument reopened for worship and public visits in 2024",
    historicalSignificance: "Pinnacle of Palaiologan-era mosaic and fresco storytelling.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q501881",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Chora_Church",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Chora Church",
      "Kariye Camii (Khora)",
      "\u0643\u0646\u064A\u0633\u0629 \u062E\u0648\u0631\u0627 (\u062C\u0627\u0645\u0639 \u0643\u0627\u0631\u064A\u0647)",
      "Renowned for late Byzantine mosaics and frescoes commissioned by Theodore Metochites between 1315 and 1321.",
      "1315\u20131321 aras\u0131nda Theodoros Metokhites taraf\u0131ndan yapt\u0131r\u0131lan ge\xE7 Bizans mozaikleri ve freskleriyle d\xFCnyaca tan\u0131n\u0131r.",
      "\u062A\u0634\u062A\u0647\u0631 \u0628\u0641\u0633\u064A\u0641\u0633\u0627\u0626\u0647\u0627 \u0648\u062C\u062F\u0627\u0631\u064A\u0627\u062A\u0647\u0627 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0627\u0644\u0645\u062A\u0623\u062E\u0631\u0629 \u0627\u0644\u062A\u064A \u0631\u064F\u0633\u0645\u062A \u0628\u064A\u0646 \u0639\u0627\u0645\u064A 1315 \u06481321.",
      "Pinnacle of Palaiologan-era narrative mosaics.",
      "Palaiologos d\xF6nemi anlat\u0131sal mozaik sanat\u0131n\u0131n zirvesidir.",
      "\u0630\u0631\u0648\u0629 \u0641\u0646 \u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0627\u0644\u0633\u0631\u062F\u064A\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u0628\u0627\u0644\u064A\u0648\u0644\u0648\u063A\u064A.",
      "Late Byzantine",
      "Ge\xE7 Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Kariye Camii",
      accessibility: "Ground-level courtyard and narthex; modest interior steps.",
      openingHours: "Check current visiting hours separated from prayer times.",
      restorationStatus: "Extensive conservation completed prior to 2024 reopening.",
      visitorInfo: "Located near the Edirnekap\u0131 section of the Theodosian Walls.",
      recentUpdates: "Mosaics in the inner/outer narthex remain visible during visiting windows.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-cho-1",
        title: "Metochites Mosaic & Fresco Program",
        description: "Theodore Metochites funded the outer narthex, parecclesion frescoes, and golden narrative mosaics.",
        startYear: 1315,
        endYear: 1321,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_chora"
      }
    ],
    claims: [
      {
        id: "cl-cho-1",
        text: "The word Chora translates to \u201Cin the country,\u201D referencing its original position outside Constantine\u2019s early walls.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_chora"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-galata-tower",
    slug: "galata-tower",
    accessionCode: "HAR-IST-007",
    officialName: "Galata Tower",
    altNames: ["Galata Kulesi", "Christea Turris"],
    historicalNames: ["Tower of Christ"],
    description: "Erected in 1348 by the Genoese colony of Galata at the northern edge of the Golden Horn, this cylindrical limestone watchtower served as a fortification, prison, and Ottoman fire-spotting tower. Its conical cap anchors the skyline between Karak\xF6y and Beyo\u011Flu.",
    city: "Istanbul",
    region: "Beyo\u011Flu",
    country: "T\xFCrkiye",
    address: "Bereketzade, Galata Kulesi Sk., Beyo\u011Flu, Istanbul",
    latitude: 41.0256,
    longitude: 28.9744,
    elevationM: 61,
    category: "monument",
    periodSlug: "genoese",
    periodLabel: "Genoese \xB7 Ottoman",
    constructionDateText: "1348 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Museum tower with panoramic viewing terrace",
    historicalSignificance: "Defining landmark of medieval Genoese maritime presence on the Golden Horn.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q215826",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Galata_Tower",
    thumbnailUrl: IMG_GALATA,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-14T10:00:00Z",
    translations: makeTranslations(
      "Galata Tower",
      "Galata Kulesi",
      "\u0628\u0631\u062C \u063A\u0644\u0637\u0629",
      "Built in 1348 by the Genoese colony north of the Golden Horn, later serving as an Ottoman observation and fire-watch tower.",
      "1348 y\u0131l\u0131nda Cenevizliler taraf\u0131ndan Hali\xE7\u2019in kuzeyinde in\u015Fa edilen kule, Osmanl\u0131 d\xF6neminde yang\u0131n g\xF6zetleme kulesi olarak da kullan\u0131ld\u0131.",
      "\u0628\u0646\u0627\u0647 \u0627\u0644\u0645\u0633\u062A\u0648\u0637\u0646\u0648\u0646 \u0627\u0644\u062C\u0646\u0648\u064A\u0648\u0646 \u0639\u0627\u0645 1348 \u0634\u0645\u0627\u0644 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0630\u0647\u0628\u064A\u060C \u0648\u0627\u0633\u062A\u064F\u062E\u062F\u0645 \u0644\u0627\u062D\u0642\u0627\u064B \u0628\u0631\u062C\u0627\u064B \u0644\u0644\u0645\u0631\u0627\u0642\u0628\u0629 \u0648\u0625\u0637\u0641\u0627\u0621 \u0627\u0644\u062D\u0631\u0627\u0626\u0642 \u0641\u064A \u0627\u0644\u0639\u0647\u062F \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Signature landmark of medieval Genoese Istanbul.",
      "Orta\xE7a\u011F Ceneviz varl\u0131\u011F\u0131n\u0131n \u0130stanbul\u2019daki simge yap\u0131s\u0131d\u0131r.",
      "\u0623\u0628\u0631\u0632 \u0645\u0639\u0627\u0644\u0645 \u0627\u0644\u0648\u062C\u0648\u062F \u0627\u0644\u062C\u0646\u0648\u064A \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644 \u062E\u0644\u0627\u0644 \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0648\u0633\u0637\u0649.",
      "Genoese \xB7 Ottoman",
      "Ceneviz \xB7 Osmanl\u0131",
      "\u062C\u0646\u0648\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Galata Kulesi M\xFCzesi",
      accessibility: "Elevator serves upper gallery levels; final balcony stairs are narrow.",
      openingHours: "Open daily; sunset hours experience peak queues.",
      restorationStatus: "Roof finial and exterior masonry restored in 2020 and 2024.",
      visitorInfo: "Exhibits chronicle Byzantine, Genoese, and Ottoman Galata.",
      recentUpdates: "Timed-entry visitor pacing protects the exterior gallery.",
      officialUrl: "https://www.turkishmuseums.com/"
    },
    events: [
      {
        id: "ev-gal-1",
        title: "Genoese Watchtower Completed",
        description: "Built as the summit citadel of the walled Genoese colony of Galata.",
        startYear: 1348,
        endYear: 1348,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Genoese",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_galata"
      },
      {
        id: "ev-gal-2",
        title: "Ottoman Fire-Watch Service",
        description: "Rebuilt after fires in 1794 and 1831; manned to signal neighborhood fires across the Golden Horn.",
        startYear: 1717,
        endYear: 1960,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Ottoman \xB7 Modern",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_galata"
      }
    ],
    claims: [
      {
        id: "cl-gal-1",
        text: "The conical roof and masonry rise roughly 62\u201367 meters depending on base reference.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_galata"
      }
    ],
    media: [
      {
        id: "med-gal-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Cobblestone ascent toward Galata Tower",
        description: "Afternoon side light on the cylindrical Genoese ashlar masonry.",
        url: IMG_GALATA,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: [
      {
        id: "cmp-gal-1",
        title: "1348 Genoese Citadel vs. Modern Museum Quarter",
        viewpointNote: "Southern cobblestone approach looking north up the slope.",
        historicalLabel: "Walled Genoese Bastion",
        historicalYear: "1348\u20131453 CE",
        historicalDetail: "Surrounded by defensive ramparts descending to the Golden Horn shipyard piers.",
        currentLabel: "Open Urban Square & Museum",
        currentYear: "2020\u2013Present",
        currentDetail: "Ramparts largely removed; pedestrianized plaza and exhibition floors inside the tower.",
        imageUrl: IMG_GALATA,
        confidence: "MEDIUM",
        approximate: true
      }
    ]
  },
  {
    id: "loc-grand-bazaar",
    slug: "grand-bazaar",
    accessionCode: "HAR-IST-008",
    officialName: "Grand Bazaar",
    altNames: ["Kapal\u0131\xE7ar\u015F\u0131", "Covered Market"],
    historicalNames: ["Cevahir Bedesteni", "\xC7ar\u015F\u0131-y\u0131 Kebir"],
    description: "Begun in 1455 shortly after the Ottoman conquest to generate revenue for Hagia Sophia, the Grand Bazaar evolved into one of the world\u2019s oldest and largest covered markets, spanning over 60 vaulted streets and thousands of shops.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Beyaz\u0131t, Fatih, Istanbul",
    latitude: 41.0106,
    longitude: 28.9681,
    elevationM: 46,
    category: "bazaar",
    periodSlug: "ottoman",
    periodLabel: "Early Ottoman",
    constructionDateText: "1455\u20131461 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active historic covered market",
    historicalSignificance: "Enduring Eurasian commercial hub across five and a half centuries.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q185697",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Grand_Bazaar,_Istanbul",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Grand Bazaar",
      "Kapal\u0131\xE7ar\u015F\u0131",
      "\u0627\u0644\u0628\u0627\u0632\u0627\u0631 \u0627\u0644\u0643\u0628\u064A\u0631",
      "Begun in 1455 under Mehmed II, one of the oldest and largest covered markets in the world with over 60 vaulted streets.",
      "1455\u2019te Fatih Sultan Mehmed d\xF6neminde temelleri at\u0131lan Kapal\u0131\xE7ar\u015F\u0131, 60\u2019tan fazla soka\u011F\u0131yla d\xFCnyan\u0131n en eski kapal\u0131 \xE7ar\u015F\u0131lar\u0131ndand\u0131r.",
      "\u0628\u062F\u0623 \u0628\u0646\u0627\u0624\u0647 \u0639\u0627\u0645 1455 \u0641\u064A \u0639\u0647\u062F \u0645\u062D\u0645\u062F \u0627\u0644\u0641\u0627\u062A\u062D \u0648\u064A\u064F\u0639\u062F \u0645\u0646 \u0623\u0642\u062F\u0645 \u0648\u0623\u0643\u0628\u0631 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0627\u0644\u0645\u0633\u0642\u0648\u0641\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645.",
      "Enduring commercial hub linking Ottoman trade routes.",
      "Osmanl\u0131 ticaret yollar\u0131n\u0131n be\u015F y\xFCzy\u0131ll\u0131k kesintisiz merkezidir.",
      "\u0645\u0631\u0643\u0632 \u062A\u062C\u0627\u0631\u064A \u062D\u064A \u064A\u0631\u0628\u0637 \u0637\u0631\u0642 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0645\u0646\u0630 \u0642\u0631\u0648\u0646.",
      "Early Ottoman",
      "Erken Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "Kapal\u0131\xE7ar\u015F\u0131",
      accessibility: "Flat main avenues; some historic han courtyards have steps.",
      openingHours: "Traditionally closed Sundays.",
      restorationStatus: "Roof leadwork and vault conservation conducted in ongoing phases.",
      visitorInfo: "Look for the core Cevahir and Sandal Bedestens.",
      recentUpdates: "Active gold, textile, leather, and carpet guilds.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-gb-1",
        title: "First Bedesten Founded",
        description: "Mehmed II commissioned the inner vaulted cloth and jewel hall.",
        startYear: 1455,
        endYear: 1461,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_grand_bazaar"
      }
    ],
    claims: [
      {
        id: "cl-gb-1",
        text: "The bazaar encloses roughly 61 covered streets and over 3,000 shops.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_grand_bazaar"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-spice-bazaar",
    slug: "spice-bazaar",
    accessionCode: "HAR-IST-009",
    officialName: "Spice Bazaar",
    altNames: ["M\u0131s\u0131r \xC7ar\u015F\u0131s\u0131", "Egyptian Bazaar"],
    historicalNames: ["Valide \xC7ar\u015F\u0131s\u0131"],
    description: "Completed in 1664 as part of the Yeni Mosque endowment, the L-shaped Spice Bazaar sits beside the Emin\xF6n\xFC waterfront where goods arriving via Cairo and maritime routes entered the city.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "R\xFCstem Pa\u015Fa, Erzak Ambar\u0131 Sk. No:92, Fatih, Istanbul",
    latitude: 41.0165,
    longitude: 28.9705,
    elevationM: 5,
    category: "bazaar",
    periodSlug: "ottoman",
    periodLabel: "Ottoman",
    constructionDateText: "1660\u20131664 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active covered spice and specialty market",
    historicalSignificance: "Key maritime trade terminus of the Ottoman capital.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q623192",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Spice_Bazaar,_Istanbul",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Spice Bazaar",
      "M\u0131s\u0131r \xC7ar\u015F\u0131s\u0131",
      "\u0633\u0648\u0642 \u0627\u0644\u062A\u0648\u0627\u0628\u0644 (\u0627\u0644\u0633\u0648\u0642 \u0627\u0644\u0645\u0635\u0631\u064A)",
      "Completed in 1664 beside Emin\xF6n\xFC waterfront as part of the Yeni Mosque complex.",
      "1664\u2019te Yeni Cami k\xFClliyesinin vak\u0131f geliri i\xE7in Emin\xF6n\xFC k\u0131y\u0131s\u0131nda tamamland\u0131.",
      "\u0627\u0643\u062A\u0645\u0644 \u0639\u0627\u0645 1664 \u0628\u062C\u0627\u0646\u0628 \u0645\u064A\u0646\u0627\u0621 \u0623\u0645\u064A\u0646\u0648\u0646\u0648 \u0643\u062C\u0632\u0621 \u0645\u0646 \u0648\u0642\u0641 \u0627\u0644\u062C\u0627\u0645\u0639 \u0627\u0644\u062C\u062F\u064A\u062F.",
      "Key maritime trade terminus of the Ottoman capital.",
      "Osmanl\u0131 ba\u015Fkentinin ba\u015Fl\u0131ca deniz ticareti noktalar\u0131ndand\u0131r.",
      "\u0625\u062D\u062F\u0649 \u0623\u0628\u0631\u0632 \u0646\u0642\u0627\u0637 \u0627\u0644\u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u0628\u062D\u0631\u064A\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629.",
      "Ottoman",
      "Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "M\u0131s\u0131r \xC7ar\u015F\u0131s\u0131",
      accessibility: "Step-free street-level entrances on Emin\xF6n\xFC square.",
      openingHours: "Open daily.",
      restorationStatus: "Full structural and fresco restoration finished in 2018.",
      visitorInfo: "Adjacent to Yeni Mosque and Emin\xF6n\xFC ferry docks.",
      recentUpdates: "Active spice, tea, dried fruit, and confection vendors.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-sb-1",
        title: "Completion of the L-Shaped Hall",
        description: "Built by court architect Kaz\u0131m A\u011Fa and Mustafa A\u011Fa.",
        startYear: 1660,
        endYear: 1664,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_spice_bazaar"
      }
    ],
    claims: [
      {
        id: "cl-sb-1",
        text: "Named \u201CM\u0131s\u0131r \xC7ar\u015F\u0131s\u0131\u201D (Egyptian Bazaar) because it was endowed with taxes levied in Ottoman Egypt.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_spice_bazaar"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-dolmabahce",
    slug: "dolmabahce-palace",
    accessionCode: "HAR-IST-010",
    officialName: "Dolmabah\xE7e Palace",
    altNames: ["Dolmabah\xE7e Saray\u0131"],
    historicalNames: ["New Imperial Palace"],
    description: "Constructed between 1843 and 1856 along the European Bosphorus shoreline for Sultan Abd\xFClmecid I, Dolmabah\xE7e Palace fused Ottoman spatial organization with Neo-Baroque and Neoclassical European forms. It became the primary imperial residence until 1922 and was where Mustafa Kemal Atat\xFCrk passed away in 1938.",
    city: "Istanbul",
    region: "Be\u015Fikta\u015F",
    country: "T\xFCrkiye",
    address: "Vi\u015Fnezade, Dolmabah\xE7e Cd., Be\u015Fikta\u015F, Istanbul",
    latitude: 41.0391,
    longitude: 29.0005,
    elevationM: 4,
    category: "palace",
    periodSlug: "late-ottoman",
    periodLabel: "Late Ottoman",
    constructionDateText: "1843\u20131856 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "National Palace Museum",
    historicalSignificance: "Architectural symbol of 19th-century Ottoman modernization.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q215847",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Dolmabah%C3%A7e_Palace",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Dolmabah\xE7e Palace",
      "Dolmabah\xE7e Saray\u0131",
      "\u0642\u0635\u0631 \u062F\u0648\u0644\u0645\u0629 \u0628\u0647\u062C\u0629",
      "Built 1843\u20131856 along the Bosphorus shoreline, blending Ottoman plan symmetry with European Neoclassical facades.",
      "1843\u20131856 aras\u0131nda Bo\u011Faz k\u0131y\u0131s\u0131nda in\u015Fa edilen saray, Osmanl\u0131 plan\u0131n\u0131 Avrupa Neoklasik cepheleriyle birle\u015Ftirir.",
      "\u0634\u064F\u064A\u0650\u0651\u062F \u0628\u064A\u0646 1843 \u06481856 \u0639\u0644\u0649 \u0636\u0641\u0627\u0641 \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631 \u062C\u0627\u0645\u0639\u0627\u064B \u0628\u064A\u0646 \u0627\u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A \u0648\u0627\u0644\u0648\u0627\u062C\u0647\u0627\u062A \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u0627\u0644\u062D\u062F\u064A\u062B\u0629.",
      "Symbol of 19th-century Ottoman modernization.",
      "19. y\xFCzy\u0131l Osmanl\u0131 modernle\u015Fmesinin mimari simgesidir.",
      "\u0631\u0645\u0632 \u0627\u0644\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
      "Late Ottoman",
      "Ge\xE7 Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Dolmabah\xE7e Saray\u0131",
      accessibility: "Ground gardens accessible; interior stairways present.",
      openingHours: "Closed Mondays historically.",
      restorationStatus: "Clock tower, shoreline gates, and ceremonial hall actively maintained.",
      visitorInfo: "Includes the Selaml\u0131k, Harem, and Painting Museum wings.",
      recentUpdates: "Managed by National Palaces Directorate.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-dol-1",
        title: "Palace Completed",
        description: "Architects Garabet and Nigo\u011Fos Balyan delivered the waterfront residence.",
        startYear: 1843,
        endYear: 1856,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Late Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_dolmabahce"
      }
    ],
    claims: [
      {
        id: "cl-dol-1",
        text: "Contains 285 rooms, 46 halls, and a 600-meter Bosphorus quay facade.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_dolmabahce"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-maidens-tower",
    slug: "maidens-tower",
    accessionCode: "HAR-IST-011",
    officialName: "Maiden's Tower",
    altNames: ["K\u0131z Kulesi", "Leander's Tower"],
    historicalNames: ["Damalis", "Arcula"],
    description: "Anchored on a rocky islet off \xDCsk\xFCdar at the southern mouth of the Bosphorus, the site has held defensive chains, toll stations, and lighthouses since antiquity. The present stone-and-timber tower largely reflects 18th- and 19th-century Ottoman reconstructions.",
    city: "Istanbul",
    region: "\xDCsk\xFCdar",
    country: "T\xFCrkiye",
    address: "Salacak Mevkii, \xDCsk\xFCdar, Istanbul",
    latitude: 41.0211,
    longitude: 29.0041,
    elevationM: 2,
    category: "monument",
    periodSlug: "classical",
    periodLabel: "Classical \xB7 Byzantine \xB7 Ottoman",
    constructionDateText: "5th c. BCE origins; current tower 1725/1832 CE",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Restored monument-museum reachable by shuttle boat",
    historicalSignificance: "Iconic maritime beacon guarding the Bosphorus entrance.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q327411",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Maiden%27s_Tower",
    thumbnailUrl: IMG_MAIDEN,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-15T10:00:00Z",
    translations: makeTranslations(
      "Maiden's Tower",
      "K\u0131z Kulesi",
      "\u0628\u0631\u062C \u0627\u0644\u0641\u062A\u0627\u0629",
      "Maritime tower standing on an islet off \xDCsk\xFCdar, serving as toll post, fortress, and lighthouse across millennia.",
      "\xDCsk\xFCdar a\xE7\u0131klar\u0131ndaki kayal\u0131k adac\u0131kta yer alan kule, y\xFCzy\u0131llar boyunca g\xFCmr\xFCk, kale ve fener g\xF6revi g\xF6rd\xFC.",
      "\u0628\u0631\u062C \u0628\u062D\u0631\u064A \u064A\u0642\u0639 \u0639\u0644\u0649 \u062C\u0632\u064A\u0631\u0629 \u0635\u063A\u064A\u0631\u0629 \u0642\u0628\u0627\u0644\u0629 \u0623\u0633\u0643\u0648\u062F\u0627\u0631\u060C \u0627\u0633\u062A\u064F\u062E\u062F\u0645 \u0639\u0628\u0631 \u0627\u0644\u0639\u0635\u0648\u0631 \u062D\u0635\u0646\u0627\u064B \u0648\u0645\u0646\u0627\u0631\u0629 \u0648\u0646\u0642\u0637\u0629 \u062C\u0645\u0631\u0643\u064A\u0629.",
      "Iconic maritime beacon at the Bosphorus entrance.",
      "Bo\u011Faz giri\u015Findeki simge deniz feneridir.",
      "\u0645\u0646\u0627\u0631\u0629 \u0628\u062D\u0631\u064A\u0629 \u0628\u0627\u0631\u0632\u0629 \u062A\u062D\u0631\u0633 \u0645\u062F\u062E\u0644 \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631.",
      "Classical \xB7 Ottoman",
      "Antik \xB7 Osmanl\u0131",
      "\u0643\u0644\u0627\u0633\u064A\u0643\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "K\u0131z Kulesi An\u0131t M\xFCzesi",
      accessibility: "Reached via boat shuttle from Karak\xF6y/Salacak; narrow historic interior stairs.",
      openingHours: "Daily ferry shuttles weather permitting.",
      restorationStatus: "Full seismic and cupola reconstruction completed in 2023.",
      visitorInfo: "Panoramic terrace views across the historic peninsula and Bosphorus.",
      recentUpdates: "Upper lantern dome restored in traditional lead and timber construction.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-mt-1",
        title: "Rebuilt by Damat \u0130brahim Pasha",
        description: "Stone masonry replaced the timber fire-damaged tower in 1725.",
        startYear: 1725,
        endYear: 1725,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_maidens"
      },
      {
        id: "ev-mt-2",
        title: "2023 Cupola & Seismic Restoration",
        description: "Reopened as a dedicated museum after steel-free masonry stabilization.",
        startYear: 2021,
        endYear: 2023,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_maidens"
      }
    ],
    claims: [
      {
        id: "cl-mt-1",
        text: "Athenian general Alcibiades reportedly built a customs post on the islet in 408 BCE.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_maidens"
      }
    ],
    media: [
      {
        id: "med-mt-1",
        type: "MODERN_PHOTOGRAPH",
        title: "Maiden's Tower at dusk",
        description: "Evening view toward the historic peninsula silhouette.",
        url: IMG_MAIDEN,
        creator: "HeritageAR Editorial Plate",
        sourceName: "HeritageAR Local Archive",
        sourceUrl: null,
        license: "Project editorial asset",
        historicalDateText: "Present day",
        attributionText: "HeritageAR local architectural plate.",
        verificationStatus: "VERIFIED"
      }
    ],
    comparisons: []
  },
  {
    id: "loc-little-hs",
    slug: "little-hagia-sophia",
    accessionCode: "HAR-IST-012",
    officialName: "Little Hagia Sophia",
    altNames: ["K\xFC\xE7\xFCk Ayasofya", "Church of Saints Sergius and Bacchus"],
    historicalNames: ["Saints Sergius and Bacchus"],
    description: "Built between 527 and 536 CE\u2014immediately prior to Hagia Sophia\u2014this octagonal domed church under a square envelope served as a structural laboratory for Justinianic Byzantine vaulting before becoming a mosque under Bayezid II.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "K\xFC\xE7\xFCk Ayasofya, Fatih, Istanbul",
    latitude: 41.0028,
    longitude: 28.972,
    elevationM: 18,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Early Byzantine",
    constructionDateText: "527\u2013536 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque in quiet garden setting",
    historicalSignificance: "Architectural precursor to the main dome system of Hagia Sophia.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501886",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Little_Hagia_Sophia",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Little Hagia Sophia",
      "K\xFC\xE7\xFCk Ayasofya Camii",
      "\u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0627\u0644\u0635\u063A\u0631\u0649",
      "Octagonal domed Byzantine church built 527\u2013536 CE, regarded as a structural precursor to Hagia Sophia.",
      "527\u2013536 y\u0131llar\u0131nda in\u015Fa edilen sekizgen kubbeli yap\u0131, b\xFCy\xFCk Ayasofya\u2019n\u0131n \xF6nc\xFCl\xFC kabul edilir.",
      "\u0643\u0646\u064A\u0633\u0629 \u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0645\u062B\u0645\u0646\u0629 \u0627\u0644\u0642\u0628\u0629 \u0634\u064F\u064A\u0650\u0651\u062F\u062A \u0628\u064A\u0646 527 \u0648536 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0648\u062A\u064F\u0639\u062F \u062A\u0645\u0647\u064A\u062F\u0627\u064B \u0645\u0639\u0645\u0627\u0631\u064A\u0627\u064B \u0644\u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627.",
      "Precursor to Justinianic domed basilicas.",
      "Justinianus d\xF6nemi kubbe mimarisinin \xF6nc\xFC \xF6rne\u011Fidir.",
      "\u0646\u0645\u0648\u0630\u062C \u0645\u0628\u0643\u0631 \u0648\u0645\u0624\u062B\u0631 \u0644\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0627\u0644\u0645\u0642\u0628\u0628\u0629.",
      "Early Byzantine",
      "Erken Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "K\xFC\xE7\xFCk Ayasofya Camii",
      accessibility: "Courtyard and main floor accessible.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Well-preserved following structural repair of the Marmara shore wall.",
      visitorInfo: "Check the surviving Greek inscription band around the interior entablature.",
      recentUpdates: "Tea garden courtyard remains calm and open.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-lhs-1",
        title: "Dedicated to Saints Sergius and Bacchus",
        description: "Commissioned at the start of Justinian\u2019s reign along the southern Marmara shore.",
        startYear: 527,
        endYear: 536,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_little_hs"
      }
    ],
    claims: [
      {
        id: "cl-lhs-1",
        text: "A carved Greek inscription honors Emperor Justinian and Empress Theodora around the colonnade.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_little_hs"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-pammakaristos",
    slug: "pammakaristos-church",
    accessionCode: "HAR-IST-013",
    officialName: "Pammakaristos Church",
    altNames: ["Fethiye Camii", "Fethiye Museum"],
    historicalNames: ["Theotokos Pammakaristos"],
    description: "One of Constantinople\u2019s most richly ornamented Palaiologan churches, renowned for its early 14th-century funerary chapel (parecclesion) featuring gleaming gold-ground mosaics. It later served as the seat of the Ecumenical Patriarchate after 1456 before becoming Fethiye Mosque.",
    city: "Istanbul",
    region: "\xC7ar\u015Famba",
    country: "T\xFCrkiye",
    address: "Balat, Fethiye Cd., Fatih, Istanbul",
    latitude: 41.0294,
    longitude: 28.9462,
    elevationM: 52,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Middle \xB7 Late Byzantine",
    constructionDateText: "11th\u201312th c. (chapel c. 1310 CE)",
    datePrecision: "APPROX_DECADE",
    currentCondition: "Historic mosque and conserved mosaic parecclesion",
    historicalSignificance: "Contains the largest concentration of Byzantine mosaics in Istanbul after Hagia Sophia and Chora.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q1135147",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Pammakaristos_Church",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Pammakaristos Church",
      "Fethiye Camii (Pammakaristos)",
      "\u0643\u0646\u064A\u0633\u0629 \u0628\u0627\u0645\u0627\u0643\u0627\u0631\u064A\u0633\u062A\u0648\u0633 (\u062C\u0627\u0645\u0639 \u0641\u062A\u062D\u064A\u0629)",
      "Byzantine monastic church known for its 14th-century mosaic parecclesion.",
      "14. y\xFCzy\u0131l mozaikli mezar \u015Fapeliyle tan\u0131nan Bizans manast\u0131r kilisesidir.",
      "\u0643\u0646\u064A\u0633\u0629 \u062F\u064A\u0631\u064A\u0629 \u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0634\u0647\u064A\u0631\u0629 \u0628\u0645\u0635\u0644\u0627\u0647\u0627 \u0627\u0644\u062C\u0646\u0627\u0626\u0632\u064A \u0627\u0644\u0645\u0632\u062E\u0631\u0641 \u0628\u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621.",
      "Major collection of Palaiologan mosaics.",
      "\u0130stanbul\u2019daki en \xF6nemli Palaiologos mozaik koleksiyonlar\u0131ndan biridir.",
      "\u0645\u0646 \u0623\u0647\u0645 \u0645\u062C\u0645\u0648\u0639\u0627\u062A \u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0627\u0644\u0628\u0627\u0644\u064A\u0648\u0644\u0648\u063A\u064A\u0629 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Late Byzantine",
      "Ge\xE7 Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Fethiye Camii",
      accessibility: "Main garden entry with gentle slope.",
      openingHours: "Verify chapel visiting schedule.",
      restorationStatus: "Parecclesion mosaics stabilized and preserved.",
      visitorInfo: "Quiet neighborhood setting above Balat.",
      recentUpdates: "Ongoing periodic dust monitoring of interior tesserae.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-pam-1",
        title: "Parecclesion Built",
        description: "Added by Maria Glabaina in memory of her husband Michael Tarchaneiotes Glabas.",
        startYear: 1310,
        endYear: 1315,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Byzantine",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_pammakaristos"
      }
    ],
    claims: [
      {
        id: "cl-pam-1",
        text: "Served as the seat of the Greek Orthodox Patriarchate from 1456 until 1587.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "HIGH",
        sourceId: "wiki_pammakaristos"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-walls",
    slug: "walls-of-constantinople",
    accessionCode: "HAR-IST-014",
    officialName: "Walls of Constantinople",
    altNames: ["Theodosian Walls", "\u0130stanbul Surlar\u0131"],
    historicalNames: ["Murus Theodosianus"],
    description: "Erected under Emperor Theodosius II in the early 5th century, the triple defensive line of inner wall, outer wall, and broad moat protected Constantinople for over a millennium against countless sieges until Ottoman artillery breached sections in 1453.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Yedikule to Ayvansaray land wall belt, Fatih, Istanbul",
    latitude: 41.0238,
    longitude: 28.9265,
    elevationM: 58,
    category: "city-wall",
    periodSlug: "byzantine",
    periodLabel: "Early Byzantine",
    constructionDateText: "408\u2013413 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Partially preserved and actively restored UNESCO wall belt",
    historicalSignificance: "One of the most formidable fortification systems of the ancient and medieval world.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q215794",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Walls_of_Constantinople",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Walls of Constantinople",
      "\u0130stanbul Kara Surlar\u0131",
      "\u0623\u0633\u0648\u0627\u0631 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 (\u0627\u0644\u0623\u0633\u0648\u0627\u0631 \u0627\u0644\u062B\u064A\u0648\u062F\u0648\u0633\u064A\u0629)",
      "Triple defensive line built under Theodosius II (408\u2013413 CE) protecting the landward side of Constantinople for a millennium.",
      "II. Theodosius d\xF6neminde 408\u2013413 aras\u0131nda in\u015Fa edilen \xFC\xE7l\xFC savunma hatt\u0131, kenti bin y\u0131l\u0131 a\u015Fk\u0131n s\xFCre korudu.",
      "\u062E\u0637 \u062F\u0641\u0627\u0639\u064A \u062B\u0644\u0627\u062B\u064A \u0634\u064F\u064A\u0650\u0651\u062F \u0641\u064A \u0639\u0647\u062F \u062B\u064A\u0648\u062F\u0648\u0633\u064A\u0648\u0633 \u0627\u0644\u062B\u0627\u0646\u064A \u0644\u062D\u0645\u0627\u064A\u0629 \u0627\u0644\u062C\u0627\u0646\u0628 \u0627\u0644\u0628\u0631\u064A \u0644\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0644\u0623\u0643\u062B\u0631 \u0645\u0646 \u0623\u0644\u0641 \u0639\u0627\u0645.",
      "Formidable late antique fortification system.",
      "Antik \xE7a\u011F\u0131n en g\xFC\xE7l\xFC sur sistemlerinden biridir.",
      "\u0645\u0646 \u0623\u0642\u0648\u0649 \u0623\u0646\u0638\u0645\u0629 \u0627\u0644\u062A\u062D\u0635\u064A\u0646 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0627\u0644\u0642\u062F\u064A\u0645 \u0648\u0627\u0644\u0648\u0633\u064A\u0637.",
      "Early Byzantine",
      "Erken Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "\u0130stanbul Kara Surlar\u0131",
      accessibility: "Public parks run along long stretches of the moat.",
      openingHours: "Exterior walks open continuously.",
      restorationStatus: "Ongoing \u0130BB Heritage stabilization of towers and gates.",
      visitorInfo: "Notable sections at Yedikule, Topkap\u0131/St. Romanus, and Edirnekap\u0131.",
      recentUpdates: "Visitor walking routes upgraded near Belgrade Gate.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-wal-1",
        title: "Theodosian Land Walls Raised",
        description: "Praetorian prefect Anthemius oversaw construction of the 6.5 km inner land wall.",
        startYear: 408,
        endYear: 413,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_walls"
      },
      {
        id: "ev-wal-2",
        title: "Siege of 1453",
        description: "Large Ottoman bronze bombards breached the vulnerable Lycus valley section.",
        startYear: 1453,
        endYear: 1453,
        datePrecision: "EXACT_DAY",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_istanbul"
      }
    ],
    claims: [
      {
        id: "cl-wal-1",
        text: "Originally included 96 towers along the 6.5-kilometer land perimeter.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_walls"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-column-constantine",
    slug: "column-of-constantine",
    accessionCode: "HAR-IST-015",
    officialName: "Column of Constantine",
    altNames: ["\xC7emberlita\u015F"],
    historicalNames: ["Porphyry Column"],
    description: "Erected in 330 CE to commemorate the dedication of Constantinople as the new Roman capital, this porphyry column originally stood around 50 meters tall crowned by a statue of Emperor Constantine. Iron bands added after fires and storms give it its Turkish name \u201Chooped stone.\u201D",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Binbirdirek, Yeni\xE7eriler Cd., Fatih, Istanbul",
    latitude: 41.0086,
    longitude: 28.9712,
    elevationM: 42,
    category: "monument",
    periodSlug: "roman",
    periodLabel: "Late Roman",
    constructionDateText: "330 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing monumental shaft stabilized by iron hoops",
    historicalSignificance: "Oldest surviving monumental marker of Constantine\u2019s Forum.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501888",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Column_of_Constantine",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Column of Constantine",
      "\xC7emberlita\u015F S\xFCtunu",
      "\u0639\u0645\u0648\u062F \u0642\u0633\u0637\u0646\u0637\u064A\u0646",
      "Roman porphyry column dedicated in 330 CE to mark the founding of Constantinople.",
      "Konstantinopolis\u2019in kurulu\u015Funu anmak i\xE7in 330 y\u0131l\u0131nda dikilen porfir s\xFCtun.",
      "\u0639\u0645\u0648\u062F \u0631\u0648\u0645\u0627\u0646\u064A \u0645\u0646 \u062D\u062C\u0631 \u0627\u0644\u0633\u0645\u0627\u0642 \u0623\u064F\u0642\u064A\u0645 \u0639\u0627\u0645 330 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0627\u062D\u062A\u0641\u0627\u0644\u0627\u064B \u0628\u062A\u062F\u0634\u064A\u0646 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629.",
      "Oldest monumental marker of Constantine\u2019s Forum.",
      "Konstantinus Forumu\u2019ndan kalan en eski an\u0131tt\u0131r.",
      "\u0623\u0642\u062F\u0645 \u0645\u0639\u0644\u0645 \u0623\u062B\u0631\u064A \u0628\u0627\u0642\u064D \u0645\u0646 \u0645\u064A\u062F\u0627\u0646 \u0642\u0633\u0637\u0646\u0637\u064A\u0646.",
      "Late Roman",
      "Ge\xE7 Roma",
      "\u0631\u0648\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "\xC7emberlita\u015F",
      accessibility: "Directly visible from the pedestrian plaza on Divanyolu.",
      openingHours: "Open exterior monument.",
      restorationStatus: "Iron rings and stone drums reinforced in 2003\u20132010.",
      visitorInfo: "Steps from \xC7emberlita\u015F tram stop.",
      recentUpdates: "Night illumination maintained.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-col-1",
        title: "Dedicated with New Capital",
        description: "Unveiled on May 11, 330 CE as the focal point of the Forum of Constantine.",
        startYear: 330,
        endYear: 330,
        datePrecision: "EXACT_DAY",
        periodLabel: "Roman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_column"
      }
    ],
    claims: [
      {
        id: "cl-col-1",
        text: "Present surviving height is roughly 35 meters after the loss of the upper drum and statue.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_column"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-valens",
    slug: "aqueduct-of-valens",
    accessionCode: "HAR-IST-016",
    officialName: "Aqueduct of Valens",
    altNames: ["Bozdo\u011Fan Kemeri"],
    historicalNames: ["Aquaeductus Valentis"],
    description: "Completed in 368 CE under Emperor Valens, this two-tiered Roman stone aqueduct carried water across the valley between Istanbul\u2019s third and fourth hills for more than 1,500 years, repeatedly repaired by Byzantine emperors and Ottoman sultans.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Atat\xFCrk Bulvar\u0131, Sara\xE7hane, Fatih, Istanbul",
    latitude: 41.0158,
    longitude: 28.9558,
    elevationM: 48,
    category: "aqueduct",
    periodSlug: "roman",
    periodLabel: "Late Roman \xB7 Byzantine \xB7 Ottoman",
    constructionDateText: "368 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing 921-meter arcade spanning Atat\xFCrk Boulevard",
    historicalSignificance: "Crucial link in the world\u2019s longest ancient urban water supply network.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501887",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Aqueduct_of_Valens",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Aqueduct of Valens",
      "Bozdo\u011Fan Kemeri",
      "\u0642\u0646\u0627\u0629 \u0641\u0627\u0644\u0646\u0633 \u0627\u0644\u0645\u0627\u0626\u064A\u0629",
      "Two-tiered Roman aqueduct completed in 368 CE carrying water into Constantinople across the central valley.",
      "368 y\u0131l\u0131nda tamamlanan iki katl\u0131 Roma su kemeri, y\xFCzy\u0131llarca kentin su ihtiyac\u0131n\u0131 kar\u015F\u0131lad\u0131.",
      "\u0642\u0646\u0627\u0629 \u0645\u0627\u0626\u064A\u0629 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0645\u0646 \u0637\u0627\u0628\u0642\u064A\u0646 \u0627\u0643\u062A\u0645\u0644\u062A \u0639\u0627\u0645 368 \u0645\u064A\u0644\u0627\u062F\u064A\u0629 \u0644\u0646\u0642\u0644 \u0627\u0644\u0645\u064A\u0627\u0647 \u0625\u0644\u0649 \u0642\u0644\u0628 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629.",
      "Crucial link in ancient urban water engineering.",
      "Antik d\xF6nemin en uzun su iletim a\u011Flar\u0131ndan birinin par\xE7as\u0131d\u0131r.",
      "\u062D\u0644\u0642\u0629 \u062D\u064A\u0648\u064A\u0629 \u0641\u064A \u0623\u0637\u0648\u0644 \u0634\u0628\u0643\u0629 \u0625\u0645\u062F\u0627\u062F \u0645\u0627\u0626\u064A \u062D\u0636\u0631\u064A\u0629 \u0642\u062F\u064A\u0645\u0629.",
      "Late Roman",
      "Ge\xE7 Roma",
      "\u0631\u0648\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Bozdo\u011Fan Kemeri",
      accessibility: "Viewed along public sidewalks and Sara\xE7hane park.",
      openingHours: "Open exterior monument.",
      restorationStatus: "Conserved arches flank modern boulevard.",
      visitorInfo: "Visible directly alongside \u015Eehzade Mosque.",
      recentUpdates: "Structural monitoring maintained against traffic vibration.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-val-1",
        title: "Aqueduct Dedicated under Valens",
        description: "Linked long-distance Thracian aqueduct channels into the city center.",
        startYear: 368,
        endYear: 368,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Roman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_valens"
      }
    ],
    claims: [
      {
        id: "cl-val-1",
        text: "Approximately 921 meters of the original ~1 km arcade survive today.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_valens"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-silivri",
    slug: "silivri",
    accessionCode: "HAR-SIL-017",
    officialName: "Silivri Coastal Fortress",
    altNames: ["Silivri Kalesi", "Silivri Sahil"],
    historicalNames: ["Selymbria Citadel"],
    description: "Occupying a windswept limestone headland above the Sea of Marmara west of Istanbul, Silivri\u2019s surviving citadel walls recall its role as the fortified western gateway protecting approaches to Constantinople along the Via Egnatia.",
    city: "Silivri",
    region: "Marmara Coast",
    country: "T\xFCrkiye",
    address: "Piri Mehmet Pa\u015Fa, Kale Park\u0131, Silivri, Istanbul",
    latitude: 41.0736,
    longitude: 28.2478,
    elevationM: 28,
    category: "fortress",
    periodSlug: "byzantine",
    periodLabel: "Byzantine \xB7 Ottoman",
    constructionDateText: "5th\u201315th c. CE (multiple repairs)",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Coastal archaeological park with conserved rampart segments",
    historicalSignificance: "Key Thracian defensive outpost on the approach to Constantinople.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "MEDIUM",
    wikidataId: "Q990339",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Silivri",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Silivri Coastal Fortress",
      "Silivri Kalesi",
      "\u0642\u0644\u0639\u0629 \u0633\u064A\u0644\u064A\u0641\u0631\u064A \u0627\u0644\u0633\u0627\u062D\u0644\u064A\u0629",
      "Fortified headland overlooking the Sea of Marmara that guarded western approaches to Constantinople.",
      "Marmara Denizi\u2019ne h\xE2kim burun \xFCzerindeki kale, Konstantinopolis\u2019in bat\u0131 yakla\u015F\u0131m\u0131n\u0131 savundu.",
      "\u062D\u0635\u0646 \u0633\u0627\u062D\u0644\u064A \u0645\u0637\u0644 \u0639\u0644\u0649 \u0628\u062D\u0631 \u0645\u0631\u0645\u0631\u0629 \u0643\u0627\u0646 \u064A\u062D\u0645\u064A \u0627\u0644\u0645\u062F\u0627\u062E\u0644 \u0627\u0644\u063A\u0631\u0628\u064A\u0629 \u0646\u062D\u0648 \u0627\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629.",
      "Western Thracian defensive outpost.",
      "Trakya\u2019dan ba\u015Fkente uzanan hatt\u0131n \xF6nemli savunma noktas\u0131d\u0131r.",
      "\u0646\u0642\u0637\u0629 \u062F\u0641\u0627\u0639\u064A\u0629 \u0631\u0626\u064A\u0633\u064A\u0629 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u062A\u0631\u0627\u0642\u064A\u0627 \u0627\u0644\u063A\u0631\u0628\u064A.",
      "Byzantine \xB7 Ottoman",
      "Bizans \xB7 Osmanl\u0131",
      "\u0628\u064A\u0632\u0646\u0637\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Silivri Kale Park\u0131",
      accessibility: "Public waterfront promenade and cliffside park.",
      openingHours: "Open public area.",
      restorationStatus: "Selected wall bastions preserved within landscaped park.",
      visitorInfo: "Pairs well with the nearby historic harbor and Ottoman bridge.",
      recentUpdates: "Coastal viewing terraces upgraded.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-sil-1",
        title: "Anastasian-Era Fortifications",
        description: "Regional Thracian defenses strengthened along the Marmara shoreline.",
        startYear: 500,
        endYear: 550,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Byzantine",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_silivri"
      }
    ],
    claims: [
      {
        id: "cl-sil-1",
        text: "Silivri remained one of the last Byzantine coastal towns outside Constantinople before 1453.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_silivri"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-selymbria",
    slug: "selymbria",
    accessionCode: "HAR-SIL-018",
    officialName: "Ancient Selymbria",
    altNames: ["Selymbria", "Eudoxiopolis"],
    historicalNames: ["\u03A3\u03B7\u03BB\u03C5\u03BC\u03B2\u03C1\u03AF\u03B1"],
    description: "Founded by Megarian Greek colonists in the 7th century BCE\u2014predating even Byzantion\u2014ancient Selymbria occupied the natural bay of modern Silivri and prospered as a Thracian port along the Marmara littoral.",
    city: "Silivri",
    region: "Marmara Coast",
    country: "T\xFCrkiye",
    address: "Old Harbor Quarter, Silivri, Istanbul",
    latitude: 41.0715,
    longitude: 28.2415,
    elevationM: 12,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Archaic Greek \xB7 Roman \xB7 Byzantine",
    constructionDateText: "c. 7th c. BCE",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Historic harbor quarter and scattered masonry remains",
    historicalSignificance: "One of the oldest continuously inhabited port settlements west of Istanbul.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "MEDIUM",
    wikidataId: "Q990339",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Silivri",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-10T10:00:00Z",
    updatedAt: "2026-12-10T10:00:00Z",
    translations: makeTranslations(
      "Ancient Selymbria",
      "Antik Selymbria",
      "\u0633\u064A\u0644\u0645\u0628\u0631\u064A\u0627 \u0627\u0644\u0642\u062F\u064A\u0645\u0629",
      "Megarian Greek port colony founded around the 7th century BCE on the natural harbor of present-day Silivri.",
      "M\xD6 7. y\xFCzy\u0131lda Megaral\u0131 koloniciler taraf\u0131ndan bug\xFCnk\xFC Silivri koyunda kurulan antik liman kentidir.",
      "\u0645\u0633\u062A\u0639\u0645\u0631\u0629 \u0648\u0645\u064A\u0646\u0627\u0621 \u0625\u063A\u0631\u064A\u0642\u064A \u062A\u0623\u0633\u0633 \u0642\u0631\u0627\u0628\u0629 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u0633\u0627\u0628\u0639 \u0642\u0628\u0644 \u0627\u0644\u0645\u064A\u0644\u0627\u062F \u0641\u064A \u0645\u0648\u0642\u0639 \u0633\u064A\u0644\u064A\u0641\u0631\u064A \u0627\u0644\u062D\u0627\u0644\u064A.",
      "Older than neighboring Byzantion according to classical tradition.",
      "Antik kaynaklara g\xF6re kom\u015Fu Byzantion\u2019dan daha eskidir.",
      "\u064A\u064F\u0639\u062F \u0623\u0642\u062F\u0645 \u0645\u0646 \u0628\u064A\u0632\u0646\u0637\u0629 \u0627\u0644\u0645\u062C\u0627\u0648\u0631\u0629 \u0648\u0641\u0642 \u0627\u0644\u0645\u0635\u0627\u062F\u0631 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629.",
      "Classical Antiquity",
      "Antik \xC7a\u011F",
      "\u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629"
    ),
    presentInfo: {
      presentName: "Silivri Tarihi Liman",
      accessibility: "Flat harborfront streets.",
      openingHours: "Open public quarter.",
      restorationStatus: "Archaeological remnants interspersed with modern harbor.",
      visitorInfo: "Interpretive signs note the Megarian and Byzantine phases.",
      recentUpdates: "Quiet coastal heritage district.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-sel-1",
        title: "Megarian Colony Founded",
        description: "Greek settlers established a fortified trading port along the Thracian shore.",
        startYear: -660,
        endYear: -650,
        datePrecision: "APPROX_DECADE",
        periodLabel: "Classical",
        confidence: "MEDIUM",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_silivri"
      }
    ],
    claims: [
      {
        id: "cl-sel-1",
        text: "Briefly renamed Eudoxiopolis in the 5th century CE in honor of Empress Aelia Eudoxia.",
        verificationStatus: "SINGLE_SOURCE",
        confidence: "MEDIUM",
        sourceId: "wiki_silivri"
      }
    ],
    media: [],
    comparisons: []
  },
  // 12 NEW LOCATIONS ADDED PER USER REQUEST
  {
    id: "loc-rumeli-fortress",
    slug: "rumeli-fortress",
    accessionCode: "HAR-IST-019",
    officialName: "Rumeli Fortress",
    altNames: ["Rumelihisar\u0131", "Bo\u011Fazkesen Fortress"],
    historicalNames: ["Bo\u011Fazkesen Hisar\u0131"],
    description: "Constructed in just four months in 1452 by Sultan Mehmed II at the narrowest point of the Bosphorus (660 meters across), Rumeli Fortress controlled maritime traffic heading south from the Black Sea prior to the siege of Constantinople.",
    city: "Istanbul",
    region: "Sar\u0131yer",
    country: "T\xFCrkiye",
    address: "Rumeli Hisar\u0131, Yahya Kemal Cd., Sar\u0131yer, Istanbul",
    latitude: 41.0848,
    longitude: 29.0566,
    elevationM: 25,
    category: "fortress",
    periodSlug: "ottoman",
    periodLabel: "Early Ottoman",
    constructionDateText: "April\u2013August 1452 CE",
    datePrecision: "EXACT_MONTH",
    currentCondition: "Open-air museum fortress overlooking the Bosphorus",
    historicalSignificance: "Decisive strategic stronghold built in record time ahead of 1453.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q501894",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Rumelihisar%C4%B1",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Rumeli Fortress",
      "Rumeli Hisar\u0131",
      "\u0642\u0644\u0639\u0629 \u0631\u0648\u0645\u0644\u064A \u062D\u0635\u0627\u0631",
      "Built in four months in 1452 by Mehmed II at the narrowest strait of the Bosphorus to command maritime approaches.",
      "II. Mehmed taraf\u0131ndan 1452\u2019de yaln\u0131zca d\xF6rt ayda Bo\u011Faz\u2019\u0131n en dar noktas\u0131nda in\u015Fa edilen stratejik kaledir.",
      "\u0628\u0646\u0627\u0647\u0627 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0645\u062D\u0645\u062F \u0627\u0644\u0641\u0627\u062A\u062D \u0641\u064A \u0623\u0631\u0628\u0639\u0629 \u0623\u0634\u0647\u0631 \u0639\u0627\u0645 1452 \u0639\u0646\u062F \u0623\u0636\u064A\u0642 \u0646\u0642\u0637\u0629 \u0641\u064A \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631.",
      "Decisive Ottoman military architecture on the Bosphorus.",
      "Bo\u011Faz kontrol\xFCn\xFC sa\u011Flayan en kritik Osmanl\u0131 tahkimat\u0131d\u0131r.",
      "\u062A\u062D\u0635\u064A\u0646 \u0639\u062B\u0645\u0627\u0646\u064A \u062D\u0627\u0633\u0645 \u0644\u0644\u0633\u064A\u0637\u0631\u0629 \u0639\u0644\u0649 \u0645\u0636\u064A\u0642 \u0627\u0644\u0628\u0648\u0633\u0641\u0648\u0631.",
      "Early Ottoman",
      "Erken Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "Rumeli Hisar\u0131 M\xFCzesi",
      accessibility: "Steep terraced stone steps inside the fortress.",
      openingHours: "Closed Mondays historically.",
      restorationStatus: "Three great towers and curtain walls under phased conservation.",
      visitorInfo: "Directly faces Anadolu Fortress across the water.",
      recentUpdates: "Includes historic cannonball displays and waterfront terraces.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-rum-1",
        title: "Four-Month Rapid Construction",
        description: "Three pashas supervised competing construction gangs to complete the massive cylindrical towers before winter.",
        startYear: 1452,
        endYear: 1452,
        datePrecision: "EXACT_MONTH",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_rumeli"
      }
    ],
    claims: [
      {
        id: "cl-rum-1",
        text: "Pairs directly with Anadolu Fortress on the Asian shore to block naval relief from the Black Sea.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_rumeli"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-anadolu-fortress",
    slug: "anadolu-fortress",
    accessionCode: "HAR-IST-020",
    officialName: "Anadolu Fortress",
    altNames: ["Anadoluhisar\u0131", "G\xFCzelce Hisar"],
    historicalNames: ["G\xFCzelcehisar"],
    description: "Built in 1393\u20131394 by Sultan Bayezid I on the Asian shore where G\xF6ksu stream meets the Bosphorus, Anadolu Fortress is the oldest surviving Ottoman structure built in Istanbul.",
    city: "Istanbul",
    region: "Beykoz",
    country: "T\xFCrkiye",
    address: "Anadolu Hisar\u0131, Beykoz, Istanbul",
    latitude: 41.0823,
    longitude: 29.0666,
    elevationM: 8,
    category: "fortress",
    periodSlug: "ottoman",
    periodLabel: "Early Ottoman",
    constructionDateText: "1393\u20131394 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Restored museum castle reopened in 2023",
    historicalSignificance: "Oldest surviving Ottoman monument within Istanbul\u2019s borders.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q483157",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Anadoluhisar%C4%B1",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Anadolu Fortress",
      "Anadolu Hisar\u0131",
      "\u0642\u0644\u0639\u0629 \u0623\u0646\u0627\u0636\u0648\u0644\u0648 \u062D\u0635\u0627\u0631",
      "Built in 1393\u20131394 by Bayezid I on the Asian shore, the oldest surviving Ottoman structure in Istanbul.",
      "1393\u20131394\u2019te I. Bayezid taraf\u0131ndan in\u015Fa edilen kale, \u0130stanbul\u2019daki en eski Osmanl\u0131 yap\u0131s\u0131d\u0131r.",
      "\u0634\u064F\u064A\u0650\u0651\u062F\u062A \u0639\u0627\u0645 1393\u20131394 \u0639\u0644\u0649 \u0627\u0644\u0636\u0641\u0629 \u0627\u0644\u0622\u0633\u064A\u0648\u064A\u0629 \u0648\u062A\u064F\u0639\u062F \u0623\u0642\u062F\u0645 \u0628\u0646\u0627\u0621 \u0639\u062B\u0645\u0627\u0646\u064A \u0628\u0627\u0642\u064D \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Oldest surviving Ottoman monument in Istanbul.",
      "\u0130stanbul s\u0131n\u0131rlar\u0131 i\xE7indeki en eski Osmanl\u0131 an\u0131t\u0131d\u0131r.",
      "\u0623\u0642\u062F\u0645 \u0645\u0639\u0644\u0645 \u0639\u062B\u0645\u0627\u0646\u064A \u0628\u0627\u0642\u064D \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Early Ottoman",
      "Erken Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u0628\u0643\u0631"
    ),
    presentInfo: {
      presentName: "Anadolu Hisar\u0131 M\xFCzesi",
      accessibility: "Ground courtyard accessible; tower stairs narrow.",
      openingHours: "Open daily as an \u0130BB Heritage museum.",
      restorationStatus: "Full restoration and museum conversion completed in 2023.",
      visitorInfo: "Set along the picturesque G\xF6ksu creek waterfront.",
      recentUpdates: "Now open for interior courtyard exhibitions.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-ana-1",
        title: "Watchtower Erected by Bayezid I",
        description: "Originally built as a 25-meter square watchtower with outer curtain wall.",
        startYear: 1393,
        endYear: 1394,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_anadolu"
      }
    ],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-hippodrome",
    slug: "hippodrome-of-constantinople",
    accessionCode: "HAR-IST-021",
    officialName: "Hippodrome of Constantinople",
    altNames: ["Sultanahmet Meydan\u0131", "At Meydan\u0131"],
    historicalNames: ["Hippodromos"],
    description: "Begun by Emperor Septimius Severus in 203 CE and monumentally enlarged by Constantine the Great, the Hippodrome was the civic, sporting, and political heart of Byzantine Constantinople for nearly 1,000 years, now preserved as Sultanahmet Square.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Binbirdirek, Sultan Ahmet Park\u0131, Fatih, Istanbul",
    latitude: 41.0063,
    longitude: 28.9756,
    elevationM: 28,
    category: "monument",
    periodSlug: "roman",
    periodLabel: "Roman \xB7 Byzantine",
    constructionDateText: "203\u2013330 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Public historic square preserving central spina monuments",
    historicalSignificance: "Civic arena that shaped Byzantine political history for centuries.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q215760",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Hippodrome_of_Constantinople",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Hippodrome of Constantinople",
      "At Meydan\u0131 (Hipodrom)",
      "\u0645\u064A\u062F\u0627\u0646 \u0633\u0628\u0627\u0642 \u0627\u0644\u062E\u064A\u0644 (\u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F)",
      "Civic and chariot-racing arena of Byzantine Constantinople, surviving today as Sultanahmet Square.",
      "Bizans Konstantinopolisi\u2019nin araba yar\u0131\u015Flar\u0131 ve kamusal ya\u015Fam merkezi; bug\xFCn Sultanahmet Meydan\u0131 olarak ya\u015Far.",
      "\u062D\u0644\u0628\u0629 \u0633\u0628\u0627\u0642 \u0627\u0644\u0639\u0631\u0628\u0627\u062A \u0648\u0627\u0644\u0645\u0631\u0643\u0632 \u0627\u0644\u0645\u062F\u0646\u064A \u0644\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629\u060C \u064A\u064F\u0639\u0631\u0641 \u0627\u0644\u064A\u0648\u0645 \u0628\u0645\u064A\u062F\u0627\u0646 \u0627\u0644\u0633\u0644\u0637\u0627\u0646 \u0623\u062D\u0645\u062F.",
      "Civic heart of Constantinople for nearly a millennium.",
      "Yakla\u015F\u0131k bin y\u0131l boyunca kentin toplumsal kalbiydi.",
      "\u0627\u0644\u0642\u0644\u0628 \u0627\u0644\u0645\u062F\u0646\u064A \u0648\u0627\u0644\u0633\u064A\u0627\u0633\u064A \u0644\u0644\u0642\u0633\u0637\u0646\u0637\u064A\u0646\u064A\u0629 \u0642\u0631\u0627\u0628\u0629 \u0623\u0644\u0641 \u0639\u0627\u0645.",
      "Roman \xB7 Byzantine",
      "Roma \xB7 Bizans",
      "\u0631\u0648\u0645\u0627\u0646\u064A \xB7 \u0628\u064A\u0632\u0646\u0637\u064A"
    ),
    presentInfo: {
      presentName: "Sultanahmet Meydan\u0131",
      accessibility: "Flat pedestrian plaza open year-round.",
      openingHours: "Always open.",
      restorationStatus: "Spina obelisks and Serpent Column actively protected.",
      visitorInfo: "Walk between Hagia Sophia, Blue Mosque, and the German Fountain.",
      recentUpdates: "Pedestrian-only civic space.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-hip-1",
        title: "Nika Riots of 532",
        description: "Factions erupted inside the Hippodrome, destroying much of the city center before Justinian rebuilt Hagia Sophia.",
        startYear: 532,
        endYear: 532,
        datePrecision: "EXACT_DAY",
        periodLabel: "Byzantine",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_hippodrome"
      }
    ],
    claims: [
      {
        id: "cl-hip-1",
        text: "The surviving track footprint measures roughly 450 meters long by 130 meters wide.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_hippodrome"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-obelisk-theodosius",
    slug: "obelisk-of-theodosius",
    accessionCode: "HAR-IST-022",
    officialName: "Obelisk of Theodosius",
    altNames: ["Dikilita\u015F", "Egyptian Obelisk"],
    historicalNames: ["Obelisk of Thutmose III"],
    description: "Carved from red Aswan granite around 1490 BCE for Pharaoh Thutmose III at Karnak, this monument was transported to Constantinople and re-erected on the Hippodrome spine by Emperor Theodosius I in 390 CE on a sculpted marble pedestal.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Sultan Ahmet, At Meydan\u0131, Fatih, Istanbul",
    latitude: 41.0059,
    longitude: 28.9754,
    elevationM: 28,
    category: "monument",
    periodSlug: "classical",
    periodLabel: "Ancient Egyptian \xB7 Late Roman",
    constructionDateText: "c. 1490 BCE (re-erected 390 CE)",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Standing red granite monolith on bronze corner blocks",
    historicalSignificance: "Oldest standing carved monument in Istanbul (over 3,500 years old).",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q501889",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Obelisk_of_Theodosius",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Obelisk of Theodosius",
      "Dikilita\u015F (Theodosius S\xFCtunu)",
      "\u0645\u0633\u0644\u0629 \u062B\u064A\u0648\u062F\u0648\u0633\u064A\u0648\u0633",
      "Red Aswan granite obelisk originally carved for Pharaoh Thutmose III (c. 1490 BCE) and raised in Istanbul in 390 CE.",
      "M\xD6 1490 civar\u0131nda III. Thutmose i\xE7in yontulan ve MS 390\u2019da Hipodrom\u2019a dikilen Asvan graniti obelisk.",
      "\u0645\u0633\u0644\u0629 \u0645\u0646 \u062C\u0631\u0627\u0646\u064A\u062A \u0623\u0633\u0648\u0627\u0646 \u0627\u0644\u0623\u062D\u0645\u0631 \u0646\u064F\u062D\u062A\u062A \u0642\u0631\u0627\u0628\u0629 \u0639\u0627\u0645 1490 \u0642.\u0645 \u0644\u0644\u0641\u0631\u0639\u0648\u0646 \u062A\u062D\u062A\u0645\u0633 \u0627\u0644\u062B\u0627\u0644\u062B \u0648\u0623\u064F\u0639\u064A\u062F \u0646\u0635\u0628\u0647\u0627 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644 \u0639\u0627\u0645 390 \u0645.",
      "Oldest standing monument in Istanbul.",
      "\u0130stanbul\u2019daki ayakta duran en eski an\u0131tt\u0131r.",
      "\u0623\u0642\u062F\u0645 \u0646\u0635\u0628 \u0642\u0627\u0626\u0645 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Ancient Egypt \xB7 Roman",
      "Antik M\u0131s\u0131r \xB7 Roma",
      "\u0645\u0635\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \xB7 \u0631\u0648\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Dikilita\u015F",
      accessibility: "Visible from all sides inside Sultanahmet Square.",
      openingHours: "Always open.",
      restorationStatus: "Intact hieroglyphs and imperial relief base protected by low fencing.",
      visitorInfo: "Base reliefs depict Emperor Theodosius watching chariot races.",
      recentUpdates: "Pedestal drainage and surface checks completed regularly.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [
      {
        id: "ev-obe-1",
        title: "Erected in Constantinople",
        description: "Re-raised on four bronze blocks above a carved marble base in 390 CE.",
        startYear: 390,
        endYear: 390,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Roman",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_obelisk"
      }
    ],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-yedikule",
    slug: "yedikule-fortress",
    accessionCode: "HAR-IST-023",
    officialName: "Yedikule Fortress",
    altNames: ["Yedikule Hisar\u0131", "Fortress of the Seven Towers"],
    historicalNames: ["Golden Gate Citadel"],
    description: "Completed in 1458 by Mehmed II, Yedikule joined three massive new Ottoman artillery towers to the marble triumphal Golden Gate of the Theodosian Walls, creating a walled treasury, armory, and state prison.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Yedikule, Yedikule Meydan\u0131 Sk., Fatih, Istanbul",
    latitude: 40.9933,
    longitude: 28.9209,
    elevationM: 14,
    category: "fortress",
    periodSlug: "ottoman",
    periodLabel: "Byzantine \xB7 Ottoman",
    constructionDateText: "c. 413 CE (Golden Gate); 1458 CE (Fortress)",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Under phased restoration with guided courtyard access",
    historicalSignificance: "Merges the Byzantine triumphal Golden Gate with early Ottoman citadel design.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q915730",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Yedikule_Fortress",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Yedikule Fortress",
      "Yedikule Hisar\u0131",
      "\u062D\u0635\u0646 \u064A\u062F\u064A \u0643\u0648\u0644\u064A (\u0627\u0644\u0623\u0628\u0631\u0627\u062C \u0627\u0644\u0633\u0628\u0639\u0629)",
      "Created in 1458 by uniting the Byzantine Golden Gate with three monumental Ottoman towers.",
      "1458\u2019te Bizans Alt\u0131n Kap\u0131s\u0131\u2019n\u0131n \xFC\xE7 b\xFCy\xFCk Osmanl\u0131 kulesiyle birle\u015Ftirilmesiyle olu\u015Fturuldu.",
      "\u0623\u064F\u0646\u0634\u0626 \u0639\u0627\u0645 1458 \u0628\u062F\u0645\u062C \u0627\u0644\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u0630\u0647\u0628\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0645\u0639 \u062B\u0644\u0627\u062B\u0629 \u0623\u0628\u0631\u0627\u062C \u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0636\u062E\u0645\u0629.",
      "Unique fusion of Byzantine ceremonial gate and Ottoman keep.",
      "Bizans t\xF6ren kap\u0131s\u0131 ile Osmanl\u0131 kalesinin e\u015Fsiz birle\u015Fimidir.",
      "\u0645\u0632\u064A\u062C \u0641\u0631\u064A\u062F \u0628\u064A\u0646 \u0627\u0644\u0628\u0648\u0627\u0628\u0629 \u0627\u0644\u0627\u062D\u062A\u0641\u0627\u0644\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0648\u0627\u0644\u0642\u0644\u0639\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629.",
      "Byzantine \xB7 Ottoman",
      "Bizans \xB7 Osmanl\u0131",
      "\u0628\u064A\u0632\u0646\u0637\u064A \xB7 \u0639\u062B\u0645\u0627\u0646\u064A"
    ),
    presentInfo: {
      presentName: "Yedikule Hisar\u0131",
      accessibility: "Exterior courtyard accessible; tower climbs restricted during restoration.",
      openingHours: "Check Fatih Municipality guided tour hours.",
      restorationStatus: "Ongoing masonry stabilization.",
      visitorInfo: "Marks the southern terminus of the land walls near the Marmara coast.",
      recentUpdates: "Evening cultural tours periodically scheduled.",
      officialUrl: null
    },
    events: [
      {
        id: "ev-yed-1",
        title: "Seven Towers Citadel Completed",
        description: "Formed a pentagonal star-shaped fortress at the corner of the land walls.",
        startYear: 1458,
        endYear: 1458,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Ottoman",
        confidence: "HIGH",
        verificationStatus: "SINGLE_SOURCE",
        sourceId: "wiki_yedikule"
      }
    ],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-beylerbeyi",
    slug: "beylerbeyi-palace",
    accessionCode: "HAR-IST-024",
    officialName: "Beylerbeyi Palace",
    altNames: ["Beylerbeyi Saray\u0131"],
    historicalNames: ["\u0130stavroz Gardens"],
    description: "Built between 1861 and 1865 under Sultan Abd\xFClaziz on the Asian bank of the Bosphorus, Beylerbeyi Palace served as an imperial summer residence and prestigious guest palace for visiting European monarchs.",
    city: "Istanbul",
    region: "\xDCsk\xFCdar",
    country: "T\xFCrkiye",
    address: "Beylerbeyi, Abdullaha\u011Fa Cd., \xDCsk\xFCdar, Istanbul",
    latitude: 41.0427,
    longitude: 29.04,
    elevationM: 4,
    category: "palace",
    periodSlug: "late-ottoman",
    periodLabel: "Late Ottoman",
    constructionDateText: "1861\u20131865 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "National Palace Museum",
    historicalSignificance: "Intact example of 19th-century Ottoman waterfront palace architecture.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q622668",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Beylerbeyi_Palace",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Beylerbeyi Palace",
      "Beylerbeyi Saray\u0131",
      "\u0642\u0635\u0631 \u0628\u064A\u0644\u0631\u0628\u064A",
      "Imperial summer palace built 1861\u20131865 on the Asian shore of the Bosphorus for Sultan Abd\xFClaziz.",
      "1861\u20131865 y\u0131llar\u0131nda Sultan Abd\xFClaziz i\xE7in Bo\u011Faz\u2019\u0131n Anadolu yakas\u0131nda in\u015Fa edilen yazl\u0131k saray.",
      "\u0642\u0635\u0631 \u0635\u064A\u0641\u064A \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A \u0634\u064F\u064A\u0650\u0651\u062F \u0628\u064A\u0646 1861 \u06481865 \u0639\u0644\u0649 \u0627\u0644\u0636\u0641\u0629 \u0627\u0644\u0622\u0633\u064A\u0648\u064A\u0629 \u0644\u0644\u0628\u0648\u0633\u0641\u0648\u0631 \u0644\u0644\u0633\u0644\u0637\u0627\u0646 \u0639\u0628\u062F \u0627\u0644\u0639\u0632\u064A\u0632.",
      "Preserved 19th-century waterfront summer palace.",
      "19. y\xFCzy\u0131l Bo\u011Faz sahil saray\u0131 mimarisinin korunmu\u015F \xF6rne\u011Fidir.",
      "\u0645\u062B\u0627\u0644 \u0645\u062D\u0641\u0648\u0638 \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0635\u0648\u0631 \u0627\u0644\u0633\u0627\u062D\u0644\u064A\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
      "Late Ottoman",
      "Ge\xE7 Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Beylerbeyi Saray\u0131 M\xFCzesi",
      accessibility: "Waterfront gardens mostly level; indoor upper level via stairs.",
      openingHours: "Closed Mondays historically.",
      restorationStatus: "Well-preserved.",
      visitorInfo: "Set directly beneath the Asian pier of the 15 July Martyrs Bridge.",
      recentUpdates: "Includes two shoreline sea kiosks.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-rustem-pasha",
    slug: "rustem-pasha-mosque",
    accessionCode: "HAR-IST-025",
    officialName: "R\xFCstem Pasha Mosque",
    altNames: ["R\xFCstem Pa\u015Fa Camii"],
    historicalNames: ["Tahtakale Mosque"],
    description: "Designed by Mimar Sinan (c. 1561\u20131563) above a busy street of vaulted shops in Tahtakale, R\xFCstem Pasha Mosque is famed for possessing one of the richest and finest collections of floral \u0130znik ceramic tiles in existence.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "R\xFCstem Pa\u015Fa, Has\u0131rc\u0131lar Cd. No:62, Fatih, Istanbul",
    latitude: 41.0176,
    longitude: 28.9688,
    elevationM: 12,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "c. 1561\u20131563 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque recently restored",
    historicalSignificance: "Showcase of Mimar Sinan urban terrace siting and peak-period \u0130znik tilework.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q911258",
    wikipediaUrl: "https://en.wikipedia.org/wiki/R%C3%BCstem_Pasha_Mosque",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "R\xFCstem Pasha Mosque",
      "R\xFCstem Pa\u015Fa Camii",
      "\u062C\u0627\u0645\u0639 \u0631\u0633\u062A\u0645 \u0628\u0627\u0634\u0627",
      "Built by Mimar Sinan above Tahtakale\u2019s market street, famous for extraordinary \u0130znik floral tiles.",
      "Mimar Sinan\u2019\u0131n Tahtakale\u2019deki d\xFCkk\xE2nlar \xFCzerinde y\xFCkseltti\u011Fi cami, benzersiz \u0130znik \xE7inileriyle \xFCnl\xFCd\xFCr.",
      "\u0628\u0646\u0627\u0647 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0641\u0648\u0642 \u0633\u0648\u0642 \u062A\u062D\u062A \u0627\u0644\u0642\u0644\u0639\u0629\u060C \u0648\u064A\u0634\u062A\u0647\u0631 \u0628\u0623\u0631\u0648\u0639 \u0628\u0644\u0627\u0637\u0627\u062A \u0625\u0632\u0646\u064A\u0642 \u0627\u0644\u0632\u0647\u0631\u064A\u0629.",
      "Peak-period \u0130znik tilework masterpiece.",
      "\u0130znik \xE7ini sanat\u0131n\u0131n en parlak \xF6rneklerinden biridir.",
      "\u062A\u062D\u0641\u0629 \u0628\u0627\u0631\u0632\u0629 \u0644\u0641\u0646 \u0628\u0644\u0627\u0637 \u0625\u0632\u0646\u064A\u0642 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "R\xFCstem Pa\u015Fa Camii",
      accessibility: "Reached via short elevated stone staircases above the market.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Full restoration completed in 2020.",
      visitorInfo: "Short walk west of the Spice Bazaar.",
      recentUpdates: "Freshly cleaned red-coral \u0130znik tulip panels.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-zeyrek",
    slug: "zeyrek-mosque",
    accessionCode: "HAR-IST-026",
    officialName: "Zeyrek Mosque",
    altNames: ["Pantokrator Monastery", "Molla Zeyrek Camii"],
    historicalNames: ["Monastery of Christ Pantokrator"],
    description: "Composed of two churches and a central imperial funerary chapel built between 1118 and 1136 by Empress Eirene and Emperor John II Komnenos, Zeyrek is the second-largest surviving Byzantine religious structure in Istanbul after Hagia Sophia.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Zeyrek, \u0130badethane Arkas\u0131 Sk., Fatih, Istanbul",
    latitude: 41.0196,
    longitude: 28.957,
    elevationM: 50,
    category: "church",
    periodSlug: "byzantine",
    periodLabel: "Middle Byzantine",
    constructionDateText: "1118\u20131136 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Active mosque overlooking the Golden Horn",
    historicalSignificance: "Second-largest surviving Byzantine ecclesiastical building in Istanbul.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501884",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Zeyrek_Mosque",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Zeyrek Mosque",
      "Zeyrek Camii (Pantokrator)",
      "\u062C\u0627\u0645\u0639 \u0632\u064A\u0631\u0643 (\u062F\u064A\u0631 \u0628\u0627\u0646\u062A\u0648\u0643\u0631\u0627\u062A\u0648\u0631)",
      "Triple-church Komnenian complex built 1118\u20131136, second only to Hagia Sophia among surviving Byzantine churches in Istanbul.",
      "1118\u20131136 aras\u0131nda in\u015Fa edilen \xFC\xE7l\xFC Komnenos kompleksi, Ayasofya\u2019dan sonra \u0130stanbul\u2019daki en b\xFCy\xFCk Bizans kilise yap\u0131s\u0131d\u0131r.",
      "\u0645\u062C\u0645\u0639 \u0628\u064A\u0632\u0646\u0637\u064A \u062B\u0644\u0627\u062B\u064A \u0634\u064F\u064A\u0650\u0651\u062F \u0628\u064A\u0646 1118 \u06481136 \u0648\u064A\u0623\u062A\u064A \u062B\u0627\u0646\u064A\u0627\u064B \u0628\u0639\u062F \u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0645\u0646 \u062D\u064A\u062B \u0627\u0644\u062D\u062C\u0645.",
      "Second-largest surviving Byzantine church in Istanbul.",
      "\u0130stanbul\u2019daki ayakta duran ikinci en b\xFCy\xFCk Bizans kilisesidir.",
      "\u062B\u0627\u0646\u064A \u0623\u0643\u0628\u0631 \u0643\u0646\u064A\u0633\u0629 \u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0628\u0627\u0642\u064A\u0629 \u0641\u064A \u0625\u0633\u0637\u0646\u0628\u0648\u0644.",
      "Middle Byzantine",
      "Orta Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0623\u0648\u0633\u0637"
    ),
    presentInfo: {
      presentName: "Molla Zeyrek Camii",
      accessibility: "Hillside cobblestone street approach.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Major brick and roof restoration completed in 2019.",
      visitorInfo: "Terrace provides sweeping views toward the Golden Horn.",
      recentUpdates: "Part of UNESCO Historic Areas of Istanbul.",
      officialUrl: "https://whc.unesco.org/en/list/356/"
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-tekfur-palace",
    slug: "tekfur-palace",
    accessionCode: "HAR-IST-027",
    officialName: "Tekfur Palace",
    altNames: ["Palace of the Porphyrogenitus", "Tekfur Saray\u0131"],
    historicalNames: ["Blachernae Annex"],
    description: "Constructed in the late 13th century as an annex to the Blachernae imperial complex adjacent to the northern Theodosian Walls, Tekfur Palace is one of the very few relatively intact examples of late Byzantine secular palace architecture.",
    city: "Istanbul",
    region: "Historic Peninsula",
    country: "T\xFCrkiye",
    address: "Ayvansaray, \u015Ei\u015Fhane Cd., Fatih, Istanbul",
    latitude: 41.0338,
    longitude: 28.9403,
    elevationM: 58,
    category: "palace",
    periodSlug: "byzantine",
    periodLabel: "Late Byzantine \xB7 Ottoman",
    constructionDateText: "Late 13th c. CE",
    datePrecision: "APPROX_CENTURY",
    currentCondition: "Restored museum displaying historic \u0130znik/Tekfur tile kilns",
    historicalSignificance: "Rare surviving multi-story Byzantine imperial palace facade.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "HIGH",
    wikidataId: "Q501883",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Palace_of_the_Porphyrogenitus",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Tekfur Palace",
      "Tekfur Saray\u0131 M\xFCzesi",
      "\u0642\u0635\u0631 \u062A\u0643\u0641\u0648\u0631",
      "Rare surviving late Byzantine imperial palace built into the northern Theodosian Walls; later housed Ottoman tile kilns.",
      "Kuzey surlar\u0131na biti\u015Fik ge\xE7 Bizans saray\u0131; Osmanl\u0131 d\xF6neminde \xE7ini at\xF6lyelerine ev sahipli\u011Fi yapt\u0131.",
      "\u0642\u0635\u0631 \u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631 \u0646\u0627\u062F\u0631 \u0645\u062F\u0645\u062C \u0628\u0627\u0644\u0623\u0633\u0648\u0627\u0631 \u0627\u0644\u0634\u0645\u0627\u0644\u064A\u0629\u060C \u0627\u0633\u062A\u064F\u062E\u062F\u0645 \u0644\u0627\u062D\u0642\u0627\u064B \u0644\u0635\u0646\u0627\u0639\u0629 \u0627\u0644\u0628\u0644\u0627\u0637 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A.",
      "Rare surviving secular Byzantine palace.",
      "Ayakta kalan nadir Bizans sivil saray \xF6rneklerindendir.",
      "\u0645\u062B\u0627\u0644 \u0646\u0627\u062F\u0631 \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0635\u0648\u0631 \u0627\u0644\u0645\u062F\u0646\u064A\u0629 \u0627\u0644\u0628\u064A\u0632\u0646\u0637\u064A\u0629 \u0627\u0644\u0628\u0627\u0642\u064A\u0629.",
      "Late Byzantine",
      "Ge\xE7 Bizans",
      "\u0628\u064A\u0632\u0646\u0637\u064A \u0645\u062A\u0623\u062E\u0631"
    ),
    presentInfo: {
      presentName: "Tekfur Saray\u0131 M\xFCzesi",
      accessibility: "Courtyard level; upper viewing decks via modern stairs.",
      openingHours: "Check Fatih Municipality museum hours.",
      restorationStatus: "Restored banded brick-and-stone masonry reopened in 2019.",
      visitorInfo: "Pairs naturally on foot with Chora Church.",
      recentUpdates: "Houses ceramics excavated from local 18th-century Tekfur kilns.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-silivri-bridge",
    slug: "silivri-bridge",
    accessionCode: "HAR-SIL-028",
    officialName: "Mimar Sinan Bridge (Silivri)",
    altNames: ["Silivri K\xF6pr\xFCs\xFC", "Uzunk\xF6pr\xFC of Silivri"],
    historicalNames: ["K\u0131sa ve Uzun K\xF6pr\xFC"],
    description: "Spanning the historic marshland inlet just west of Silivri\u2019s old town, this 32-arch ashlar stone bridge attributed to the imperial architect Mimar Sinan (c. 1568) kept the Ottoman Rumelia imperial highway passable year-round.",
    city: "Silivri",
    region: "Marmara Coast",
    country: "T\xFCrkiye",
    address: "Mimarsinan Mah., Eski Edirne Yolu, Silivri, Istanbul",
    latitude: 41.0762,
    longitude: 28.2255,
    elevationM: 6,
    category: "bridge",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "c. 1568 CE",
    datePrecision: "APPROX_DECADE",
    currentCondition: "Restored historic stone pedestrian bridge",
    historicalSignificance: "Monumental multi-arch Ottoman highway engineering along the Thracian corridor.",
    verificationStatus: "SINGLE_SOURCE",
    confidence: "MEDIUM",
    wikidataId: "Q6083051",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Silivri",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Mimar Sinan Bridge (Silivri)",
      "Silivri Mimar Sinan K\xF6pr\xFCs\xFC",
      "\u062C\u0633\u0631 \u0645\u0639\u0645\u0627\u0631 \u0633\u0646\u0627\u0646 (\u0633\u064A\u0644\u064A\u0641\u0631\u064A)",
      "Multi-arch Ottoman stone bridge near Silivri attributed to Mimar Sinan (c. 1568) along the historic Rumelia road.",
      "Tarihi Rumeli yolu \xFCzerinde Mimar Sinan\u2019a atfedilen 32 g\xF6zl\xFC ta\u015F Osmanl\u0131 k\xF6pr\xFCs\xFC (y. 1568).",
      "\u062C\u0633\u0631 \u062D\u062C\u0631\u064A \u0639\u062B\u0645\u0627\u0646\u064A \u0645\u062A\u0639\u062F\u062F \u0627\u0644\u0623\u0642\u0648\u0627\u0633 \u0642\u0631\u0628 \u0633\u064A\u0644\u064A\u0641\u0631\u064A \u064A\u064F\u0646\u0633\u0628 \u0644\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0639\u0627\u0645 1568.",
      "Historic Thracian road engineering.",
      "Trakya g\xFCzerg\xE2h\u0131n\u0131n \xF6nemli Osmanl\u0131 m\xFChendislik eseridir.",
      "\u0645\u0639\u0644\u0645 \u0647\u0646\u062F\u0633\u064A \u0639\u062B\u0645\u0627\u0646\u064A \u0628\u0627\u0631\u0632 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u062A\u0631\u0627\u0642\u064A\u0627.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "Mimar Sinan K\xF6pr\xFCs\xFC",
      accessibility: "Pedestrian stone deck closed to heavy vehicles.",
      openingHours: "Open public monument.",
      restorationStatus: "Restored cut-stone arches and drainage piers.",
      visitorInfo: "Located roughly 2 km west of Silivri Castle.",
      recentUpdates: "Landscaped park surrounds the eastern abutment.",
      officialUrl: null
    },
    events: [],
    claims: [],
    media: [],
    comparisons: []
  },
  {
    id: "loc-selimiye",
    slug: "selimiye-mosque",
    accessionCode: "HAR-EDI-029",
    officialName: "Selimiye Mosque",
    altNames: ["Selimiye Camii", "Edirne Selimiye"],
    historicalNames: ["Selimiye K\xFClliyesi"],
    description: "Built in Edirne between 1568 and 1575 for Sultan Selim II, the Selimiye Mosque was described by its architect Mimar Sinan as his supreme masterpiece. Its single soaring dome (31.25 m diameter) rests on eight piers ringed by four towering minarets.",
    city: "Edirne",
    region: "Thrace",
    country: "T\xFCrkiye",
    address: "Meydan, Mimar Sinan Cd., Edirne",
    latitude: 41.6781,
    longitude: 26.5594,
    elevationM: 52,
    category: "mosque",
    periodSlug: "ottoman",
    periodLabel: "Classical Ottoman",
    constructionDateText: "1568\u20131575 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "UNESCO World Heritage Site; active mosque",
    historicalSignificance: "Apex of single-dome spatial unity in Islamic and Ottoman architecture.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q185699",
    wikipediaUrl: "https://whc.unesco.org/en/list/1366/",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Selimiye Mosque",
      "Selimiye Camii (Edirne)",
      "\u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u064A\u0645\u064A\u0629 (\u0623\u062F\u0631\u0646\u0629)",
      "UNESCO-listed masterpiece of Mimar Sinan in Edirne (1568\u20131575), crowned by a single 31.25-meter dome.",
      "Mimar Sinan\u2019\u0131n ustal\u0131k eseri olarak tan\u0131mlad\u0131\u011F\u0131, 31,25 metrelik tek kubbesiyle UNESCO miras\u0131 ba\u015Fyap\u0131t (1568\u20131575).",
      "\u062A\u062D\u0641\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0633\u0646\u0627\u0646 \u0627\u0644\u0645\u062F\u0631\u062C\u0629 \u0639\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u064A\u0648\u0646\u0633\u0643\u0648 \u0641\u064A \u0623\u062F\u0631\u0646\u0629 (1568\u20131575) \u0628\u0642\u0628\u062A\u0647\u0627 \u0627\u0644\u0648\u062D\u064A\u062F\u0629 \u0627\u0644\u0628\u0627\u0644\u063A \u0642\u0637\u0631\u0647\u0627 31.25 \u0645\u062A\u0631\u0627\u064B.",
      "Apex of single-dome Ottoman spatial engineering.",
      "Tek kubbeli Osmanl\u0131 mek\xE2n kurgusunun zirvesidir.",
      "\u0630\u0631\u0648\u0629 \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0639\u062B\u0645\u0627\u0646\u064A\u0629 \u0630\u0627\u062A \u0627\u0644\u0642\u0628\u0629 \u0627\u0644\u0648\u0627\u062D\u062F\u0629.",
      "Classical Ottoman",
      "Klasik Osmanl\u0131",
      "\u0639\u062B\u0645\u0627\u0646\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A"
    ),
    presentInfo: {
      presentName: "Selimiye Camii ve K\xFClliyesi",
      accessibility: "Wide level courtyard approach.",
      openingHours: "Open daily outside prayer times.",
      restorationStatus: "Comprehensive dome and interior conservation ongoing.",
      visitorInfo: "Includes flanking covered bazaar (Arasta) and museum.",
      recentUpdates: "Inscribed on UNESCO World Heritage List in 2011.",
      officialUrl: "https://whc.unesco.org/en/list/1366/"
    },
    events: [
      {
        id: "ev-selm-1",
        title: "UNESCO Inscription",
        description: "Recognized globally for Outstanding Universal Value as a unified architectural complex.",
        startYear: 2011,
        endYear: 2011,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_selimiye"
      }
    ],
    claims: [
      {
        id: "cl-selm-1",
        text: "Mimar Sinan achieved a single dome slightly wider than Hagia Sophia using an octagonal baldachin.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "unesco_selimiye"
      }
    ],
    media: [],
    comparisons: []
  },
  {
    id: "loc-celsus",
    slug: "library-of-celsus",
    accessionCode: "HAR-EPH-030",
    officialName: "Library of Celsus",
    altNames: ["Celsus K\xFCt\xFCphanesi", "Ephesus Library"],
    historicalNames: ["Bibliotheca Celsi"],
    description: "Built in Roman Ephesus around 114\u2013117 CE in honor of senator Tiberius Julius Celsus Polemaeanus, the two-story marble facade employs subtle optical curvature and niches housing statues of Wisdom, Knowledge, Intelligence, and Virtue.",
    city: "Sel\xE7uk",
    region: "Aegean",
    country: "T\xFCrkiye",
    address: "Ephesus Archaeological Site, Sel\xE7uk, \u0130zmir",
    latitude: 37.9391,
    longitude: 27.3408,
    elevationM: 22,
    category: "library",
    periodSlug: "roman",
    periodLabel: "High Roman Empire",
    constructionDateText: "c. 114\u2013117 CE",
    datePrecision: "EXACT_YEAR",
    currentCondition: "Anastylosis-reconstructed facade within UNESCO Ephesus site",
    historicalSignificance: "One of the largest and best-preserved Roman library facades in the Mediterranean.",
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: "Q483158",
    wikipediaUrl: "https://en.wikipedia.org/wiki/Library_of_Celsus",
    thumbnailUrl: null,
    quarantine: false,
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    updatedAt: "2026-12-18T10:00:00Z",
    translations: makeTranslations(
      "Library of Celsus",
      "Celsus K\xFCt\xFCphanesi (Efes)",
      "\u0645\u0643\u062A\u0628\u0629 \u0633\u064A\u0644\u0633\u0648\u0633 (\u0623\u0641\u0633\u0633)",
      "Roman imperial library in Ephesus (c. 114\u2013117 CE) reconstructed via anastylosis from original marble fragments.",
      "Efes\u2019te MS 114\u2013117 aras\u0131nda in\u015Fa edilen Roma k\xFCt\xFCphanesi; \xF6zg\xFCn mermer par\xE7alar\u0131yla anastylosis y\xF6ntemiyle aya\u011Fa kald\u0131r\u0131ld\u0131.",
      "\u0645\u0643\u062A\u0628\u0629 \u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0623\u0641\u0633\u0633 (\u0642\u0631\u0627\u0628\u0629 114\u2013117 \u0645) \u0623\u064F\u0639\u064A\u062F \u062A\u0631\u0645\u064A\u0645 \u0648\u0627\u062C\u0647\u062A\u0647\u0627 \u0627\u0644\u0631\u062E\u0627\u0645\u064A\u0629 \u0645\u0646 \u0623\u062C\u0632\u0627\u0626\u0647\u0627 \u0627\u0644\u0623\u0635\u0644\u064A\u0629.",
      "Iconic example of Roman public library architecture.",
      "Roma d\xF6nemi kamu k\xFCt\xFCphanesi mimarisinin en \xFCnl\xFC \xF6rne\u011Fidir.",
      "\u0645\u0646 \u0623\u0634\u0647\u0631 \u0646\u0645\u0627\u0630\u062C \u0627\u0644\u0645\u0643\u062A\u0628\u0627\u062A \u0627\u0644\u0639\u0627\u0645\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629.",
      "High Roman Empire",
      "Roma \u0130mparatorlu\u011Fu",
      "\u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629"
    ),
    presentInfo: {
      presentName: "Celsus K\xFCt\xFCphanesi",
      accessibility: "Ancient marble streets are uneven; accessible routes designated.",
      openingHours: "Open daily as part of Ephesus Archaeological Site.",
      restorationStatus: "Facade re-erected in the 1970s using original architectural blocks.",
      visitorInfo: "Part of the UNESCO World Heritage site of Ephesus (inscribed 2015).",
      recentUpdates: "Evening illumination season regularly offered.",
      officialUrl: "https://whc.unesco.org/en/list/1018/"
    },
    events: [
      {
        id: "ev-cel-1",
        title: "Anastylosis Reconstruction",
        description: "Austrian Archaeological Institute archaeologists re-erected the fallen marble facade (1970\u20131978).",
        startYear: 1970,
        endYear: 1978,
        datePrecision: "EXACT_YEAR",
        periodLabel: "Modern",
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "wiki_celsus"
      }
    ],
    claims: [
      {
        id: "cl-cel-1",
        text: "Historically designed to store approximately 12,000 parchment scrolls in double-walled niches to regulate humidity.",
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "wiki_celsus"
      }
    ],
    media: [],
    comparisons: []
  }
];
var SEED_CAMERAS = [
  {
    id: "cam-sultanahmet",
    locationId: "loc-sultan-ahmed",
    name: "Sultanahmet Square & Historic Peninsula Cam",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_SQUARE_CAMERA",
    latitude: 41.0068,
    longitude: 28.9781,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/sultanahmet/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal tourism webcam page; no login required for browser viewing.",
    license: "Publisher public viewing terms",
    coverage: "Sultanahmet Square looking toward Hagia Sophia and Sultan Ahmed Mosque.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official \u0130BB public tourism page verified. Link-out only; no re-hosting.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-galata",
    locationId: "loc-galata-tower",
    name: "Galata Tower & Karak\xF6y Panorama",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PANORAMIC_SYSTEM",
    latitude: 41.0242,
    longitude: 28.9752,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/galata-kulesi/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing portal intended for general public viewing.",
    license: "Publisher public viewing terms",
    coverage: "Exterior vista of Galata Tower and surrounding Beyo\u011Flu slopes.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official municipal camera link confirmed; external viewing page only.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-eminonu",
    locationId: "loc-spice-bazaar",
    name: "Emin\xF6n\xFC Waterfront & Spice Bazaar Approach",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "TOURISM_WEBCAM",
    latitude: 41.0175,
    longitude: 28.9718,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/eminonu/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal tourism page; no credentials required.",
    license: "Publisher public viewing terms",
    coverage: "Golden Horn ferry pier, Yeni Mosque plaza, and Spice Bazaar entrance.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Verified municipal publisher page; link-out policy enforced.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-kiz-kulesi",
    locationId: "loc-maidens-tower",
    name: "Salacak Coast & Maiden's Tower Vista",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    latitude: 41.0219,
    longitude: 29.0074,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/kiz-kulesi/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal webcam portal; external browser link.",
    license: "Publisher public viewing terms",
    coverage: "Bosphorus shoreline looking west toward Maiden's Tower and Topkap\u0131 headland.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official \u0130BB public tourism page verified.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-beyazit",
    locationId: "loc-grand-bazaar",
    name: "Beyaz\u0131t Square & Grand Bazaar Gate",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "CITY_WEBCAM",
    latitude: 41.0101,
    longitude: 28.9648,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/beyazit/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public viewing via publisher portal.",
    license: "Publisher public viewing terms",
    coverage: "Public square facing Beyaz\u0131t Tower and western entrance of Grand Bazaar.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "EXTERNAL_ONLY",
    active: true,
    verificationNotes: "Stream playback restricted to publisher page; listed honestly as EXTERNAL_ONLY.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-sarayburnu",
    locationId: "loc-topkapi",
    name: "Sarayburnu & Topkap\u0131 Shoreline",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "HISTORICAL_SITE_WEBCAM",
    latitude: 41.0163,
    longitude: 28.9854,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/sarayburnu/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing page; link-out only.",
    license: "Publisher public viewing terms",
    coverage: "Eastern maritime wall promenade below Topkap\u0131 Palace gardens.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Official \u0130BB public tourism page verified.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-rumeli",
    locationId: "loc-rumeli-fortress",
    name: "Bosphorus Strait \u2014 Rumeli Hisar\u0131 Coast",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "HISTORICAL_SITE_WEBCAM",
    latitude: 41.0841,
    longitude: 29.0558,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/rumeli-hisari/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing page; no login required.",
    license: "Publisher public viewing terms",
    coverage: "Middle Bosphorus coastal promenade looking north toward Rumeli Fortress.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "TEMPORARILY_UNAVAILABLE",
    active: true,
    verificationNotes: "Publisher page intermittently throttled; status reflects last check honestly.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-dolmabahce",
    locationId: "loc-dolmabahce",
    name: "Be\u015Fikta\u015F Pier & Dolmabah\xE7e Quay",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    latitude: 41.0412,
    longitude: 29.0044,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/besiktas/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal viewing page.",
    license: "Publisher public viewing terms",
    coverage: "Shoreline overlooking Dolmabah\xE7e Clock Tower and Bosphorus ferries.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Verified municipal publisher page.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-silivri-sahil",
    locationId: "loc-silivri",
    name: "Silivri Coastal Promenade & Harbor",
    publisher: "Silivri Municipality",
    publisherWebsite: "https://www.silivri.bel.tr/",
    category: "PUBLIC_SQUARE_CAMERA",
    latitude: 41.0725,
    longitude: 28.2455,
    viewerPageUrl: "https://www.silivri.bel.tr/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public municipal portal; link-out only.",
    license: "Municipal public viewing terms",
    coverage: "Public harbor square below Silivri Castle headland.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "EXTERNAL_ONLY",
    active: true,
    verificationNotes: "Direct portal link verified; no embedded player.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T08:00:00Z",
    lastCheckedAt: "2026-12-18T09:00:00Z"
  },
  {
    id: "cam-suleymaniye-pending",
    locationId: "loc-suleymaniye",
    name: "S\xFCleymaniye Terrace Overlook (Candidate)",
    publisher: "Historic Peninsula Civic Portal",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "PANORAMIC_SYSTEM",
    latitude: 41.0169,
    longitude: 28.9652,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/suleymaniye/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Pending terms verification by system administrator.",
    license: "Under review",
    coverage: "North terrace view toward Golden Horn.",
    authorizationState: "PENDING_REVIEW",
    lastKnownStatus: "NOT_VERIFIED",
    active: true,
    verificationNotes: "Entered by camera manager; awaiting independent admin authorization.",
    verifiedBy: null,
    lastVerifiedAt: null,
    lastCheckedAt: null
  },
  {
    id: "cam-yedikule-offline",
    locationId: "loc-yedikule",
    name: "Yedikule Gate Approach (Maintenance)",
    publisher: "Istanbul Metropolitan Municipality (\u0130BB)",
    publisherWebsite: "https://istanbuluseyret.ibb.gov.tr/",
    category: "HISTORICAL_SITE_WEBCAM",
    latitude: 40.9939,
    longitude: 28.9222,
    viewerPageUrl: "https://istanbuluseyret.ibb.gov.tr/yedikule/",
    streamUrl: null,
    streamType: "EXTERNAL_LINK",
    embeddable: false,
    accessConditions: "Public page temporarily unreachable during maintenance.",
    license: "Publisher public viewing terms",
    coverage: "Exterior Golden Gate bastion.",
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "OFFLINE",
    active: true,
    verificationNotes: "Last check returned offline status; strictly hidden from public endpoints.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-01T08:00:00Z",
    lastCheckedAt: "2026-12-18T07:00:00Z"
  }
];
var SEED_AR_MODELS = [
  {
    id: "arm-hagia-sophia",
    title: "Hagia Sophia \u2014 Pendentive Dome Massing Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Published structural sections and UNESCO World Heritage plan summaries.",
    reconstructionMethod: "Procedural geometric massing illustrating central dome, semi-domes, buttresses, and four minarets.",
    periodLabel: "537 CE / Ottoman additions",
    architecturalReferences: "Historic Areas of Istanbul survey drawings.",
    estimatedAccuracy: "Schematic massing only \u2014 proportions illustrative, not laser-scanned.",
    knownUncertainties: "Interior vaults, mosaic placement, and sub-surface footings omitted.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-galata",
    title: "Galata Tower \u2014 Cylindrical Keep Massing Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Published elevation ratios of the 1348 Genoese tower.",
    reconstructionMethod: "Procedural cylindrical shaft with corbelled gallery ring and conical slate roof.",
    periodLabel: "1348 CE / 19th c. roof",
    architecturalReferences: "Public municipal architectural summaries.",
    estimatedAccuracy: "Schematic silhouette only \u2014 not GPS-anchored.",
    knownUncertainties: "Original medieval battlements differed from the restored conical cap.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-blue-mosque",
    title: "Sultan Ahmed Mosque \u2014 Cascading Dome Massing",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Classical Ottoman centralized courtyard-and-dome diagrams.",
    reconstructionMethod: "Procedural dome, four semi-domes, courtyard arcade, and six-minaret arrangement.",
    periodLabel: "1617 CE",
    architecturalReferences: "Published UNESCO and encyclopedic plan metrics.",
    estimatedAccuracy: "Schematic massing only.",
    knownUncertainties: "Tilework and carved stalactite portals not modelled.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-basilica-cistern",
    title: "Basilica Cistern \u2014 Subterranean Column Grid Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Published 12-by-28 bay layout documentation.",
    reconstructionMethod: "Procedural sample bay showing vaulted marble column rhythm over shallow water.",
    periodLabel: "532 CE",
    architecturalReferences: "Public museum plan overview.",
    estimatedAccuracy: "Representative bay section only.",
    knownUncertainties: "Reused classical capitals vary individually across all 336 columns.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-rumeli",
    title: "Rumeli Fortress \u2014 Three-Tower Citadel Study",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Historic fortress site plan.",
    reconstructionMethod: "Procedural curtain walls connecting the three main cylindrical towers.",
    periodLabel: "1452 CE",
    architecturalReferences: "Public fortification diagrams.",
    estimatedAccuracy: "Schematic massing only.",
    knownUncertainties: "Topography simplified to a stepped plinth.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  },
  {
    id: "arm-valens",
    title: "Aqueduct of Valens \u2014 Two-Tier Arcade Section",
    format: "PROCEDURAL",
    url: null,
    creator: "HeritageAR Architectural Studio",
    sourceMaterial: "Roman masonry arch spacing summaries.",
    reconstructionMethod: "Procedural two-tier stone arcade segment.",
    periodLabel: "368 CE",
    architecturalReferences: "Encyclopedic structural metrics.",
    estimatedAccuracy: "Representative section only.",
    knownUncertainties: "Repairs over 1,500 years introduced slight bay irregularities.",
    license: "CC BY 4.0 (project schematic)",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    version: "1.0",
    verificationStatus: "PARTIALLY_VERIFIED"
  }
];
var SEED_AR_EXPERIENCES = [
  {
    id: "arx-hs",
    locationId: "loc-hagia-sophia",
    title: "Hagia Sophia Dome System (Interactive Study)",
    periodLabel: "537 CE / Ottoman phase",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit", "Ready for GLB/USDZ"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "domed-basilica",
    model: SEED_AR_MODELS[0]
  },
  {
    id: "arx-gal",
    locationId: "loc-galata-tower",
    title: "Galata Tower Vertical Profile (Interactive Study)",
    periodLabel: "1348 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit", "Ready for GLB/USDZ"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "cylindrical-tower",
    model: SEED_AR_MODELS[1]
  },
  {
    id: "arx-bm",
    locationId: "loc-sultan-ahmed",
    title: "Sultan Ahmed Six-Minaret Massing",
    periodLabel: "1617 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit", "Ready for GLB/USDZ"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "imperial-mosque",
    model: SEED_AR_MODELS[2]
  },
  {
    id: "arx-cis",
    locationId: "loc-basilica-cistern",
    title: "Cistern Vault & Column Grid Study",
    periodLabel: "532 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "colonnade-cistern",
    model: SEED_AR_MODELS[3]
  },
  {
    id: "arx-rum",
    locationId: "loc-rumeli-fortress",
    title: "Rumeli Fortress Strategic Massing",
    periodLabel: "1452 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "fortress-keep",
    model: SEED_AR_MODELS[4]
  },
  {
    id: "arx-val",
    locationId: "loc-valens",
    title: "Roman Two-Tier Aqueduct Bay",
    periodLabel: "368 CE",
    anchorType: "SURFACE",
    supportedDevices: ["Desktop WebGL", "Mobile Touch Orbit"],
    verificationStatus: "PARTIALLY_VERIFIED",
    version: "1.0",
    preset: "aqueduct-arcade",
    model: SEED_AR_MODELS[5]
  }
];
var SEED_QUESTS = [
  {
    id: "qst-sultanahmet",
    title: "Imperial Heart of Sultanahmet",
    description: "Walk through 1,500 years of Roman, Byzantine, and Ottoman power centered around the ancient Hippodrome.",
    locationId: "loc-hagia-sophia",
    difficulty: "Easy",
    estimatedMinutes: 45,
    reward: "Sultanahmet Historian badge",
    active: true,
    steps: [
      { title: "Stand before the Obelisk of Theodosius", description: "Inspect the chariot-race reliefs carved into the marble pedestal.", locationSlug: "obelisk-of-theodosius" },
      { title: "Cross the ancient Hippodrome axis", description: "Trace the 450-meter track now preserved as Sultanahmet Square.", locationSlug: "hippodrome-of-constantinople" },
      { title: "Enter the Basilica Cistern", description: "Count the brick groin vaults supported by classical marble columns.", locationSlug: "basilica-cistern" },
      { title: "Compare Hagia Sophia & Blue Mosque", description: "Observe how pendentive domes evolved across a full millennium.", locationSlug: "hagia-sophia" }
    ]
  },
  {
    id: "qst-golden-horn",
    title: "Waterfronts of the Golden Horn",
    description: "Follow maritime trade, Genoese walls, and Ottoman market endowments across Emin\xF6n\xFC and Galata.",
    locationId: "loc-galata-tower",
    difficulty: "Moderate",
    estimatedMinutes: 60,
    reward: "Golden Horn Navigator badge",
    active: true,
    steps: [
      { title: "Visit the Spice Bazaar quay", description: "Locate the L-shaped vault endowed by the Yeni Mosque complex.", locationSlug: "spice-bazaar" },
      { title: "Discover \u0130znik tiles at R\xFCstem Pasha", description: "Climb the terrace above Tahtakale\u2019s bustling market street.", locationSlug: "rustem-pasha-mosque" },
      { title: "Ascend Galata Tower", description: "Survey both shorelines of the Golden Horn from the 1348 Genoese beacon.", locationSlug: "galata-tower" }
    ]
  },
  {
    id: "qst-bosphorus-fortresses",
    title: "Guardians of the Bosphorus",
    description: "Examine how opposing citadels on Europe and Asia shaped control over the Black Sea strait.",
    locationId: "loc-rumeli-fortress",
    difficulty: "Moderate",
    estimatedMinutes: 90,
    reward: "Strait Strategist badge",
    active: true,
    steps: [
      { title: "Inspect Anadolu Fortress (1394)", description: "Visit the oldest surviving Ottoman building in Istanbul.", locationSlug: "anadolu-fortress" },
      { title: "Cross to Rumeli Fortress (1452)", description: "Note the three giant towers erected in just four months.", locationSlug: "rumeli-fortress" },
      { title: "View Maiden's Tower at dusk", description: "Trace the southern customs islet guarding the Marmara entrance.", locationSlug: "maidens-tower" }
    ]
  },
  {
    id: "qst-silivri-thrace",
    title: "Ancient Selymbria & Silivri Trail",
    description: "Venture west along the historic Via Egnatia from ancient Greek harbors to Ottoman highway bridges.",
    locationId: "loc-silivri",
    difficulty: "Easy",
    estimatedMinutes: 40,
    reward: "Thracian Chronicler badge",
    active: true,
    steps: [
      { title: "Trace Ancient Selymbria Harbor", description: "Read the founding story of the 7th-century BCE Megarian colony.", locationSlug: "selymbria" },
      { title: "Walk Silivri Castle Headland", description: "Observe the Marmara cliffside ramparts.", locationSlug: "silivri" },
      { title: "Cross Mimar Sinan Bridge", description: "Count the ashlar stone arches spanning the western marshland.", locationSlug: "silivri-bridge" }
    ]
  },
  {
    id: "qst-sinan-masterworks",
    title: "Mimar Sinan & Imperial Heritage",
    description: "Compare classical Ottoman spatial geometry across Istanbul, Silivri, and UNESCO-listed Edirne.",
    locationId: "loc-selimiye",
    difficulty: "Scholarly",
    estimatedMinutes: 120,
    reward: "Imperial Architect badge",
    active: true,
    steps: [
      { title: "Study S\xFCleymaniye\u2019s acoustic dome", description: "Explore the hillside civic complex overlooking the Golden Horn.", locationSlug: "suleymaniye-mosque" },
      { title: "Examine R\xFCstem Pasha\u2019s terrace plan", description: "See how Sinan integrated urban shops beneath the prayer hall.", locationSlug: "rustem-pasha-mosque" },
      { title: "Compare Selimiye Mosque in Edirne", description: "Understand the 31.25-meter single dome resting on eight piers.", locationSlug: "selimiye-mosque" }
    ]
  }
];
var SEED_QUIZZES = [
  {
    id: "qz-byzantine",
    title: "Byzantine Engineering & Waterworks",
    description: "Test your knowledge of domes, cisterns, aqueducts, and defensive walls.",
    locationSlug: "hagia-sophia",
    questions: [
      {
        id: "q1",
        question: "In which year was Emperor Justinian\u2019s third Hagia Sophia basilica dedicated?",
        options: ["330 CE", "413 CE", "537 CE", "1453 CE"],
        correctIndex: 2,
        explanation: "Built between 532 and 537 CE following the Nika riots, it was consecrated in December 537.",
        sourceId: "wiki_hagia_sophia"
      },
      {
        id: "q2",
        question: "Approximately how many reused classical marble columns support the Basilica Cistern?",
        options: ["120", "214", "336", "512"],
        correctIndex: 2,
        explanation: "Twelve rows of 28 columns total 336 columns beneath the vaulted brick ceiling.",
        sourceId: "wiki_cistern"
      },
      {
        id: "q3",
        question: "Which Roman aqueduct fed Constantinople across the valley between its 3rd and 4th hills?",
        options: ["Aqueduct of Valens", "Pont du Gard", "Aqua Claudia", "Segovia Aqueduct"],
        correctIndex: 0,
        explanation: "Completed in 368 CE under Emperor Valens, roughly 921 meters of the arcade survive today.",
        sourceId: "wiki_valens"
      },
      {
        id: "q4",
        question: "Which Byzantine church is renowned as the precursor to Hagia Sophia\u2019s dome design?",
        options: ["Chora Church", "Little Hagia Sophia", "Zeyrek Mosque", "Pammakaristos Church"],
        correctIndex: 1,
        explanation: "Saints Sergius and Bacchus (Little Hagia Sophia, 527\u2013536 CE) tested octagonal vaulting under Justinian.",
        sourceId: "wiki_little_hs"
      }
    ]
  },
  {
    id: "qz-ottoman",
    title: "Ottoman Imperial Architecture",
    description: "Explore fortresses, imperial mosques, and Bosphorus residences.",
    locationSlug: "selimiye-mosque",
    questions: [
      {
        id: "q5",
        question: "Which fortress is the oldest surviving Ottoman structure inside Istanbul?",
        options: ["Rumeli Fortress", "Anadolu Fortress", "Yedikule Fortress", "Silivri Castle"],
        correctIndex: 1,
        explanation: "Anadolu Fortress was built by Sultan Bayezid I in 1393\u20131394, nearly sixty years before Rumeli Fortress.",
        sourceId: "wiki_anadolu"
      },
      {
        id: "q6",
        question: "How long did it take Sultan Mehmed II to build Rumeli Fortress in 1452?",
        options: ["Four months", "Two years", "Five years", "Ten years"],
        correctIndex: 0,
        explanation: "Rumeli Fortress was erected rapidly between April and August 1452 ahead of the 1453 siege.",
        sourceId: "wiki_rumeli"
      },
      {
        id: "q7",
        question: "Which mosque did Mimar Sinan consider his supreme masterpiece?",
        options: ["R\xFCstem Pasha Mosque", "S\xFCleymaniye Mosque", "Selimiye Mosque (Edirne)", "Sultan Ahmed Mosque"],
        correctIndex: 2,
        explanation: "Built in Edirne between 1568 and 1575, its single dome exceeds 31 meters in diameter.",
        sourceId: "unesco_selimiye"
      },
      {
        id: "q8",
        question: "Who designed the six-minaret Sultan Ahmed (Blue) Mosque?",
        options: ["Mimar Sinan", "Sedefk\xE2r Mehmed A\u011Fa", "Gaspare Fossati", "Garabet Balyan"],
        correctIndex: 1,
        explanation: "Sedefk\xE2r Mehmed A\u011Fa, a student of Mimar Sinan, designed the mosque (1609\u20131617).",
        sourceId: "wiki_blue_mosque"
      }
    ]
  },
  {
    id: "qz-thrace-aegean",
    title: "Silivri, Thrace & Classical Anatolia",
    description: "From ancient Megarian ports to Roman imperial libraries.",
    locationSlug: "selymbria",
    questions: [
      {
        id: "q9",
        question: "What was the ancient Greek name of Silivri?",
        options: ["Chalcedon", "Selymbria", "Byzantion", "Ephesus"],
        correctIndex: 1,
        explanation: "Founded by Megarian colonists in the 7th century BCE as Selymbria.",
        sourceId: "wiki_silivri"
      },
      {
        id: "q10",
        question: "Approximately how many parchment scrolls could the Library of Celsus hold?",
        options: ["1,200", "5,000", "12,000", "100,000"],
        correctIndex: 2,
        explanation: "Double-walled interior niches protected around 12,000 scrolls from humidity.",
        sourceId: "wiki_celsus"
      },
      {
        id: "q11",
        question: "Where was the Obelisk of Theodosius originally carved around 1490 BCE?",
        options: ["Alexandria", "Karnak, Egypt", "Athens", "Rhodes"],
        correctIndex: 1,
        explanation: "It was carved for Pharaoh Thutmose III at Karnak and brought to Constantinople in 390 CE.",
        sourceId: "wiki_obelisk"
      },
      {
        id: "q12",
        question: "When was the Genoese watchtower at Galata completed?",
        options: ["1204 CE", "1348 CE", "1453 CE", "1568 CE"],
        correctIndex: 1,
        explanation: "Genoese settlers built the tower in 1348 as the summit citadel of Galata.",
        sourceId: "wiki_galata"
      }
    ]
  },
  {
    id: "qz-governance",
    title: "Heritage Verification & Camera Ethics",
    description: "Understand how HeritageAR verifies claims and authorizes public cameras.",
    locationSlug: null,
    questions: [
      {
        id: "q13",
        question: "Can a Camera Manager authorize their own newly submitted camera?",
        options: ["Yes, immediately", "No, only ADMIN/SUPER_ADMIN with notes", "Only if it is in Istanbul", "Only after 24 hours"],
        correctIndex: 1,
        explanation: "Role separation enforces that new cameras start PENDING_REVIEW and require independent ADMIN/SUPER_ADMIN approval with notes.",
        sourceId: "unesco_istanbul"
      },
      {
        id: "q14",
        question: "What happens to a camera marked OFFLINE on public endpoints?",
        options: ["Shown with a red dot as live", "Omitted from public nearby results", "Automatically embedded", "Replaced with a fake feed"],
        correctIndex: 1,
        explanation: "Offline cameras are never displayed as live and are excluded from public nearby queries.",
        sourceId: "unesco_istanbul"
      }
    ]
  }
];
var SEED_ACHIEVEMENTS = [
  {
    id: "ach-first-bm",
    slug: "first-bookmark",
    title: "Archivist Initiated",
    description: "Saved your first historical landmark to your reading dossier.",
    criteria: "Bookmark 1 location"
  },
  {
    id: "ach-five-bm",
    slug: "explorer-five",
    title: "Curated Field List",
    description: "Built a personal collection of five heritage sites.",
    criteria: "Bookmark 5 locations"
  },
  {
    id: "ach-quest",
    slug: "quest-finisher",
    title: "Field Route Complete",
    description: "Finished every stop along a curated heritage route.",
    criteria: "Complete 1 quest"
  },
  {
    id: "ach-quiz",
    slug: "quiz-master",
    title: "Source-Verified Scholar",
    description: "Scored 100% on a cited HeritageAR knowledge quiz.",
    criteria: "Perfect score on any quiz"
  }
];

// server/data/worldSeed.ts
var WORLD_SEED_SOURCES = {
  unesco_world: {
    id: "src-unesco-world",
    title: "UNESCO World Heritage List",
    publisher: "UNESCO World Heritage Centre",
    url: "https://whc.unesco.org/en/list/",
    sourceType: "OFFICIAL_REGISTRY",
    license: "UNESCO public reference"
  },
  britannica_arch: {
    id: "src-britannica-arch",
    title: "World Architectural Heritage Archive",
    publisher: "Encyclop\xE6dia Britannica",
    url: "https://www.britannica.com/topic/world-heritage-site",
    sourceType: "ENCYCLOPEDIA",
    license: "Reference citation"
  },
  wikimedia_world: {
    id: "src-wikimedia-world",
    title: "Wikipedia Historical Monuments Reference",
    publisher: "Wikimedia Foundation",
    url: "https://en.wikipedia.org/wiki/List_of_World_Heritage_Sites",
    sourceType: "ENCYCLOPEDIA",
    license: "CC BY-SA 4.0"
  }
};
function makeWorldLoc(w) {
  const now = "2026-12-18T10:00:00Z";
  return {
    id: w.id,
    slug: w.slug,
    accessionCode: w.code,
    officialName: w.name,
    altNames: w.altNames ?? [],
    historicalNames: w.historicalNames ?? [],
    description: w.desc,
    city: w.city,
    region: w.region,
    country: w.country,
    address: `${w.city}, ${w.country}`,
    latitude: w.lat,
    longitude: w.lng,
    elevationM: w.elevationM ?? null,
    category: w.category,
    periodSlug: w.periodSlug,
    periodLabel: w.periodLabel,
    constructionDateText: w.dateText,
    datePrecision: "APPROX_CENTURY",
    currentCondition: w.condition ?? "Preserved heritage landmark",
    historicalSignificance: w.sig,
    verificationStatus: "VERIFIED",
    confidence: "HIGH",
    wikidataId: null,
    wikipediaUrl: w.wikiUrl ?? w.unescoUrl ?? "https://whc.unesco.org/en/list/",
    thumbnailUrl: w.thumb ?? null,
    quarantine: false,
    lastVerifiedAt: now,
    updatedAt: now,
    translations: {
      en: {
        name: w.name,
        description: w.desc,
        historicalSignificance: w.sig,
        periodLabel: w.periodLabel
      },
      tr: {
        name: w.trName,
        description: w.trDesc,
        historicalSignificance: w.trSig,
        periodLabel: w.periodLabel
      },
      ar: {
        name: w.arName,
        description: w.arDesc,
        historicalSignificance: w.arSig,
        periodLabel: w.periodLabel
      }
    },
    presentInfo: {
      presentName: w.name,
      accessibility: "Publicly accessible exterior; check local visitor portal for interior ticketing.",
      openingHours: w.hours ?? "Seasonal visitor hours vary by site authority.",
      restorationStatus: "Actively monitored and conserved under national/international heritage frameworks.",
      visitorInfo: `Located in ${w.city}, ${w.country}.`,
      recentUpdates: "Included in the HeritageAR global atlas.",
      officialUrl: w.unescoUrl ?? w.wikiUrl ?? null
    },
    events: [
      {
        id: `ev-${w.id}-1`,
        title: w.eventTitle ?? `Construction & foundation of ${w.name}`,
        description: w.eventDesc ?? w.desc,
        startYear: w.startYear,
        endYear: w.endYear ?? w.startYear,
        datePrecision: "APPROX_CENTURY",
        periodLabel: w.periodLabel,
        confidence: "HIGH",
        verificationStatus: "VERIFIED",
        sourceId: "unesco_world"
      }
    ],
    claims: [
      {
        id: `cl-${w.id}-1`,
        text: w.claimText ?? w.sig,
        verificationStatus: "VERIFIED",
        confidence: "HIGH",
        sourceId: "unesco_world"
      }
    ],
    media: w.thumb ? [
      {
        id: `med-${w.id}-1`,
        type: "MODERN_PHOTOGRAPH",
        title: `${w.name} \u2014 Archival Plate`,
        description: w.desc,
        url: w.thumb,
        creator: "HeritageAR Archival Collection",
        sourceName: "HeritageAR Editorial Studio",
        sourceUrl: null,
        license: "Editorial demonstration asset",
        historicalDateText: w.dateText,
        attributionText: "HeritageAR Editorial Plate",
        verificationStatus: "VERIFIED"
      }
    ] : [],
    comparisons: []
  };
}
var WORLD_SEED_LOCATIONS = [
  // ─── EUROPE ──────────────────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-colosseum",
    slug: "colosseum",
    code: "EUR-001",
    name: "Colosseum (Flavian Amphitheatre)",
    trName: "Kolezyum",
    arName: "\u0627\u0644\u0643\u0648\u0644\u0648\u0633\u064A\u0648\u0645",
    altNames: ["Flavian Amphitheatre", "Colosseo"],
    city: "Rome",
    region: "Europe",
    country: "Italy",
    lat: 41.8902,
    lng: 12.4922,
    category: "archaeological-site",
    periodSlug: "roman",
    periodLabel: "Roman Empire",
    dateText: "70\u201380 CE",
    startYear: 70,
    endYear: 80,
    desc: "The largest ancient amphitheatre ever built, constructed in travertine, tuff, and brick-faced concrete under Vespasian and Titus for up to 50,000 spectators.",
    trDesc: "Vespasianus ve Titus d\xF6neminde traverten ve tu\u011Fladan in\u015Fa edilen, 50.000 ki\u015Filik d\xFCnyan\u0131n en b\xFCy\xFCk antik amfitiyatrosudur.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u062F\u0631\u062C \u0623\u062B\u0631\u064A \u0628\u064F\u0646\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645\u060C \u0634\u064F\u064A\u0651\u062F \u0641\u064A \u0639\u0647\u062F \u0641\u064A\u0633\u0628\u0627\u0633\u064A\u0627\u0646 \u0648\u062A\u064A\u062A\u0648\u0633 \u0644\u0627\u0633\u062A\u064A\u0639\u0627\u0628 \u0646\u062D\u0648 50 \u0623\u0644\u0641 \u0645\u062A\u0641\u0631\u062C.",
    sig: "Landmark achievement of Roman vaulted concrete engineering and urban public spectacle.",
    trSig: "Roma kemer ve beton m\xFChendisli\u011Finin en simgesel yap\u0131s\u0131d\u0131r.",
    arSig: "\u0625\u0646\u062C\u0627\u0632 \u0645\u0639\u0645\u0627\u0631\u064A \u0628\u0627\u0631\u0632 \u0641\u064A \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0648\u0627\u0644\u0623\u0642\u0628\u064A\u0629 \u0627\u0644\u062E\u0631\u0633\u0627\u0646\u064A\u0629.",
    thumb: "/src/assets/images/colosseum_rome_italy_1797665102667.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Colosseum",
    unescoUrl: "https://whc.unesco.org/en/list/91/"
  }),
  makeWorldLoc({
    id: "loc-pantheon-rome",
    slug: "pantheon-rome",
    code: "EUR-002",
    name: "Pantheon",
    trName: "Panteon (Roma)",
    arName: "\u0627\u0644\u0628\u0627\u0646\u062B\u064A\u0648\u0646",
    city: "Rome",
    region: "Europe",
    country: "Italy",
    lat: 41.8986,
    lng: 12.4769,
    category: "church",
    periodSlug: "roman",
    periodLabel: "Roman Empire",
    dateText: "118\u2013125 CE",
    startYear: 118,
    endYear: 125,
    desc: "Rebuilt under Emperor Hadrian, featuring a 43.3-metre unreinforced concrete coffered dome crowned by an open central oculus.",
    trDesc: "\u0130mparator Hadrianus taraf\u0131ndan yeniden in\u015Fa edilen, 43,3 metre \xE7ap\u0131ndaki desteksiz beton kubbesiyle \xFCnl\xFC antik tap\u0131nakt\u0131r.",
    arDesc: "\u0623\u064F\u0639\u064A\u062F \u0628\u0646\u0627\u0624\u0647 \u0641\u064A \u0639\u0647\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u0647\u0627\u062F\u0631\u064A\u0627\u0646 \u0648\u064A\u062A\u0645\u064A\u0632 \u0628\u0623\u0643\u0628\u0631 \u0642\u0628\u0629 \u062E\u0631\u0633\u0627\u0646\u064A\u0629 \u063A\u064A\u0631 \u0645\u0633\u0644\u062D\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645.",
    sig: "Still holds the record for the world\u2019s largest unreinforced concrete dome.",
    trSig: "D\xFCnyan\u0131n h\xE2l\xE2 ayakta olan en b\xFCy\xFCk donat\u0131s\u0131z beton kubbesine sahiptir.",
    arSig: "\u0644\u0627 \u064A\u0632\u0627\u0644 \u064A\u062D\u062A\u0641\u0638 \u0628\u0627\u0644\u0631\u0642\u0645 \u0627\u0644\u0642\u064A\u0627\u0633\u064A \u0644\u0623\u0643\u0628\u0631 \u0642\u0628\u0629 \u062E\u0631\u0633\u0627\u0646\u064A\u0629 \u063A\u064A\u0631 \u0645\u0633\u0644\u062D\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Pantheon,_Rome"
  }),
  makeWorldLoc({
    id: "loc-acropolis",
    slug: "acropolis-of-athens",
    code: "EUR-003",
    name: "Acropolis & Parthenon",
    trName: "Atina Akropolisi ve Parthenon",
    arName: "\u0623\u0643\u0631\u0648\u0628\u0648\u0644\u064A\u0633 \u0623\u062B\u064A\u0646\u0627 \u0648\u0627\u0644\u0628\u0627\u0631\u062B\u064A\u0646\u0648\u0646",
    altNames: ["Parthenon", "Athena Nike"],
    city: "Athens",
    region: "Europe",
    country: "Greece",
    lat: 37.9715,
    lng: 23.7257,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Classical Greece",
    dateText: "447\u2013432 BCE",
    startYear: -447,
    endYear: -432,
    desc: "Ancient limestone citadel rising above Athens, crowned by the Doric marble Parthenon built under Pericles by Ictinus and Callicrates.",
    trDesc: "Atina \xFCzerinde y\xFCkselen antik kale; Perikles d\xF6neminde in\u015Fa edilen mermer Parthenon tap\u0131na\u011F\u0131yla tan\u0131n\u0131r.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0623\u062B\u0631\u064A\u0629 \u062A\u0639\u0644\u0648 \u0623\u062B\u064A\u0646\u0627 \u0648\u064A\u062A\u0648\u0633\u0637\u0647\u0627 \u0645\u0639\u0628\u062F \u0627\u0644\u0628\u0627\u0631\u062B\u064A\u0646\u0648\u0646 \u0627\u0644\u0631\u062E\u0627\u0645\u064A \u0627\u0644\u062F\u0648\u0631\u064A.",
    sig: "Foundational monument of Classical Greek architecture and civic identity.",
    trSig: "Klasik Yunan mimarisinin ve estetik oran anlay\u0131\u015F\u0131n\u0131n temel eseridir.",
    arSig: "\u0623\u064A\u0642\u0648\u0646\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u064A\u0648\u0646\u0627\u0646\u064A\u0629 \u0627\u0644\u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Acropolis_of_Athens",
    unescoUrl: "https://whc.unesco.org/en/list/404/"
  }),
  makeWorldLoc({
    id: "loc-eiffel-tower",
    slug: "eiffel-tower",
    code: "EUR-004",
    name: "Eiffel Tower",
    trName: "Eyfel Kulesi",
    arName: "\u0628\u0631\u062C \u0625\u064A\u0641\u0644",
    altNames: ["Tour Eiffel"],
    city: "Paris",
    region: "Europe",
    country: "France",
    lat: 48.8584,
    lng: 2.2945,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "Industrial Era",
    dateText: "1887\u20131889 CE",
    startYear: 1887,
    endYear: 1889,
    desc: "Wrought-iron lattice tower rising 330 metres on the Champ de Mars, engineered by Gustave Eiffel\u2019s company for the 1889 Exposition Universelle.",
    trDesc: "1889 Paris D\xFCnya Fuar\u0131 i\xE7in in\u015Fa edilen 330 metre y\xFCksekli\u011Findeki d\xF6vme demir kafes kuledir.",
    arDesc: "\u0628\u0631\u062C \u0645\u0646 \u0627\u0644\u062D\u062F\u064A\u062F \u0627\u0644\u0645\u0637\u0627\u0648\u0639 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 330 \u0645\u062A\u0631\u0627\u064B \u0623\u064F\u0646\u0634\u0626 \u0644\u0645\u0639\u0631\u0636 \u0628\u0627\u0631\u064A\u0633 \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0639\u0627\u0645 1889.",
    sig: "Global emblem of 19th-century structural iron engineering and Parisian urban history.",
    trSig: "19. y\xFCzy\u0131l demir m\xFChendisli\u011Finin ve Paris\u2019in k\xFCresel simgesidir.",
    arSig: "\u0631\u0645\u0632 \u0639\u0627\u0644\u0645\u064A \u0644\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062D\u062F\u064A\u062F\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
    wikiUrl: "https://en.wikipedia.org/wiki/Eiffel_Tower"
  }),
  makeWorldLoc({
    id: "loc-notre-dame",
    slug: "notre-dame-de-paris",
    code: "EUR-005",
    name: "Notre-Dame de Paris",
    trName: "Notre-Dame Katedrali",
    arName: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0646\u0648\u062A\u0631\u062F\u0627\u0645 \u062F\u0648 \u0628\u0627\u0631\u064A",
    city: "Paris",
    region: "Europe",
    country: "France",
    lat: 48.853,
    lng: 2.3499,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "French Gothic",
    dateText: "1163\u20131345 CE",
    startYear: 1163,
    endYear: 1345,
    desc: "Landmark French Gothic cathedral on the \xCEle de la Cit\xE9 celebrated for its flying buttresses, rose windows, and ribbed vaults.",
    trDesc: "\xCEle de la Cit\xE9 adas\u0131nda yer alan, u\xE7an payandalar\u0131 ve g\xFCl pencereleriyle \xFCnl\xFC Gotik katedraldir.",
    arDesc: "\u0643\u0627\u062A\u062F\u0631\u0627\u0626\u064A\u0629 \u0642\u0648\u0637\u064A\u0629 \u0641\u0631\u0646\u0633\u064A\u0629 \u0634\u0647\u064A\u0631\u0629 \u0628\u0623\u0642\u0648\u0627\u0633\u0647\u0627 \u0627\u0644\u0637\u0627\u0626\u0631\u0629 \u0648\u0646\u0648\u0627\u0641\u0630\u0647\u0627 \u0627\u0644\u0648\u0631\u062F\u064A\u0629 \u0639\u0644\u0649 \u0636\u0641\u0629 \u0627\u0644\u0633\u064A\u0646.",
    sig: "Masterwork of High Gothic engineering, meticulously restored after the 2019 fire.",
    trSig: "Gotik mimarinin ba\u015Fyap\u0131t\u0131 olup 2019 yang\u0131n\u0131n\u0131n ard\u0131ndan restore edilmi\u015Ftir.",
    arSig: "\u062A\u062D\u0641\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0642\u0648\u0637\u064A\u0629 \u0627\u0644\u062A\u064A \u0623\u064F\u0639\u064A\u062F \u062A\u0631\u0645\u064A\u0645\u0647\u0627 \u0628\u0639\u062F \u062D\u0631\u064A\u0642 \u0639\u0627\u0645 2019.",
    wikiUrl: "https://en.wikipedia.org/wiki/Notre-Dame_de_Paris"
  }),
  makeWorldLoc({
    id: "loc-alhambra",
    slug: "alhambra-granada",
    code: "EUR-006",
    name: "Alhambra",
    trName: "Elhamra Saray\u0131",
    arName: "\u0642\u0635\u0631 \u0627\u0644\u062D\u0645\u0631\u0627\u0621",
    altNames: ["Al-Hamra"],
    city: "Granada",
    region: "Europe",
    country: "Spain",
    lat: 37.1761,
    lng: -3.5881,
    category: "palace",
    periodSlug: "medieval",
    periodLabel: "Nasrid Dynasty",
    dateText: "1238\u20131358 CE",
    startYear: 1238,
    endYear: 1358,
    desc: "Hilltop Nasrid palace and fortress complex famed for carved stucco muqarnas, tiled courtyards, and the Court of the Lions.",
    trDesc: "Nasridiler d\xF6neminden kalma, oyma al\xE7\u0131 mukarnaslar\u0131 ve Aslanl\u0131 Avlusu ile \xFCnl\xFC saray ve kale kompleksidir.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0642\u0635\u0648\u0631 \u0648\u062D\u0635\u0648\u0646 \u0623\u0646\u062F\u0644\u0633\u064A \u0646\u0635\u0631\u0651\u064A \u064A\u0634\u062A\u0647\u0631 \u0628\u0627\u0644\u0645\u0642\u0631\u0646\u0635\u0627\u062A \u0627\u0644\u062C\u0635\u064A\u0629 \u0648\u0628\u0647\u0648 \u0627\u0644\u0633\u0628\u0627\u0639.",
    sig: "Apex of Andalusian-Islamic palace architecture and hydraulic garden design.",
    trSig: "End\xFCl\xFCs \u0130slam saray mimarisinin ve su bah\xE7esi sanat\u0131n\u0131n zirvesidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0623\u0646\u062F\u0644\u0633\u064A\u0629 \u0648\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u062D\u062F\u0627\u0626\u0642 \u0627\u0644\u0645\u0627\u0626\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Alhambra",
    unescoUrl: "https://whc.unesco.org/en/list/314/"
  }),
  makeWorldLoc({
    id: "loc-sagrada-familia",
    slug: "sagrada-familia",
    code: "EUR-007",
    name: "Sagrada Fam\xEDlia",
    trName: "Sagrada Fam\xEDlia",
    arName: "\u0633\u0627\u063A\u0631\u0627\u062F\u0627 \u0641\u0627\u0645\u064A\u0644\u064A\u0627",
    city: "Barcelona",
    region: "Europe",
    country: "Spain",
    lat: 41.4036,
    lng: 2.1744,
    category: "church",
    periodSlug: "modern",
    periodLabel: "Catalan Modernism",
    dateText: "1882\u2013ongoing",
    startYear: 1882,
    desc: "Monumental basilica designed by Antoni Gaud\xED combining Gothic structural logic with biomorphic parabolic vaults and towering spires.",
    trDesc: "Antoni Gaud\xED taraf\u0131ndan tasarlanan, do\u011Fadan ilham alan hiperbolik tonozlara sahip an\u0131tsal bazilikad\u0131r.",
    arDesc: "\u0643\u0646\u064A\u0633\u0629 \u0636\u062E\u0645\u0629 \u0635\u0645\u0645\u0647\u0627 \u0623\u0646\u0637\u0648\u0646\u064A \u063A\u0627\u0648\u062F\u064A \u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0642\u0648\u0637\u064A\u0629 \u0648\u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062D\u064A\u0648\u064A\u0629.",
    sig: "Most celebrated work of Catalan Modernism and long-span masonry experimentation.",
    trSig: "Katalan Modernizminin en \xFCnl\xFC ve uzun s\xFCren mimari projesidir.",
    arSig: "\u0623\u0634\u0647\u0631 \u0623\u0639\u0645\u0627\u0644 \u0627\u0644\u062D\u062F\u0627\u062B\u0629 \u0627\u0644\u0643\u0627\u062A\u0627\u0644\u0648\u0646\u064A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sagrada_Fam%C3%ADlia",
    unescoUrl: "https://whc.unesco.org/en/list/320/"
  }),
  makeWorldLoc({
    id: "loc-stonehenge",
    slug: "stonehenge",
    code: "EUR-008",
    name: "Stonehenge",
    trName: "Stonehenge",
    arName: "\u0633\u062A\u0648\u0646\u0647\u0646\u062C",
    city: "Wiltshire",
    region: "Europe",
    country: "United Kingdom",
    lat: 51.1789,
    lng: -1.8262,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Neolithic / Bronze Age",
    dateText: "c. 3000\u20132000 BCE",
    startYear: -3e3,
    endYear: -2e3,
    desc: "Prehistoric ring of standing sarsen trilithons and Welsh bluestones aligned with the summer and winter solstice sunrise axes.",
    trDesc: "G\xFCnd\xF6n\xFCm\xFC eksenlerine g\xF6re hizalanm\u0131\u015F tarih\xF6ncesi dikili ta\u015F \xE7emberidir.",
    arDesc: "\u062F\u0627\u0626\u0631\u0629 \u062D\u062C\u0631\u064A\u0629 \u0645\u0646 \u0639\u0635\u0648\u0631 \u0645\u0627 \u0642\u0628\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u062A\u0635\u0637\u0641 \u0645\u0639 \u0634\u0631\u0648\u0642 \u0627\u0644\u0634\u0645\u0633 \u0641\u064A \u0627\u0644\u0627\u0646\u0642\u0644\u0627\u0628 \u0627\u0644\u0635\u064A\u0641\u064A \u0648\u0627\u0644\u0634\u062A\u0648\u064A.",
    sig: "Iconic European megalithic monument reflecting prehistoric astronomical knowledge.",
    trSig: "Tarih\xF6ncesi astronomi ve m\xFChendislik bilgisinin en tan\u0131nm\u0131\u015F megalit an\u0131t\u0131d\u0131r.",
    arSig: "\u0623\u0628\u0631\u0632 \u0646\u0635\u0628 \u0635\u062E\u0631\u064A \u0645\u064A\u063A\u0627\u0644\u064A\u062B\u064A \u0641\u064A \u0623\u0648\u0631\u0648\u0628\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Stonehenge",
    unescoUrl: "https://whc.unesco.org/en/list/373/"
  }),
  makeWorldLoc({
    id: "loc-tower-of-london",
    slug: "tower-of-london",
    code: "EUR-009",
    name: "Tower of London",
    trName: "Londra Kulesi",
    arName: "\u0628\u0631\u062C \u0644\u0646\u062F\u0646",
    city: "London",
    region: "Europe",
    country: "United Kingdom",
    lat: 51.5081,
    lng: -0.0759,
    category: "fortress",
    periodSlug: "medieval",
    periodLabel: "Norman / Medieval",
    dateText: "1078 CE",
    startYear: 1078,
    desc: "Royal fortress on the north bank of the River Thames founded by William the Conqueror around the stone White Tower keep.",
    trDesc: "I. William taraf\u0131ndan Thames Nehri k\u0131y\u0131s\u0131nda kurulan, Beyaz Kule \xE7evresindeki kraliyet kalesidir.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0645\u0644\u0643\u064A\u0629 \u0639\u0644\u0649 \u0636\u0641\u0629 \u0646\u0647\u0631 \u0627\u0644\u062A\u0627\u064A\u0645\u0632 \u0623\u0633\u0633\u0647\u0627 \u0648\u064A\u0644\u064A\u0627\u0645 \u0627\u0644\u0641\u0627\u062A\u062D \u062D\u0648\u0644 \u0627\u0644\u0628\u0631\u062C \u0627\u0644\u0623\u0628\u064A\u0636.",
    sig: "Nearly a millennium of English royal, military, and administrative history preserved intact.",
    trSig: "\u0130ngiliz tarihinin bin y\u0131la yak\u0131n kraliyet ve savunma haf\u0131zas\u0131n\u0131 bar\u0131nd\u0131r\u0131r.",
    arSig: "\u064A\u062E\u062A\u0632\u0646 \u0642\u0631\u0627\u0628\u0629 \u0623\u0644\u0641 \u0639\u0627\u0645 \u0645\u0646 \u0627\u0644\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0645\u0644\u0643\u064A \u0648\u0627\u0644\u0639\u0633\u0643\u0631\u064A \u0641\u064A \u0625\u0646\u062C\u0644\u062A\u0631\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Tower_of_London",
    unescoUrl: "https://whc.unesco.org/en/list/488/"
  }),
  makeWorldLoc({
    id: "loc-charles-bridge",
    slug: "charles-bridge-prague",
    code: "EUR-010",
    name: "Charles Bridge",
    trName: "Karl K\xF6pr\xFCs\xFC",
    arName: "\u062C\u0633\u0631 \u062A\u0634\u0627\u0631\u0644\u0632",
    altNames: ["Karl\u016Fv most"],
    city: "Prague",
    region: "Europe",
    country: "Czechia",
    lat: 50.0865,
    lng: 14.4114,
    category: "bridge",
    periodSlug: "medieval",
    periodLabel: "Late Medieval",
    dateText: "1357\u20131402 CE",
    startYear: 1357,
    endYear: 1402,
    desc: "Stone Gothic arch bridge spanning the Vltava River, fortified by bridge towers and lined with thirty Baroque statues.",
    trDesc: "Vltava Nehri \xFCzerindeki Gotik ta\u015F k\xF6pr\xFC; kuleleri ve otuz Barok heykeliyle \xFCnl\xFCd\xFCr.",
    arDesc: "\u062C\u0633\u0631 \u062D\u062C\u0631\u064A \u0642\u0648\u0637\u064A \u064A\u0645\u062A\u062F \u0641\u0648\u0642 \u0646\u0647\u0631 \u0641\u0644\u062A\u0627\u0641\u0627 \u0648\u062A\u0632\u064A\u0646\u0647 \u062B\u0644\u0627\u062B\u0648\u0646 \u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u0627\u0631\u0648\u0643\u064A\u0629.",
    sig: "Vital medieval trade link connecting Prague Castle and the Old Town.",
    trSig: "Prag Kalesi ile Eski \u015Eehir\u2019i ba\u011Flayan orta\xE7a\u011F ticaret aks\u0131d\u0131r.",
    arSig: "\u062D\u0644\u0642\u0629 \u0648\u0635\u0644 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0628\u064A\u0646 \u0642\u0644\u0639\u0629 \u0628\u0631\u0627\u063A \u0648\u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Charles_Bridge"
  }),
  makeWorldLoc({
    id: "loc-brandenburg-gate",
    slug: "brandenburg-gate",
    code: "EUR-011",
    name: "Brandenburg Gate",
    trName: "Brandenburg Kap\u0131s\u0131",
    arName: "\u0628\u0648\u0627\u0628\u0629 \u0628\u0631\u0627\u0646\u062F\u0646\u0628\u0648\u0631\u063A",
    city: "Berlin",
    region: "Europe",
    country: "Germany",
    lat: 52.5163,
    lng: 13.3777,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "Neoclassical",
    dateText: "1788\u20131791 CE",
    startYear: 1788,
    endYear: 1791,
    desc: "18th-century neoclassical monument modeled on the Propylaea of the Acropolis and crowned by the Quadriga sculpture.",
    trDesc: "Akropolis\u2019in Propylaea yap\u0131s\u0131ndan esinlenerek in\u015Fa edilmi\u015F neoklasik zafer ve bar\u0131\u015F kap\u0131s\u0131d\u0131r.",
    arDesc: "\u0628\u0648\u0627\u0628\u0629 \u0643\u0644\u0627\u0633\u064A\u0643\u064A\u0629 \u062C\u062F\u064A\u062F\u0629 \u0645\u0646 \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062B\u0627\u0645\u0646 \u0639\u0634\u0631 \u062A\u062A\u0648\u062C\u0647\u0627 \u0639\u0631\u0628\u0629 \u0627\u0644\u0643\u0648\u0627\u062F\u0631\u064A\u063A\u0627.",
    sig: "Powerful symbol of European division during the Cold War and subsequent reunification.",
    trSig: "Avrupa\u2019n\u0131n b\xF6l\xFCnm\xFC\u015Fl\xFC\u011F\xFCn\xFCn ve yeniden birle\u015Fmesinin tarihsel simgesidir.",
    arSig: "\u0631\u0645\u0632 \u062A\u0627\u0631\u064A\u062E\u064A \u0644\u062A\u0648\u062D\u064A\u062F \u0623\u0644\u0645\u0627\u0646\u064A\u0627 \u0648\u0623\u0648\u0631\u0648\u0628\u0627.",
    wikiUrl: "https://en.wikipedia.org/wiki/Brandenburg_Gate"
  }),
  makeWorldLoc({
    id: "loc-neuschwanstein",
    slug: "neuschwanstein-castle",
    code: "EUR-012",
    name: "Neuschwanstein Castle",
    trName: "Neuschwanstein \u015Eatosu",
    arName: "\u0642\u0644\u0639\u0629 \u0646\u0648\u064A\u0634\u0641\u0627\u0646\u0634\u062A\u0627\u064A\u0646",
    city: "Schwangau",
    region: "Europe",
    country: "Germany",
    lat: 47.5576,
    lng: 10.7498,
    category: "palace",
    periodSlug: "modern",
    periodLabel: "19th-Century Historicism",
    dateText: "1869\u20131886 CE",
    startYear: 1869,
    endYear: 1886,
    desc: "Romanesque Revival hilltop palace commissioned by King Ludwig II of Bavaria above the Alpine valley.",
    trDesc: "Bavyera Kral\u0131 II. Ludwig taraf\u0131ndan Alplerde yapt\u0131r\u0131lan Romanesk Uyan\u0131\u015F tarz\u0131 \u015Fatodur.",
    arDesc: "\u0642\u0635\u0631 \u062C\u0628\u0644\u064A \u0628\u0646\u064A \u0628\u0623\u0645\u0631 \u0627\u0644\u0645\u0644\u0643 \u0644\u0648\u062F\u0641\u064A\u063A \u0627\u0644\u062B\u0627\u0646\u064A \u0641\u064A \u062C\u0628\u0627\u0644 \u0627\u0644\u0623\u0644\u0628 \u0627\u0644\u0628\u0627\u0641\u0627\u0631\u064A\u0629.",
    sig: "Defining monument of 19th-century European Romantic historicism.",
    trSig: "19. y\xFCzy\u0131l Avrupa Romantik mimarisinin en bilinen \xF6rne\u011Fidir.",
    arSig: "\u0645\u0639\u0644\u0645 \u0628\u0627\u0631\u0632 \u0644\u0644\u062D\u0631\u0643\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u0633\u064A\u0629 \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u0641\u064A \u0627\u0644\u0642\u0631\u0646 \u0627\u0644\u062A\u0627\u0633\u0639 \u0639\u0634\u0631.",
    wikiUrl: "https://en.wikipedia.org/wiki/Neuschwanstein_Castle"
  }),
  // ─── MIDDLE EAST & NORTH AFRICA ──────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-giza-pyramids",
    slug: "great-pyramids-of-giza",
    code: "MENA-001",
    name: "Great Pyramids of Giza",
    trName: "Gize Piramitleri",
    arName: "\u0623\u0647\u0631\u0627\u0645\u0627\u062A \u0627\u0644\u062C\u064A\u0632\u0629",
    altNames: ["Pyramid of Khufu", "Great Pyramid", "Giza Necropolis"],
    city: "Giza",
    region: "Middle East & North Africa",
    country: "Egypt",
    lat: 29.9792,
    lng: 31.1342,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "Old Kingdom Egypt",
    dateText: "c. 2600\u20132500 BCE",
    startYear: -2600,
    endYear: -2500,
    desc: "Fourth Dynasty royal funerary complex of Khufu, Khafre, and Menkaure alongside the Great Sphinx on the limestone plateau west of the Nile.",
    trDesc: "Nil\u2019in bat\u0131s\u0131nda Keops, Kefren ve Mikerinos piramitleri ile B\xFCy\xFCk Sfenks\u2019ten olu\u015Fan IV. Hanedan nekropol\xFCd\xFCr.",
    arDesc: "\u0645\u062C\u0645\u0639 \u062C\u0646\u0627\u0626\u0632\u064A \u0645\u0644\u0643\u064A \u0645\u0646 \u0627\u0644\u0623\u0633\u0631\u0629 \u0627\u0644\u0631\u0627\u0628\u0639\u0629 \u064A\u0636\u0645 \u0623\u0647\u0631\u0627\u0645\u0627\u062A \u062E\u0648\u0641\u0648 \u0648\u062E\u0641\u0631\u0639 \u0648\u0645\u0646\u0642\u0631\u0639 \u0648\u0623\u0628\u0648 \u0627\u0644\u0647\u0648\u0644.",
    sig: "Oldest of the Seven Wonders of the Ancient World and largely intact for over 4,500 years.",
    trSig: "Antik D\xFCnyan\u0131n Yedi Harikas\u0131\u2019ndan g\xFCn\xFCm\xFCze ula\u015Fan tek yap\u0131d\u0131r.",
    arSig: "\u0627\u0644\u0623\u062B\u0631 \u0627\u0644\u0648\u062D\u064A\u062F \u0627\u0644\u0628\u0627\u0642\u064A \u0645\u0646 \u0639\u062C\u0627\u0626\u0628 \u0627\u0644\u062F\u0646\u064A\u0627 \u0627\u0644\u0633\u0628\u0639 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    thumb: "/src/assets/images/great_pyramids_giza_1797665102243.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Giza_pyramid_complex",
    unescoUrl: "https://whc.unesco.org/en/list/86/"
  }),
  makeWorldLoc({
    id: "loc-karnak",
    slug: "karnak-temple",
    code: "MENA-002",
    name: "Karnak Temple Complex",
    trName: "Karnak Tap\u0131na\u011F\u0131",
    arName: "\u0645\u0639\u0628\u062F \u0627\u0644\u0643\u0631\u0646\u0643",
    city: "Luxor",
    region: "Middle East & North Africa",
    country: "Egypt",
    lat: 25.7188,
    lng: 32.6573,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "New Kingdom Egypt",
    dateText: "c. 2055 BCE \u2013 100 CE",
    startYear: -2055,
    endYear: 100,
    desc: "Vast network of pylons, obelisks, sanctuaries, and the Great Hypostyle Hall with 134 massive sandstone columns.",
    trDesc: "134 dev s\xFCtunlu B\xFCy\xFCk Hipostil Salonu, dikilita\u015Flar\u0131 ve pilonlar\u0131yla antik M\u0131s\u0131r\u2019\u0131n en b\xFCy\xFCk tap\u0131nak alan\u0131d\u0131r.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u062C\u0645\u0639 \u0645\u0639\u0627\u0628\u062F \u0641\u064A \u0645\u0635\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0648\u064A\u0636\u0645 \u0628\u0647\u0648 \u0627\u0644\u0623\u0639\u0645\u062F\u0629 \u0627\u0644\u0639\u0638\u064A\u0645 \u0630\u0648 134 \u0639\u0645\u0648\u062F\u0627\u064B.",
    sig: "Built continuously over two millennia as the primary religious center of ancient Thebes.",
    trSig: "\u0130ki bin y\u0131l boyunca b\xFCy\xFCyen antik Teb\u2019in ba\u015F dini merkeziydi.",
    arSig: "\u0628\u064F\u0646\u064A \u0648\u062A\u0648\u0633\u0639 \u0639\u0644\u0649 \u0645\u062F\u0649 \u0623\u0644\u0641\u064A \u0639\u0627\u0645 \u0643\u0645\u0631\u0643\u0632 \u062F\u064A\u0646\u064A \u0631\u0626\u064A\u0633\u064A \u0644\u0637\u064A\u0628\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Karnak",
    unescoUrl: "https://whc.unesco.org/en/list/87/"
  }),
  makeWorldLoc({
    id: "loc-petra",
    slug: "petra-al-khazneh",
    code: "MENA-003",
    name: "Petra (Al-Khazneh)",
    trName: "Petra Antik Kenti",
    arName: "\u0627\u0644\u0628\u062A\u0631\u0627\u0621 (\u0627\u0644\u062E\u0632\u0646\u0629)",
    altNames: ["The Treasury", "Rose City", "Al-Khazneh"],
    city: "Ma\u2019an",
    region: "Middle East & North Africa",
    country: "Jordan",
    lat: 30.3285,
    lng: 35.4444,
    category: "archaeological-site",
    periodSlug: "classical",
    periodLabel: "Nabataean Kingdom",
    dateText: "c. 1st century CE",
    startYear: -100,
    endYear: 100,
    desc: "Nabataean capital carved directly into rose-red sandstone cliffs, entered through the narrow Siq gorge and fronted by Al-Khazneh.",
    trDesc: "Nebatiler taraf\u0131ndan pembe kumta\u015F\u0131 kayal\u0131klara oyulmu\u015F, Siq kanyonunun ucundaki El-Hazne cephesiyle \xFCnl\xFC antik ba\u015Fkenttir.",
    arDesc: "\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0623\u0646\u0628\u0627\u0637 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0635\u062E\u0631 \u0627\u0644\u0648\u0631\u062F\u064A \u0648\u062A\u0634\u062A\u0647\u0631 \u0628\u0648\u0627\u062C\u0647\u0629 \u0627\u0644\u062E\u0632\u0646\u0629 \u0641\u064A \u0646\u0647\u0627\u064A\u0629 \u0627\u0644\u0633\u064A\u0642.",
    sig: "Masterpiece of rock-cut Hellenistic-Nabataean masonry and desert water-harvesting engineering.",
    trSig: "Kaya oymac\u0131l\u0131\u011F\u0131 ve \xE7\xF6l su m\xFChendisli\u011Finin ola\u011Fan\xFCst\xFC bir \xF6rne\u011Fidir.",
    arSig: "\u062A\u062D\u0641\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0646\u0628\u0637\u064A\u0629 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0635\u062E\u0631 \u0648\u0647\u0646\u062F\u0633\u0629 \u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u0635\u062D\u0631\u0627\u0648\u064A\u0629.",
    thumb: "/src/assets/images/petra_treasury_jordan_1797665102804.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Petra",
    unescoUrl: "https://whc.unesco.org/en/list/326/"
  }),
  makeWorldLoc({
    id: "loc-dome-of-the-rock",
    slug: "dome-of-the-rock",
    code: "MENA-004",
    name: "Dome of the Rock",
    trName: "Kubbet\xFC\u2019s-Sahre",
    arName: "\u0642\u0628\u0629 \u0627\u0644\u0635\u062E\u0631\u0629",
    city: "Jerusalem",
    region: "Middle East & North Africa",
    country: "Jerusalem",
    lat: 31.7781,
    lng: 35.2354,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Umayyad Era",
    dateText: "691\u2013692 CE",
    startYear: 691,
    endYear: 692,
    desc: "Octagonal Umayyad shrine clad in geometric mosaics and topped by a gilded dome, inspired by Byzantine centrally planned sanctuaries.",
    trDesc: "Emevi Halifesi Abd\xFClmelik taraf\u0131ndan 691 y\u0131l\u0131nda yapt\u0131r\u0131lan sekizgen planl\u0131 ve alt\u0131n kubbeli yap\u0131d\u0131r.",
    arDesc: "\u0628\u0646\u0627\u0621 \u0623\u0645\u0648\u064A \u0645\u062B\u0645\u0646 \u0627\u0644\u0623\u0636\u0644\u0627\u0639 \u062A\u0639\u0644\u0648\u0647 \u0642\u0628\u0629 \u0630\u0647\u0628\u064A\u0629\u060C \u064A\u064F\u0639\u062F \u0645\u0646 \u0623\u0642\u062F\u0645 \u0627\u0644\u0635\u0631\u0648\u062D \u0627\u0644\u0625\u0633\u0644\u0627\u0645\u064A\u0629 \u0627\u0644\u0642\u0627\u0626\u0645\u0629.",
    sig: "Oldest extant monumental work of Islamic architecture.",
    trSig: "G\xFCn\xFCm\xFCze ula\u015Fan en eski an\u0131tsal \u0130slam mimarisi eseridir.",
    arSig: "\u0623\u0642\u062F\u0645 \u0645\u0639\u0644\u0645 \u0645\u0639\u0645\u0627\u0631\u064A \u0625\u0633\u0644\u0627\u0645\u064A \u0642\u0627\u0626\u0645 \u062D\u062A\u0649 \u0627\u0644\u064A\u0648\u0645.",
    wikiUrl: "https://en.wikipedia.org/wiki/Dome_of_the_Rock"
  }),
  makeWorldLoc({
    id: "loc-baalbek",
    slug: "baalbek-temple",
    code: "MENA-005",
    name: "Temple Complex of Baalbek",
    trName: "Baalbek Tap\u0131naklar\u0131",
    arName: "\u0645\u0639\u0627\u0628\u062F \u0628\u0639\u0644\u0628\u0643",
    historicalNames: ["Heliopolis"],
    city: "Baalbek",
    region: "Middle East & North Africa",
    country: "Lebanon",
    lat: 34.0069,
    lng: 36.2038,
    category: "archaeological-site",
    periodSlug: "roman",
    periodLabel: "Roman Empire",
    dateText: "1st\u20133rd century CE",
    startYear: 1,
    endYear: 250,
    desc: "Colossal Roman sanctuaries of Jupiter and Bacchus incorporating some of the largest carved monolith stone blocks in antiquity.",
    trDesc: "Antik \xE7a\u011F\u0131n en b\xFCy\xFCk yekpare ta\u015F bloklar\u0131n\u0131 bar\u0131nd\u0131ran J\xFCpiter ve Bak\xFCs tap\u0131nak kompleksidir.",
    arDesc: "\u0645\u0639\u0627\u0628\u062F \u062C\u0648\u0628\u064A\u062A\u0631 \u0648\u0628\u0627\u062E\u0648\u0633 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0636\u0645 \u0623\u0636\u062E\u0645 \u0627\u0644\u0643\u062A\u0644 \u0627\u0644\u062D\u062C\u0631\u064A\u0629 \u0627\u0644\u0645\u0646\u062D\u0648\u062A\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0648\u0631 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    sig: "Peak scale of imperial Roman sanctuary engineering in the eastern Mediterranean.",
    trSig: "Do\u011Fu Akdeniz\u2019deki Roma tap\u0131nak mimarisinin en b\xFCy\xFCk \xF6l\xE7ekli \xF6rne\u011Fidir.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u0639\u0627\u0628\u062F \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u0631\u0648\u0645\u0627\u0646\u064A\u0629 \u0641\u064A \u0634\u0631\u0642 \u0627\u0644\u0645\u062A\u0648\u0633\u0637.",
    wikiUrl: "https://en.wikipedia.org/wiki/Baalbek",
    unescoUrl: "https://whc.unesco.org/en/list/294/"
  }),
  makeWorldLoc({
    id: "loc-persepolis",
    slug: "persepolis",
    code: "MENA-006",
    name: "Persepolis",
    trName: "Persepolis",
    arName: "\u0628\u0631\u0633\u0628\u0648\u0644\u064A\u0633 (\u062A\u062E\u062A \u062C\u0645\u0634\u064A\u062F)",
    city: "Marvdasht",
    region: "Middle East & North Africa",
    country: "Iran",
    lat: 29.9352,
    lng: 52.8916,
    category: "palace",
    periodSlug: "ancient",
    periodLabel: "Achaemenid Empire",
    dateText: "c. 515\u2013330 BCE",
    startYear: -515,
    endYear: -330,
    desc: "Ceremonial capital of Darius I and Xerxes, terraced with monumental staircases, winged bulls, and bas-relief processions.",
    trDesc: "I. Darius taraf\u0131ndan kurulan Ahameni\u015F \u0130mparatorlu\u011Fu\u2019nun t\xF6rensel ba\u015Fkenti ve kabartmal\u0131 saray teras\u0131d\u0131r.",
    arDesc: "\u0627\u0644\u0639\u0627\u0635\u0645\u0629 \u0627\u0644\u0627\u062D\u062A\u0641\u0627\u0644\u064A\u0629 \u0644\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u0623\u062E\u0645\u064A\u0646\u064A\u0629 \u0627\u0644\u062A\u064A \u062A\u0634\u062A\u0647\u0631 \u0628\u0646\u0642\u0648\u0634\u0647\u0627 \u0627\u0644\u0628\u0627\u0631\u0632\u0629 \u0648\u062F\u0631\u062C\u0627\u062A\u0647\u0627 \u0627\u0644\u062D\u062C\u0631\u064A\u0629.",
    sig: "Unparalleled visual archive of ancient Near Eastern diplomacy and craftsmanship.",
    trSig: "Antik Yak\u0131n Do\u011Fu diplomasisi ve ta\u015F i\u015F\xE7ili\u011Finin e\u015Fsiz g\xF6rsel ar\u015Fividir.",
    arSig: "\u0623\u0631\u0634\u064A\u0641 \u0628\u0635\u0631\u064A \u0641\u0631\u064A\u062F \u0644\u0644\u0641\u0646 \u0648\u0627\u0644\u062F\u0628\u0644\u0648\u0645\u0627\u0633\u064A\u0629 \u0641\u064A \u0627\u0644\u0634\u0631\u0642 \u0627\u0644\u0623\u062F\u0646\u0649 \u0627\u0644\u0642\u062F\u064A\u0645.",
    wikiUrl: "https://en.wikipedia.org/wiki/Persepolis",
    unescoUrl: "https://whc.unesco.org/en/list/114/"
  }),
  makeWorldLoc({
    id: "loc-kairouan",
    slug: "great-mosque-of-kairouan",
    code: "MENA-007",
    name: "Great Mosque of Kairouan",
    trName: "Kayrevan Ulu Camii",
    arName: "\u062C\u0627\u0645\u0639 \u0627\u0644\u0642\u064A\u0631\u0648\u0627\u0646 \u0627\u0644\u0643\u0628\u064A\u0631",
    city: "Kairouan",
    region: "Middle East & North Africa",
    country: "Tunisia",
    lat: 35.6815,
    lng: 10.1038,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Aghlabid Era",
    dateText: "670 / 836 CE",
    startYear: 670,
    endYear: 836,
    desc: "Fortress-like North African congregational mosque featuring a massive square minaret and over 400 antique columns.",
    trDesc: "Kuzey Afrika\u2019n\u0131n en eski camilerinden biri olup kare minaresi ve y\xFCzlerce antik s\xFCtunuyla \xFCnl\xFCd\xFCr.",
    arDesc: "\u0645\u0646 \u0623\u0642\u062F\u0645 \u0648\u0623\u0639\u0638\u0645 \u0627\u0644\u0645\u0633\u0627\u062C\u062F \u0641\u064A \u0634\u0645\u0627\u0644 \u0625\u0641\u0631\u064A\u0642\u064A\u0627 \u0628\u0645\u0626\u0630\u0646\u062A\u0647 \u0627\u0644\u0645\u0631\u0628\u0639\u0629 \u0648\u0623\u0643\u062B\u0631 \u0645\u0646 400 \u0639\u0645\u0648\u062F.",
    sig: "Architectural prototype for mosque design across the Maghreb and Al-Andalus.",
    trSig: "Ma\u011Frip ve End\xFCl\xFCs cami mimarisinin temel prototipi kabul edilir.",
    arSig: "\u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0627\u0644\u0623\u0633\u0627\u0633\u064A \u0644\u0645\u0633\u0627\u062C\u062F \u0627\u0644\u0645\u063A\u0631\u0628 \u0648\u0627\u0644\u0623\u0646\u062F\u0644\u0633.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Mosque_of_Kairouan",
    unescoUrl: "https://whc.unesco.org/en/list/499/"
  }),
  makeWorldLoc({
    id: "loc-ait-benhaddou",
    slug: "ait-benhaddou",
    code: "MENA-008",
    name: "Ksar of A\xEFt Benhaddou",
    trName: "A\xEFt Benhaddou Kasbah\u0131",
    arName: "\u0642\u0635\u0631 \u0622\u064A\u062A \u0628\u0646 \u062D\u062F\u0648",
    city: "Ouarzazate",
    region: "Middle East & North Africa",
    country: "Morocco",
    lat: 31.047,
    lng: -7.1319,
    category: "fortress",
    periodSlug: "medieval",
    periodLabel: "Trans-Saharan Caravan Era",
    dateText: "c. 11th\u201317th century CE",
    startYear: 1050,
    desc: "Fortified earthen-clay village (ksar) rising above the Ounila River along the historic caravan route between the Sahara and Marrakech.",
    trDesc: "Sahra ile Marake\u015F aras\u0131ndaki kervan yolu \xFCzerinde kerpi\xE7ten in\u015Fa edilmi\u015F m\xFCstahkem kasaba.",
    arDesc: "\u0642\u0631\u064A\u0629 \u0645\u062D\u0635\u0646\u0629 \u0645\u0628\u0646\u064A\u0629 \u0628\u0627\u0644\u0637\u064A\u0646 \u0627\u0644\u0645\u062F\u0643\u0648\u0643 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u0627\u0644\u0642\u0648\u0627\u0641\u0644 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A \u0646\u062D\u0648 \u0645\u0631\u0627\u0643\u0634.",
    sig: "Exemplary southern Moroccan earthen architecture adapted to arid climates.",
    trSig: "G\xFCney Fas toprak mimarisinin en iyi korunmu\u015F \xF6rneklerindendir.",
    arSig: "\u0646\u0645\u0648\u0630\u062C \u0641\u0631\u064A\u062F \u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0637\u064A\u0646 \u0641\u064A \u062C\u0646\u0648\u0628 \u0627\u0644\u0645\u063A\u0631\u0628.",
    wikiUrl: "https://en.wikipedia.org/wiki/A%C3%AFt_Benhaddou",
    unescoUrl: "https://whc.unesco.org/en/list/444/"
  }),
  // ─── ASIA & PACIFIC ──────────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-taj-mahal",
    slug: "taj-mahal",
    code: "ASIA-001",
    name: "Taj Mahal",
    trName: "Tac Mahal",
    arName: "\u062A\u0627\u062C \u0645\u062D\u0644",
    city: "Agra",
    region: "Asia & Pacific",
    country: "India",
    lat: 27.1751,
    lng: 78.0421,
    category: "monument",
    periodSlug: "early-modern",
    periodLabel: "Mughal Empire",
    dateText: "1632\u20131653 CE",
    startYear: 1632,
    endYear: 1653,
    desc: "Ivory-white marble mausoleum commissioned by Emperor Shah Jahan for Mumtaz Mahal, centered in a symmetrical charbagh garden along the Yamuna River.",
    trDesc: "\u015Eah Cihan taraf\u0131ndan M\xFCmtaz Mahal i\xE7in beyaz mermerden yapt\u0131r\u0131lan simetrik t\xFCrbe ve bah\xE7e kompleksidir.",
    arDesc: "\u0636\u0631\u064A\u062D \u0645\u0646 \u0627\u0644\u0631\u062E\u0627\u0645 \u0627\u0644\u0623\u0628\u064A\u0636 \u0628\u0646\u0627\u0647 \u0627\u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631 \u0634\u0627\u0647 \u062C\u0647\u0627\u0646 \u0648\u0633\u0637 \u062D\u062F\u064A\u0642\u0629 \u0645\u062A\u0646\u0627\u0638\u0631\u0629 \u0639\u0644\u0649 \u0646\u0647\u0631 \u064A\u0627\u0645\u0648\u0646\u0627.",
    sig: "Pinnacle of Mughal architecture synthesizing Persian, Islamic, and Indian craft traditions.",
    trSig: "Bab\xFCr mimarisinin ve mermer kakma sanat\u0131n\u0131n en y\xFCksek \xF6rne\u011Fidir.",
    arSig: "\u0642\u0645\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0645\u063A\u0648\u0644\u064A\u0629 \u0627\u0644\u0647\u0646\u062F\u064A\u0629 \u0648\u062A\u0646\u0627\u0638\u0631\u0647\u0627 \u0627\u0644\u0647\u0646\u062F\u0633\u064A.",
    thumb: "/src/assets/images/taj_mahal_india_1797665103996.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Taj_Mahal",
    unescoUrl: "https://whc.unesco.org/en/list/252/"
  }),
  makeWorldLoc({
    id: "loc-red-fort",
    slug: "red-fort-delhi",
    code: "ASIA-002",
    name: "Red Fort (Lal Qila)",
    trName: "K\u0131z\u0131l Kale (Delhi)",
    arName: "\u0627\u0644\u0642\u0644\u0639\u0629 \u0627\u0644\u062D\u0645\u0631\u0627\u0621 (\u062F\u0644\u0647\u064A)",
    city: "New Delhi",
    region: "Asia & Pacific",
    country: "India",
    lat: 28.6562,
    lng: 77.241,
    category: "fortress",
    periodSlug: "early-modern",
    periodLabel: "Mughal Empire",
    dateText: "1639\u20131648 CE",
    startYear: 1639,
    endYear: 1648,
    desc: "Red sandstone citadel serving as the main residence of the Mughal emperors in Shahjahanabad.",
    trDesc: "\u015Eah Cihan d\xF6neminde k\u0131z\u0131l kumta\u015F\u0131ndan in\u015Fa edilen Bab\xFCr imparatorluk kalesidir.",
    arDesc: "\u062D\u0635\u0646 \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0631\u0645\u0644\u064A \u0627\u0644\u0623\u062D\u0645\u0631 \u0634\u0643\u0651\u0644 \u0645\u0642\u0631 \u0627\u0644\u0623\u0628\u0627\u0637\u0631\u0629 \u0627\u0644\u0645\u063A\u0648\u0644 \u0641\u064A \u062F\u0644\u0647\u064A.",
    sig: "Centerpiece of Mughal court architecture and modern Indian civic heritage.",
    trSig: "Bab\xFCr saray d\xFCzeninin ve Hindistan ba\u011F\u0131ms\u0131zl\u0131k tarihinin simgesidir.",
    arSig: "\u0645\u062D\u0648\u0631 \u0645\u0647\u0645 \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u0646\u062F \u0627\u0644\u0645\u0639\u0645\u0627\u0631\u064A \u0648\u0627\u0644\u062D\u062F\u064A\u062B.",
    wikiUrl: "https://en.wikipedia.org/wiki/Red_Fort",
    unescoUrl: "https://whc.unesco.org/en/list/231/"
  }),
  makeWorldLoc({
    id: "loc-angkor-wat",
    slug: "angkor-wat",
    code: "ASIA-003",
    name: "Angkor Wat",
    trName: "Angkor Vat",
    arName: "\u0623\u0646\u063A\u0643\u0648\u0631 \u0648\u0627\u062A",
    city: "Siem Reap",
    region: "Asia & Pacific",
    country: "Cambodia",
    lat: 13.4125,
    lng: 103.867,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Khmer Empire",
    dateText: "Early 12th century CE",
    startYear: 1113,
    endYear: 1150,
    desc: "World\u2019s largest religious monument by land area, surrounded by a 190-metre-wide moat and carved bas-relief galleries.",
    trDesc: "190 metre geni\u015Fli\u011Finde hendekle \xE7evrili, d\xFCnyan\u0131n y\xFCz\xF6l\xE7\xFCm\xFC bak\u0131m\u0131ndan en b\xFCy\xFCk dini an\u0131t\u0131d\u0131r.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0646\u0635\u0628 \u062F\u064A\u0646\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0645\u0646 \u062D\u064A\u062B \u0627\u0644\u0645\u0633\u0627\u062D\u0629\u060C \u062A\u062D\u064A\u0637 \u0628\u0647 \u0642\u0646\u0627\u0629 \u0645\u0627\u0626\u064A\u0629 \u0648\u0627\u0633\u0639\u0629.",
    sig: "Architectural zenith of the Khmer Empire symbolizing Mount Meru.",
    trSig: "Khmer \u0130mparatorlu\u011Fu\u2019nun mimari ve hidrolik m\xFChendisli\u011Finin zirvesidir.",
    arSig: "\u0630\u0631\u0648\u0629 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0648\u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0645\u0627\u0626\u064A\u0629 \u0644\u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u0627\u0644\u062E\u0645\u064A\u0631.",
    wikiUrl: "https://en.wikipedia.org/wiki/Angkor_Wat",
    unescoUrl: "https://whc.unesco.org/en/list/668/"
  }),
  makeWorldLoc({
    id: "loc-great-wall",
    slug: "great-wall-mutianyu",
    code: "ASIA-004",
    name: "Great Wall of China (Mutianyu)",
    trName: "\xC7in Seddi (Mutianyu)",
    arName: "\u0633\u0648\u0631 \u0627\u0644\u0635\u064A\u0646 \u0627\u0644\u0639\u0638\u064A\u0645",
    city: "Beijing",
    region: "Asia & Pacific",
    country: "China",
    lat: 40.4319,
    lng: 116.5704,
    category: "city-wall",
    periodSlug: "early-modern",
    periodLabel: "Ming Dynasty",
    dateText: "14th\u201317th century CE",
    startYear: 1368,
    endYear: 1644,
    desc: "Granite-reinforced mountain ridge fortifications with closely spaced watchtowers guarding the northern approaches to Beijing.",
    trDesc: "Pekin\u2019in kuzey da\u011F s\u0131rtlar\u0131n\u0131 koruyan g\xF6zetleme kuleli g\xF6rkemli Ming d\xF6nemi sur hatt\u0131d\u0131r.",
    arDesc: "\u062A\u062D\u0635\u064A\u0646\u0627\u062A \u062C\u0628\u0644\u064A\u0629 \u0645\u0646 \u0627\u0644\u062C\u0631\u0627\u0646\u064A\u062A \u0648\u0623\u0628\u0631\u0627\u062C \u0645\u0631\u0627\u0642\u0628\u0629 \u062A\u062D\u0645\u064A \u0627\u0644\u0645\u0645\u0631\u0627\u062A \u0627\u0644\u0634\u0645\u0627\u0644\u064A\u0629 \u0644\u0628\u0643\u064A\u0646.",
    sig: "Part of the longest defensive fortification system ever built.",
    trSig: "\u0130nsanl\u0131k tarihinin en uzun savunma duvar\u0131 sisteminin en iyi korunmu\u015F b\xF6l\xFCmlerindendir.",
    arSig: "\u062C\u0632\u0621 \u0645\u0646 \u0623\u0637\u0648\u0644 \u0645\u0646\u0638\u0648\u0645\u0629 \u062F\u0641\u0627\u0639\u064A\u0629 \u0628\u0646\u0627\u0647\u0627 \u0627\u0644\u0625\u0646\u0633\u0627\u0646.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Wall_of_China",
    unescoUrl: "https://whc.unesco.org/en/list/438/"
  }),
  makeWorldLoc({
    id: "loc-forbidden-city",
    slug: "forbidden-city",
    code: "ASIA-005",
    name: "Forbidden City",
    trName: "Yasak \u015Eehir",
    arName: "\u0627\u0644\u0645\u062F\u064A\u0646\u0629 \u0627\u0644\u0645\u062D\u0631\u0645\u0629",
    city: "Beijing",
    region: "Asia & Pacific",
    country: "China",
    lat: 39.9163,
    lng: 116.3972,
    category: "palace",
    periodSlug: "early-modern",
    periodLabel: "Ming & Qing Dynasties",
    dateText: "1406\u20131420 CE",
    startYear: 1406,
    endYear: 1420,
    desc: "Imperial palace complex of nearly 980 timber-framed buildings aligned along Beijing\u2019s north\u2013south ceremonial axis.",
    trDesc: "Ming ve Qing hanedanlar\u0131na ev sahipli\u011Fi yapm\u0131\u015F, yakla\u015F\u0131k 980 ah\u015Fap yap\u0131l\u0131k imparatorluk saray\u0131d\u0131r.",
    arDesc: "\u0645\u062C\u0645\u0639 \u0642\u0635\u0648\u0631 \u0625\u0645\u0628\u0631\u0627\u0637\u0648\u0631\u064A\u0629 \u064A\u0636\u0645 \u0646\u062D\u0648 980 \u0645\u0628\u0646\u0649 \u062E\u0634\u0628\u064A\u0627\u064B \u0639\u0644\u0649 \u0627\u0644\u0645\u062D\u0648\u0631 \u0627\u0644\u0645\u0631\u0643\u0632\u064A \u0644\u0628\u0643\u064A\u0646.",
    sig: "Largest preserved collection of ancient wooden structures in the world.",
    trSig: "D\xFCnyan\u0131n en b\xFCy\xFCk korunmu\u015F antik ah\u015Fap saray kompleksidir.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u062C\u0645\u0648\u0639\u0629 \u0645\u062D\u0641\u0648\u0638\u0629 \u0645\u0646 \u0627\u0644\u0645\u0628\u0627\u0646\u064A \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629 \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645.",
    wikiUrl: "https://en.wikipedia.org/wiki/Forbidden_City",
    unescoUrl: "https://whc.unesco.org/en/list/439/"
  }),
  makeWorldLoc({
    id: "loc-kyoto-temples",
    slug: "historic-kyoto-pagoda",
    code: "ASIA-006",
    name: "Historic Monuments of Kyoto",
    trName: "Kyoto Tarihi Tap\u0131naklar\u0131",
    arName: "\u0645\u0639\u0627\u0628\u062F \u0643\u064A\u0648\u062A\u0648 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A\u0629",
    altNames: ["Kiyomizu-dera", "To-ji", "Kinkaku-ji"],
    city: "Kyoto",
    region: "Asia & Pacific",
    country: "Japan",
    lat: 34.9949,
    lng: 135.785,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Heian to Edo Era",
    dateText: "8th\u201317th century CE",
    startYear: 794,
    endYear: 1633,
    desc: "Cluster of wooden pagodas, serene moss gardens, and hillside shrines preserving a millennium of Japanese carpentry and landscape art.",
    trDesc: "Bin y\u0131ll\u0131k Japon ah\u015Fap i\u015F\xE7ili\u011Fini ve bah\xE7e sanat\u0131n\u0131 koruyan pagoda ve tap\u0131nak toplulu\u011Fudur.",
    arDesc: "\u0645\u062C\u0645\u0648\u0639\u0629 \u0645\u0646 \u0627\u0644\u0628\u0627\u063A\u0648\u062F\u0627\u062A \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0648\u0627\u0644\u062D\u062F\u0627\u0626\u0642 \u0627\u0644\u0647\u0627\u062F\u0626\u0629 \u0627\u0644\u062A\u064A \u062A\u062D\u0641\u0638 \u0623\u0644\u0641 \u0639\u0627\u0645 \u0645\u0646 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u064A\u0627\u0628\u0627\u0646\u064A\u0629.",
    sig: "Benchmark of seismic-resilient traditional wooden architecture and garden harmony.",
    trSig: "Depreme dayan\u0131kl\u0131 geleneksel Japon ah\u015Fap mimarisinin en se\xE7kin \xF6rnekleridir.",
    arSig: "\u0645\u0639\u064A\u0627\u0631 \u0641\u0631\u064A\u062F \u0644\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u062E\u0634\u0628\u064A\u0629 \u0627\u0644\u064A\u0627\u0628\u0627\u0646\u064A\u0629 \u0627\u0644\u0645\u0642\u0627\u0648\u0645\u0629 \u0644\u0644\u0632\u0644\u0627\u0632\u0644.",
    thumb: "/src/assets/images/fushimi_inari_kyoto_1797665103471.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Historic_Monuments_of_Ancient_Kyoto",
    unescoUrl: "https://whc.unesco.org/en/list/688/"
  }),
  makeWorldLoc({
    id: "loc-sensoji",
    slug: "sensoji-temple-tokyo",
    code: "ASIA-007",
    name: "Sens\u014D-ji Temple",
    trName: "Sens\u014D-ji Tap\u0131na\u011F\u0131",
    arName: "\u0645\u0639\u0628\u062F \u0633\u064A\u0646\u0633\u0648-\u062C\u064A",
    city: "Tokyo",
    region: "Asia & Pacific",
    country: "Japan",
    lat: 35.7148,
    lng: 139.7967,
    category: "monument",
    periodSlug: "early-modern",
    periodLabel: "Asuka / Edo Era",
    dateText: "645 CE (rebuilt 1958)",
    startYear: 645,
    desc: "Tokyo\u2019s oldest Buddhist temple complex in Asakusa, approached through the iconic Kaminarimon gate and Nakamise craft arcade.",
    trDesc: "Tokyo\u2019nun en eski Budist tap\u0131na\u011F\u0131; Kaminarimon kap\u0131s\u0131 ve be\u015F katl\u0131 pagodas\u0131yla \xFCnl\xFCd\xFCr.",
    arDesc: "\u0623\u0642\u062F\u0645 \u0645\u0639\u0628\u062F \u0628\u0648\u0630\u064A \u0641\u064A \u0637\u0648\u0643\u064A\u0648 \u0648\u064A\u0642\u0639 \u0641\u064A \u062D\u064A \u0623\u0633\u0627\u0643\u0648\u0633\u0627 \u0627\u0644\u062A\u0627\u0631\u064A\u062E\u064A.",
    sig: "Enduring cultural anchor of old Edo (Shitamachi) urban life.",
    trSig: "Eski Edo kent k\xFClt\xFCr\xFCn\xFCn g\xFCn\xFCm\xFCzde ya\u015Fayan en g\xFC\xE7l\xFC merkezidir.",
    arSig: "\u0645\u0631\u0643\u0632 \u062B\u0642\u0627\u0641\u064A \u062D\u064A \u0644\u0625\u0631\u062B \u0645\u062F\u064A\u0646\u0629 \u0625\u064A\u062F\u0648 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sens%C5%8D-ji"
  }),
  makeWorldLoc({
    id: "loc-borobudur",
    slug: "borobudur",
    code: "ASIA-008",
    name: "Borobudur Temple",
    trName: "Borobudur Tap\u0131na\u011F\u0131",
    arName: "\u0645\u0639\u0628\u062F \u0628\u0648\u0631\u0648\u0628\u0648\u062F\u0648\u0631",
    city: "Magelang",
    region: "Asia & Pacific",
    country: "Indonesia",
    lat: -7.6079,
    lng: 110.2038,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Sailendra Dynasty",
    dateText: "c. 750\u2013850 CE",
    startYear: 750,
    endYear: 850,
    desc: "Stepped volcanic-stone Mahayana Buddhist mandala rising across nine stacked platforms crowned by 72 perforated stupas.",
    trDesc: "Volkanik ta\u015Flardan \xF6r\xFClm\xFC\u015F dokuz katmanl\u0131 ve 72 stupal\u0131 d\xFCnyan\u0131n en b\xFCy\xFCk Budist tap\u0131na\u011F\u0131d\u0131r.",
    arDesc: "\u0623\u0643\u0628\u0631 \u0645\u0639\u0628\u062F \u0628\u0648\u0630\u064A \u0641\u064A \u0627\u0644\u0639\u0627\u0644\u0645 \u0645\u0628\u0646\u064A \u0645\u0646 \u0627\u0644\u062D\u062C\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0639\u0644\u0649 \u062A\u0633\u0639 \u0645\u0646\u0635\u0627\u062A \u0645\u062A\u062F\u0631\u062C\u0629.",
    sig: "World\u2019s largest single Buddhist temple complex with over 2,600 relief panels.",
    trSig: "2.600\u2019den fazla kabartma paneliyle e\u015Fsiz bir ta\u015F mandala yap\u0131s\u0131d\u0131r.",
    arSig: "\u064A\u0636\u0645 \u0623\u0643\u062B\u0631 \u0645\u0646 2600 \u0644\u0648\u062D\u0629 \u062D\u062C\u0631\u064A\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u062F\u0642\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Borobudur",
    unescoUrl: "https://whc.unesco.org/en/list/592/"
  }),
  makeWorldLoc({
    id: "loc-samarkand-registan",
    slug: "registan-samarkand",
    code: "ASIA-009",
    name: "Registan of Samarkand",
    trName: "Semerkant Registan Meydan\u0131",
    arName: "\u0645\u064A\u062F\u0627\u0646 \u0631\u064A\u062C\u0633\u062A\u0627\u0646 (\u0633\u0645\u0631\u0642\u0646\u062F)",
    city: "Samarkand",
    region: "Asia & Pacific",
    country: "Uzbekistan",
    lat: 39.6548,
    lng: 66.9756,
    category: "monument",
    periodSlug: "medieval",
    periodLabel: "Timurid Renaissance",
    dateText: "1417\u20131660 CE",
    startYear: 1417,
    endYear: 1660,
    desc: "Monumental Silk Road public square framed on three sides by the glazed cobalt-tiled madrasas of Ulugh Beg, Sher-Dor, and Tilya-Kori.",
    trDesc: "Ulu\u011F Bey, \u015Eirdar ve Tilla Kari medreseleriyle \xE7evrili \u0130pek Yolu\u2019nun en g\xF6rkemli meydan\u0131d\u0131r.",
    arDesc: "\u0633\u0627\u062D\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0639\u0644\u0649 \u0637\u0631\u064A\u0642 \u0627\u0644\u062D\u0631\u064A\u0631 \u062A\u062D\u064A\u0637 \u0628\u0647\u0627 \u062B\u0644\u0627\u062B \u0645\u062F\u0627\u0631\u0633 \u062A\u064A\u0645\u0648\u0631\u064A\u0629 \u0645\u0632\u062F\u0627\u0646\u0629 \u0628\u0627\u0644\u0641\u0633\u064A\u0641\u0633\u0627\u0621 \u0627\u0644\u0632\u0631\u0642\u0627\u0621.",
    sig: "Defining urban ensemble of the Timurid Renaissance and Central Asian astronomy.",
    trSig: "Timurlu R\xF6nesans\u0131n\u0131n ve Orta Asya bilim miras\u0131n\u0131n simge meydan\u0131d\u0131r.",
    arSig: "\u0623\u0628\u0631\u0632 \u0645\u0639\u0627\u0644\u0645 \u0627\u0644\u0646\u0647\u0636\u0629 \u0627\u0644\u062A\u064A\u0645\u0648\u0631\u064A\u0629 \u0648\u062A\u0627\u0631\u064A\u062E \u0639\u0644\u0645 \u0627\u0644\u0641\u0644\u0643 \u0641\u064A \u0622\u0633\u064A\u0627 \u0627\u0644\u0648\u0633\u0637\u0649.",
    wikiUrl: "https://en.wikipedia.org/wiki/Registan",
    unescoUrl: "https://whc.unesco.org/en/list/603/"
  }),
  makeWorldLoc({
    id: "loc-sigiriya",
    slug: "sigiriya",
    code: "ASIA-010",
    name: "Sigiriya Rock Fortress",
    trName: "Sigiriya Kaya Kalesi",
    arName: "\u0642\u0644\u0639\u0629 \u0635\u062E\u0631\u0629 \u0633\u064A\u062C\u064A\u0631\u064A\u0627",
    city: "Dambulla",
    region: "Asia & Pacific",
    country: "Sri Lanka",
    lat: 7.957,
    lng: 80.7603,
    category: "fortress",
    periodSlug: "ancient",
    periodLabel: "Anuradhapura Kingdom",
    dateText: "477\u2013495 CE",
    startYear: 477,
    endYear: 495,
    desc: "Ancient palace citadel perched atop a 180-metre granite column surrounded by terraced hydraulic water gardens.",
    trDesc: "180 metrelik granit kaya zirvesine kurulmu\u015F antik saray ve terasl\u0131 su bah\xE7eleri kompleksidir.",
    arDesc: "\u0642\u0635\u0631 \u0648\u062D\u0635\u0646 \u0623\u062B\u0631\u064A \u0641\u0648\u0642 \u0639\u0645\u0648\u062F \u062C\u0631\u0627\u0646\u064A\u062A\u064A \u0628\u0627\u0631\u062A\u0641\u0627\u0639 180 \u0645\u062A\u0631\u0627\u064B \u062A\u062D\u064A\u0637 \u0628\u0647 \u062D\u062F\u0627\u0626\u0642 \u0645\u0627\u0626\u064A\u0629 \u0645\u062A\u062F\u0631\u062C\u0629.",
    sig: "Extraordinary integration of urban planning, fresco painting, and ancient hydraulics.",
    trSig: "\u015Eehir planlama, duvar resmi ve hidrolik m\xFChendisli\u011Fin \xE7arp\u0131c\u0131 birle\u015Fimidir.",
    arSig: "\u062A\u0643\u0627\u0645\u0644 \u0627\u0633\u062A\u062B\u0646\u0627\u0626\u064A \u0628\u064A\u0646 \u0627\u0644\u062A\u062E\u0637\u064A\u0637 \u0627\u0644\u062D\u0636\u0631\u064A \u0648\u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u0645\u0627\u0626\u064A\u0629 \u0627\u0644\u0642\u062F\u064A\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sigiriya",
    unescoUrl: "https://whc.unesco.org/en/list/202/"
  }),
  makeWorldLoc({
    id: "loc-sydney-opera",
    slug: "sydney-opera-house",
    code: "ASIA-011",
    name: "Sydney Opera House",
    trName: "Sidney Opera Binas\u0131",
    arName: "\u062F\u0627\u0631 \u0623\u0648\u0628\u0631\u0627 \u0633\u064A\u062F\u0646\u064A",
    city: "Sydney",
    region: "Asia & Pacific",
    country: "Australia",
    lat: -33.8568,
    lng: 151.2153,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "20th-Century Modernism",
    dateText: "1959\u20131973 CE",
    startYear: 1959,
    endYear: 1973,
    desc: "Sculptural precast-concrete shell complex on Bennelong Point conceived by Danish architect J\xF8rn Utzon.",
    trDesc: "Danimarkal\u0131 mimar J\xF8rn Utzon taraf\u0131ndan tasarlanan yelken bi\xE7imli beton kabuk mimarisi ba\u015Fyap\u0131t\u0131d\u0131r.",
    arDesc: "\u062A\u062D\u0641\u0629 \u0645\u0639\u0645\u0627\u0631\u064A\u0629 \u062D\u062F\u064A\u062B\u0629 \u0628\u0623\u0635\u062F\u0627\u0641\u0647\u0627 \u0627\u0644\u062E\u0631\u0633\u0627\u0646\u064A\u0629 \u0627\u0644\u0645\u0635\u0645\u0645\u0629 \u0639\u0644\u0649 \u064A\u062F \u064A\u0648\u0631\u0646 \u0623\u0648\u062A\u0632\u0648\u0646.",
    sig: "One of the youngest sites on the UNESCO World Heritage List and a triumph of geometric engineering.",
    trSig: "20. y\xFCzy\u0131l\u0131n en yenilik\xE7i m\xFChendislik ve performans sanatlar\u0131 yap\u0131s\u0131d\u0131r.",
    arSig: "\u0645\u0646 \u0623\u062D\u062F\u062B \u0627\u0644\u0645\u0648\u0627\u0642\u0639 \u0627\u0644\u0645\u0633\u062C\u0644\u0629 \u0641\u064A \u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u0639\u0627\u0644\u0645\u064A \u0648\u0623\u0643\u062B\u0631\u0647\u0627 \u0627\u0628\u062A\u0643\u0627\u0631\u0627\u064B \u0647\u0646\u062F\u0633\u064A\u0627\u064B.",
    wikiUrl: "https://en.wikipedia.org/wiki/Sydney_Opera_House",
    unescoUrl: "https://whc.unesco.org/en/list/166/"
  }),
  makeWorldLoc({
    id: "loc-uluru",
    slug: "uluru-kata-tjuta",
    code: "ASIA-012",
    name: "Uluru (Ayers Rock)",
    trName: "Uluru (Ayers Kayas\u0131)",
    arName: "\u0623\u0648\u0644\u0648\u0631\u0648",
    city: "Northern Territory",
    region: "Asia & Pacific",
    country: "Australia",
    lat: -25.3444,
    lng: 131.0369,
    category: "monument",
    periodSlug: "ancient",
    periodLabel: "Indigenous Heritage",
    dateText: "Continuous living heritage",
    startYear: -3e3,
    desc: "Sacred sandstone monolith rising 348 metres in central Australia, holding tens of thousands of years of Anangu cultural significance and rock art.",
    trDesc: "Avustralya\u2019n\u0131n merkezinde y\xFCkselen, Anangu halk\u0131 i\xE7in kutsal kaya sanat\u0131 ve k\xFClt\xFCrel peyzaj alan\u0131d\u0131r.",
    arDesc: "\u0635\u062E\u0631\u0629 \u0631\u0645\u0644\u064A\u0629 \u0645\u0642\u062F\u0633\u0629 \u0641\u064A \u0648\u0633\u0637 \u0623\u0633\u062A\u0631\u0627\u0644\u064A\u0627 \u062A\u062D\u0645\u0644 \u0622\u0644\u0627\u0641 \u0627\u0644\u0633\u0646\u064A\u0646 \u0645\u0646 \u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u062B\u0642\u0627\u0641\u064A \u0644\u0644\u0633\u0643\u0627\u0646 \u0627\u0644\u0623\u0635\u0644\u064A\u064A\u0646.",
    sig: "Dual natural and cultural World Heritage site co-managed with traditional Anangu custodians.",
    trSig: "Hem do\u011Fal hem k\xFClt\xFCrel miras olarak Anangu koruyucular\u0131yla birlikte y\xF6netilmektedir.",
    arSig: "\u0645\u0648\u0642\u0639 \u062A\u0631\u0627\u062B \u0639\u0627\u0644\u0645\u064A \u0637\u0628\u064A\u0639\u064A \u0648\u062B\u0642\u0627\u0641\u064A \u0645\u0632\u062F\u0648\u062C.",
    wikiUrl: "https://en.wikipedia.org/wiki/Uluru",
    unescoUrl: "https://whc.unesco.org/en/list/447/"
  }),
  // ─── SUB-SAHARAN AFRICA ──────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-great-zimbabwe",
    slug: "great-zimbabwe",
    code: "AFR-001",
    name: "Great Zimbabwe Ruins",
    trName: "B\xFCy\xFCk Zimbabve Harabeleri",
    arName: "\u0623\u0637\u0644\u0627\u0644 \u0632\u064A\u0645\u0628\u0627\u0628\u0648\u064A \u0627\u0644\u0639\u0638\u0645\u0649",
    city: "Masvingo",
    region: "Sub-Saharan Africa",
    country: "Zimbabwe",
    lat: -20.2674,
    lng: 30.9338,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Kingdom of Zimbabwe",
    dateText: "11th\u201315th century CE",
    startYear: 1050,
    endYear: 1450,
    desc: "Dry-stone granite capital spanning 722 hectares, famed for the curved Great Enclosure walls built entirely without mortar.",
    trDesc: "Har\xE7s\u0131z granit duvar i\u015F\xE7ili\u011Fiyle in\u015Fa edilmi\u015F orta\xE7a\u011F G\xFCney Afrika krall\u0131k ba\u015Fkentidir.",
    arDesc: "\u0639\u0627\u0635\u0645\u0629 \u0623\u062B\u0631\u064A\u0629 \u0645\u0628\u0646\u064A\u0629 \u0645\u0646 \u0627\u0644\u062C\u0631\u0627\u0646\u064A\u062A \u0628\u062F\u0648\u0646 \u0645\u0644\u0627\u0637 \u0648\u062A\u062A\u0645\u064A\u0632 \u0628\u0623\u0633\u0648\u0627\u0631\u0647\u0627 \u0627\u0644\u0645\u0646\u062D\u0646\u064A\u0629 \u0627\u0644\u0636\u062E\u0645\u0629.",
    sig: "Largest ancient stone structure in sub-Saharan Africa south of the Nile Valley.",
    trSig: "Sahra Alt\u0131 Afrika\u2019n\u0131n en b\xFCy\xFCk antik ta\u015F yap\u0131 toplulu\u011Fudur.",
    arSig: "\u0623\u0643\u0628\u0631 \u0645\u0646\u0634\u0623\u0629 \u062D\u062C\u0631\u064A\u0629 \u0642\u062F\u064A\u0645\u0629 \u0641\u064A \u062C\u0646\u0648\u0628 \u0627\u0644\u0635\u062D\u0631\u0627\u0621 \u0627\u0644\u0643\u0628\u0631\u0649.",
    wikiUrl: "https://en.wikipedia.org/wiki/Great_Zimbabwe",
    unescoUrl: "https://whc.unesco.org/en/list/364/"
  }),
  makeWorldLoc({
    id: "loc-lalibela",
    slug: "lalibela-churches",
    code: "AFR-002",
    name: "Rock-Hewn Churches of Lalibela",
    trName: "Lalibela Kaya Kiliseleri",
    arName: "\u0643\u0646\u0627\u0626\u0633 \u0644\u0627\u0644\u064A\u0628\u064A\u0644\u0627 \u0627\u0644\u0635\u062E\u0631\u064A\u0629",
    city: "Lalibela",
    region: "Sub-Saharan Africa",
    country: "Ethiopia",
    lat: 12.0319,
    lng: 39.0413,
    category: "church",
    periodSlug: "medieval",
    periodLabel: "Zagwe Dynasty",
    dateText: "12th\u201313th century CE",
    startYear: 1180,
    endYear: 1220,
    desc: "Eleven monolithic churches carved straight down into volcanic tuff rock, including the cruciform Bete Giyorgis.",
    trDesc: "Volkanik t\xFCf kayas\u0131na a\u015Fa\u011F\u0131 do\u011Fru oyulmu\u015F on bir yekpare kiliseden olu\u015Fan kutsal komplekstir.",
    arDesc: "\u0625\u062D\u062F\u0649 \u0639\u0634\u0631\u0629 \u0643\u0646\u064A\u0633\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0628\u0627\u0644\u0643\u0627\u0645\u0644 \u062F\u0627\u062E\u0644 \u0627\u0644\u0635\u062E\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0641\u064A \u0645\u0631\u062A\u0641\u0639\u0627\u062A \u0625\u062B\u064A\u0648\u0628\u064A\u0627.",
    sig: "Active living pilgrimage complex showcasing extraordinary subtractive rock engineering.",
    trSig: "G\xFCn\xFCm\xFCzde de kullan\u0131lan ola\u011Fan\xFCst\xFC bir kaya oymac\u0131l\u0131\u011F\u0131 m\xFChendisli\u011Fi \xF6rne\u011Fidir.",
    arSig: "\u0645\u0639\u0644\u0645 \u062D\u064A \u064A\u0628\u0631\u0647\u0646 \u0639\u0644\u0649 \u0628\u0631\u0627\u0639\u0629 \u0627\u0633\u062A\u062B\u0646\u0627\u0626\u064A\u0629 \u0641\u064A \u0627\u0644\u0646\u062D\u062A \u0627\u0644\u0635\u062E\u0631\u064A.",
    wikiUrl: "https://en.wikipedia.org/wiki/Rock-Hewn_Churches,_Lalibela",
    unescoUrl: "https://whc.unesco.org/en/list/18/"
  }),
  makeWorldLoc({
    id: "loc-timbuktu",
    slug: "djinguereber-mosque-timbuktu",
    code: "AFR-003",
    name: "Djinguereber Mosque",
    trName: "Djinguereber Camii (Timbuktu)",
    arName: "\u0645\u0633\u062C\u062F \u062C\u0646\u063A\u0631\u064A\u0628\u064A\u0631 (\u062A\u0645\u0628\u0643\u062A\u0648)",
    city: "Timbuktu",
    region: "Sub-Saharan Africa",
    country: "Mali",
    lat: 16.77,
    lng: -3.01,
    category: "mosque",
    periodSlug: "medieval",
    periodLabel: "Mali Empire",
    dateText: "1327 CE",
    startYear: 1327,
    desc: "Earth-and-timber Sudano-Sahelian mosque commissioned by Mansa Musa, integral to Timbuktu\u2019s golden age of manuscript scholarship.",
    trDesc: "Mali \u0130mparatoru Mansa Musa d\xF6neminde in\u015Fa edilen, Timbuktu\u2019nun el yazmas\u0131 ve ilim gelene\u011Finin kalbi camidir.",
    arDesc: "\u0645\u0633\u062C\u062F \u0645\u0646 \u0627\u0644\u0637\u064A\u0646 \u0648\u0627\u0644\u062E\u0634\u0628 \u0628\u0646\u0627\u0647 \u0645\u0627\u0646\u0633\u0627 \u0645\u0648\u0633\u0649\u060C \u0648\u0643\u0627\u0646 \u0631\u0643\u064A\u0632\u0629 \u0641\u064A \u0627\u0644\u0639\u0635\u0631 \u0627\u0644\u0630\u0647\u0628\u064A \u0644\u0645\u062E\u0637\u0648\u0637\u0627\u062A \u062A\u0645\u0628\u0643\u062A\u0648.",
    sig: "Cornerstone of West African learning and Sudano-Sahelian earthen masonry.",
    trSig: "Bat\u0131 Afrika ilim tarihinin ve Sahel kerpi\xE7 mimarisinin simgesidir.",
    arSig: "\u0631\u0643\u0646 \u0623\u0633\u0627\u0633\u064A \u0641\u064A \u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0639\u0644\u0645 \u0627\u0644\u0625\u0641\u0631\u064A\u0642\u064A \u0648\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0633\u0627\u062D\u0644.",
    wikiUrl: "https://en.wikipedia.org/wiki/Djinguereber_Mosque",
    unescoUrl: "https://whc.unesco.org/en/list/119/"
  }),
  makeWorldLoc({
    id: "loc-goree-island",
    slug: "goree-island",
    code: "AFR-004",
    name: "Island of Gor\xE9e",
    trName: "Gor\xE9e Adas\u0131",
    arName: "\u062C\u0632\u064A\u0631\u0629 \u063A\u0648\u0631\u064A\u0647",
    city: "Dakar",
    region: "Sub-Saharan Africa",
    country: "Senegal",
    lat: 14.6672,
    lng: -17.3983,
    category: "monument",
    periodSlug: "early-modern",
    periodLabel: "Atlantic History",
    dateText: "16th\u201319th century CE",
    startYear: 1536,
    desc: "Historic Atlantic island preserving stark architectural memory of the transatlantic slave trade and West African coastal heritage.",
    trDesc: "Atlantik k\xF6le ticaretinin ac\u0131 tarihini ve Bat\u0131 Afrika k\u0131y\u0131 miras\u0131n\u0131 belgeleyen tarihi adad\u0131r.",
    arDesc: "\u062C\u0632\u064A\u0631\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u062A\u0648\u062B\u0642 \u0630\u0627\u0643\u0631\u0629 \u062A\u062C\u0627\u0631\u0629 \u0627\u0644\u0631\u0642\u064A\u0642 \u0639\u0628\u0631 \u0627\u0644\u0623\u0637\u0644\u0633\u064A \u0648\u0627\u0644\u062A\u0631\u0627\u062B \u0627\u0644\u0633\u0627\u062D\u0644\u064A \u0644\u063A\u0631\u0628 \u0625\u0641\u0631\u064A\u0642\u064A\u0627.",
    sig: "UNESCO-designated memorial site fostering global historical reflection and reconciliation.",
    trSig: "UNESCO taraf\u0131ndan evrensel haf\u0131za ve y\xFCzle\u015Fme mek\xE2n\u0131 olarak korunmaktad\u0131r.",
    arSig: "\u0645\u0648\u0642\u0639 \u0630\u0627\u0643\u0631\u0629 \u0639\u0627\u0644\u0645\u064A \u0645\u0639\u062A\u0631\u0641 \u0628\u0647 \u0645\u0646 \u0627\u0644\u064A\u0648\u0646\u0633\u0643\u0648.",
    wikiUrl: "https://en.wikipedia.org/wiki/Gor%C3%A9e",
    unescoUrl: "https://whc.unesco.org/en/list/26/"
  }),
  // ─── AMERICAS ────────────────────────────────────────────────────────────────
  makeWorldLoc({
    id: "loc-machu-picchu",
    slug: "machu-picchu",
    code: "AMR-001",
    name: "Machu Picchu",
    trName: "Machu Picchu",
    arName: "\u0645\u0627\u062A\u0634\u0648 \u0628\u064A\u062A\u0634\u0648",
    city: "Cusco Region",
    region: "Americas",
    country: "Peru",
    lat: -13.1631,
    lng: -72.545,
    elevationM: 2430,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Inca Empire",
    dateText: "c. 1450 CE",
    startYear: 1450,
    endYear: 1470,
    desc: "High-Andean Inca citadel perched 2,430 metres above sea level with precision ashlar granite terraces, astronomical Intihuatana stone, and spring channels.",
    trDesc: "And Da\u011Flar\u0131\u2019nda 2.430 metre y\xFCkseklikte, har\xE7s\u0131z granit teraslar\u0131 ve Intihuatana g\xF6zlem ta\u015F\u0131yla \xFCnl\xFC \u0130nka kalesidir.",
    arDesc: "\u0642\u0644\u0639\u0629 \u0625\u0646\u0643\u0627 \u0645\u0631\u062A\u0641\u0639\u0629 \u0639\u0644\u0649 \u062C\u0628\u0627\u0644 \u0627\u0644\u0623\u0646\u062F\u064A\u0632 \u0628\u0645\u062F\u0631\u062C\u0627\u062A\u0647\u0627 \u0627\u0644\u062D\u062C\u0631\u064A\u0629 \u0627\u0644\u062F\u0642\u064A\u0642\u0629 \u0648\u0646\u0638\u0627\u0645 \u0642\u0646\u0648\u0627\u062A \u0627\u0644\u0645\u064A\u0627\u0647 \u0627\u0644\u062C\u0628\u0644\u064A\u0629.",
    sig: "Defining testament to Inca alpine engineering and ecological terrace agriculture.",
    trSig: "\u0130nka da\u011F m\xFChendisli\u011Finin ve teras tar\u0131m\u0131n\u0131n en etkileyici \xF6rne\u011Fidir.",
    arSig: "\u0634\u0627\u0647\u062F \u0641\u0631\u064A\u062F \u0639\u0644\u0649 \u0628\u0631\u0627\u0639\u0629 \u0627\u0644\u0625\u0646\u0643\u0627 \u0641\u064A \u0627\u0644\u0647\u0646\u062F\u0633\u0629 \u0627\u0644\u062C\u0628\u0644\u064A\u0629 \u0648\u0627\u0644\u0645\u062F\u0631\u062C\u0627\u062A \u0627\u0644\u0632\u0631\u0627\u0639\u064A\u0629.",
    thumb: "/src/assets/images/machu_picchu_peru_1797665102555.jpg",
    wikiUrl: "https://en.wikipedia.org/wiki/Machu_Picchu",
    unescoUrl: "https://whc.unesco.org/en/list/274/"
  }),
  makeWorldLoc({
    id: "loc-chichen-itza",
    slug: "chichen-itza",
    code: "AMR-002",
    name: "Chich\xE9n Itz\xE1 (El Castillo)",
    trName: "Chich\xE9n Itz\xE1",
    arName: "\u062A\u0634\u064A\u062A\u0634\u0646 \u0625\u064A\u062A\u0632\u0627",
    city: "Yucat\xE1n",
    region: "Americas",
    country: "Mexico",
    lat: 20.6843,
    lng: -88.5678,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Maya Civilization",
    dateText: "c. 600\u20131200 CE",
    startYear: 600,
    endYear: 1200,
    desc: "Pre-Columbian Maya city dominated by the Temple of Kukulc\xE1n step pyramid, whose 365 steps align with solar equinox shadow projections.",
    trDesc: "365 basamakl\u0131 Kukulkan Piramidi ile Maya astronomi bilgisini sergileyen antik kenttir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u0645\u0627\u064A\u0627 \u0639\u0631\u064A\u0642\u0629 \u064A\u0628\u0631\u0632 \u0641\u064A\u0647\u0627 \u0647\u0631\u0645 \u0643\u0648\u0643\u0648\u0644\u0643\u0627\u0646 \u0627\u0644\u0630\u064A \u064A\u062A\u0646\u0627\u063A\u0645 \u0645\u0639 \u0627\u0644\u0627\u0639\u062A\u062F\u0627\u0644\u064A\u0646 \u0627\u0644\u0634\u0645\u0633\u064A\u064A\u0646.",
    sig: "Fuses Maya and Toltec architectural styles with extraordinary acoustic and solar precision.",
    trSig: "Maya ve Toltek mimarisini akustik ve g\xFCne\u015F astronomisiyle birle\u015Ftirir.",
    arSig: "\u062A\u062C\u0645\u0639 \u0628\u064A\u0646 \u0627\u0644\u0639\u0645\u0627\u0631\u0629 \u0627\u0644\u0645\u0627\u064A\u0627\u0648\u064A\u0629 \u0648\u0627\u0644\u0641\u0644\u0643 \u0627\u0644\u0634\u0645\u0633\u064A \u0628\u062F\u0642\u0629 \u0644\u0627\u0641\u062A\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Chichen_Itza",
    unescoUrl: "https://whc.unesco.org/en/list/483/"
  }),
  makeWorldLoc({
    id: "loc-teotihuacan",
    slug: "teotihuacan",
    code: "AMR-003",
    name: "Teotihuac\xE1n",
    trName: "Teotihuac\xE1n Piramitleri",
    arName: "\u062A\u064A\u0648\u062A\u064A\u0647\u0648\u0627\u0643\u0627\u0646",
    city: "State of Mexico",
    region: "Americas",
    country: "Mexico",
    lat: 19.6925,
    lng: -98.8438,
    category: "archaeological-site",
    periodSlug: "ancient",
    periodLabel: "Mesoamerican Classic",
    dateText: "c. 100 BCE \u2013 550 CE",
    startYear: -100,
    endYear: 550,
    desc: "Monumental pre-Aztec urban grid centered on the Avenue of the Dead and the towering Pyramids of the Sun and Moon.",
    trDesc: "G\xFCne\u015F ve Ay Piramitleri ile \xD6l\xFCler Yolu ekseninde kurulu devasa antik Mesoamerika kentidir.",
    arDesc: "\u0645\u062F\u064A\u0646\u0629 \u062A\u0627\u0631\u064A\u062E\u064A\u0629 \u0636\u062E\u0645\u0629 \u062A\u0636\u0645 \u0647\u0631\u0645\u064A \u0627\u0644\u0634\u0645\u0633 \u0648\u0627\u0644\u0642\u0645\u0631 \u0648\u0634\u0627\u0631\u0639 \u0627\u0644\u0623\u0645\u0648\u0627\u062A.",
    sig: "Once among the largest cities in the ancient world, housing over 100,000 residents.",
    trSig: "Antik d\xFCnyada 100.000\u2019i a\u015Fan n\xFCfusuyla en b\xFCy\xFCk metropollerden biriydi.",
    arSig: "\u0643\u0627\u0646\u062A \u0645\u0646 \u0623\u0643\u0628\u0631 \u0645\u062F\u0646 \u0627\u0644\u0639\u0627\u0644\u0645 \u0627\u0644\u0642\u062F\u064A\u0645 \u0628\u0623\u0643\u062B\u0631 \u0645\u0646 100 \u0623\u0644\u0641 \u0646\u0633\u0645\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Teotihuacan",
    unescoUrl: "https://whc.unesco.org/en/list/414/"
  }),
  makeWorldLoc({
    id: "loc-statue-of-liberty",
    slug: "statue-of-liberty",
    code: "AMR-004",
    name: "Statue of Liberty",
    trName: "\xD6zg\xFCrl\xFCk Heykeli",
    arName: "\u062A\u0645\u062B\u0627\u0644 \u0627\u0644\u062D\u0631\u064A\u0629",
    city: "New York City",
    region: "Americas",
    country: "United States",
    lat: 40.6892,
    lng: -74.0445,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "19th-Century Monumental",
    dateText: "1886 CE",
    startYear: 1886,
    desc: "Copper neoclassical sculpture designed by Fr\xE9d\xE9ric Auguste Bartholdi with an internal iron armature engineered by Gustave Eiffel.",
    trDesc: "Fr\xE9d\xE9ric Auguste Bartholdi tasar\u0131m\u0131, i\xE7 demir iskeleti Gustave Eiffel taraf\u0131ndan yap\u0131lan bak\u0131r an\u0131t heykeldir.",
    arDesc: "\u062A\u0645\u062B\u0627\u0644 \u0646\u062D\u0627\u0633\u064A \u0643\u0644\u0627\u0633\u064A\u0643\u064A \u0635\u0645\u0645\u0647 \u0628\u0627\u0631\u062A\u0648\u0644\u062F\u064A \u0648\u0647\u0646\u062F\u0633 \u0647\u064A\u0643\u0644\u0647 \u0627\u0644\u062F\u0627\u062E\u0644\u064A \u063A\u0648\u0633\u062A\u0627\u0641 \u0625\u064A\u0641\u0644.",
    sig: "Global emblem of civic liberty and historic gateway for millions of immigrants.",
    trSig: "\xD6zg\xFCrl\xFCk ve g\xF6\xE7 tarihinin k\xFCresel sembol\xFCd\xFCr.",
    arSig: "\u0631\u0645\u0632 \u0639\u0627\u0644\u0645\u064A \u0644\u0644\u062D\u0631\u064A\u0629 \u0648\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u0647\u062C\u0631\u0629 \u0625\u0644\u0649 \u0646\u064A\u0648\u064A\u0648\u0631\u0643.",
    wikiUrl: "https://en.wikipedia.org/wiki/Statue_of_Liberty",
    unescoUrl: "https://whc.unesco.org/en/list/307/"
  }),
  makeWorldLoc({
    id: "loc-christ-redeemer",
    slug: "christ-the-redeemer",
    code: "AMR-005",
    name: "Christ the Redeemer",
    trName: "Kurtar\u0131c\u0131 \u0130sa Heykeli",
    arName: "\u062A\u0645\u062B\u0627\u0644 \u0627\u0644\u0645\u0633\u064A\u062D \u0627\u0644\u0641\u0627\u062F\u064A",
    city: "Rio de Janeiro",
    region: "Americas",
    country: "Brazil",
    lat: -22.9519,
    lng: -43.2105,
    elevationM: 710,
    category: "monument",
    periodSlug: "modern",
    periodLabel: "Art Deco Era",
    dateText: "1922\u20131931 CE",
    startYear: 1922,
    endYear: 1931,
    desc: "30-metre reinforced-concrete and soapstone Art Deco statue crowning Mount Corcovado above Guanabara Bay.",
    trDesc: "Corcovado Da\u011F\u0131 zirvesinde Rio de Janeiro ve Guanabara K\xF6rfezi\u2019ne bakan 30 metrelik Art Deco an\u0131tt\u0131r.",
    arDesc: "\u062A\u0645\u062B\u0627\u0644 \u0622\u0631\u062A \u062F\u064A\u0643\u0648 \u0628\u0627\u0631\u062A\u0641\u0627\u0639 30 \u0645\u062A\u0631\u0627\u064B \u064A\u062A\u0631\u0628\u0639 \u0641\u0648\u0642 \u062C\u0628\u0644 \u0643\u0648\u0631\u0643\u0648\u0641\u0627\u062F\u0648 \u0627\u0644\u0645\u0637\u0644 \u0639\u0644\u0649 \u062E\u0644\u064A\u062C \u0631\u064A\u0648.",
    sig: "Iconic engineering feat of early 20th-century reinforced concrete sculpture.",
    trSig: "Erken 20. y\xFCzy\u0131l betonarme heykel m\xFChendisli\u011Finin simgesel eseridir.",
    arSig: "\u0625\u0646\u062C\u0627\u0632 \u0647\u0646\u062F\u0633\u064A \u0628\u0627\u0631\u0632 \u0641\u064A \u0627\u0644\u0646\u062D\u062A \u0628\u0627\u0644\u062E\u0631\u0633\u0627\u0646\u0629 \u0627\u0644\u0645\u0633\u0644\u062D\u0629.",
    wikiUrl: "https://en.wikipedia.org/wiki/Christ_the_Redeemer_(statue)"
  }),
  makeWorldLoc({
    id: "loc-rapa-nui",
    slug: "rapa-nui-moai",
    code: "AMR-006",
    name: "Rapa Nui (Easter Island Moai)",
    trName: "Paskalya Adas\u0131 Moai Heykelleri",
    arName: "\u062A\u0645\u0627\u062B\u064A\u0644 \u0645\u0648\u0627\u064A (\u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0641\u0635\u062D)",
    city: "Rapa Nui",
    region: "Americas",
    country: "Chile",
    lat: -27.1127,
    lng: -109.3497,
    category: "archaeological-site",
    periodSlug: "medieval",
    periodLabel: "Polynesian Heritage",
    dateText: "c. 1250\u20131500 CE",
    startYear: 1250,
    endYear: 1500,
    desc: "Monolithic human figures carved from volcanic tuff by the Rapa Nui people and positioned atop ceremonial ahu stone platforms.",
    trDesc: "Rapa Nui halk\u0131 taraf\u0131ndan volkanik t\xFCften yontulmu\u015F an\u0131tsal Moai heykelleri ve t\xF6ren platformlar\u0131d\u0131r.",
    arDesc: "\u062A\u0645\u0627\u062B\u064A\u0644 \u0628\u0634\u0631\u064A\u0629 \u0639\u0645\u0644\u0627\u0642\u0629 \u0645\u0646\u062D\u0648\u062A\u0629 \u0645\u0646 \u0627\u0644\u0635\u062E\u0631 \u0627\u0644\u0628\u0631\u0643\u0627\u0646\u064A \u0639\u0644\u0649 \u0645\u0646\u0635\u0627\u062A \u0637\u0642\u0633\u064A\u0629 \u0641\u064A \u062C\u0632\u064A\u0631\u0629 \u0627\u0644\u0641\u0635\u062D.",
    sig: "Unique Polynesian cultural landscape isolated in the southeastern Pacific Ocean.",
    trSig: "G\xFCneydo\u011Fu Pasifik\u2019teki e\u015Fsiz Polinezya k\xFClt\xFCrel peyzaj\u0131d\u0131r.",
    arSig: "\u0645\u0634\u0647\u062F \u062B\u0642\u0627\u0641\u064A \u0628\u0648\u0644\u064A\u0646\u064A\u0632\u064A \u0641\u0631\u064A\u062F \u0641\u064A \u062C\u0646\u0648\u0628 \u0634\u0631\u0642 \u0627\u0644\u0645\u062D\u064A\u0637 \u0627\u0644\u0647\u0627\u062F\u0626.",
    wikiUrl: "https://en.wikipedia.org/wiki/Rapa_Nui_National_Park",
    unescoUrl: "https://whc.unesco.org/en/list/715/"
  })
];
function makeWorldCam(input) {
  return {
    id: input.id,
    locationId: input.locationId,
    name: input.name,
    publisher: input.publisher,
    publisherWebsite: input.publisherWebsite,
    category: input.category,
    latitude: input.lat,
    longitude: input.lng,
    viewerPageUrl: input.viewerPageUrl,
    streamUrl: input.streamUrl ?? null,
    streamType: input.streamType ?? "IFRAME",
    embeddable: input.embeddable ?? true,
    accessConditions: input.accessConditions ?? "Publicly listed landmark webcam stream. Built-in sandboxed viewer with official page fallback.",
    license: "Publisher public viewing terms",
    coverage: input.coverage,
    authorizationState: "AUTHORIZED",
    lastKnownStatus: "AVAILABLE",
    active: true,
    verificationNotes: "Global landmark webcam directory entry; sandboxed iframe or archival daylight view.",
    verifiedBy: "seed-curator",
    lastVerifiedAt: "2026-12-18T10:00:00Z",
    lastCheckedAt: "2026-12-18T10:00:00Z"
  };
}
var WORLD_SEED_CAMERAS = [
  makeWorldCam({
    id: "cam-rome-colosseum",
    locationId: "loc-colosseum",
    name: "Rome \u2014 Colosseum Panoramic Live Cam",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 41.8908,
    lng: 12.4926,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/colosseo.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/colosseo.html",
    coverage: "Elevated south-facing view overlooking the Roman Colosseum outer travertine arcades."
  }),
  makeWorldCam({
    id: "cam-rome-pantheon",
    locationId: "loc-pantheon-rome",
    name: "Rome \u2014 Piazza della Rotonda & Pantheon",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_SQUARE_CAMERA",
    lat: 41.8992,
    lng: 12.4768,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/pantheon.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/pantheon.html",
    coverage: "Direct view across Piazza della Rotonda toward the portico and fountain of the Pantheon."
  }),
  makeWorldCam({
    id: "cam-athens-acropolis",
    locationId: "loc-acropolis",
    name: "Athens \u2014 Acropolis & Parthenon Vista",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 37.9721,
    lng: 23.7262,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/ellada/atiki/athina/acropolis.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/ellada/atiki/athina/acropolis.html",
    coverage: "Wide daytime and illuminated night view of the Parthenon ridge above Athens."
  }),
  makeWorldCam({
    id: "cam-paris-eiffel",
    locationId: "loc-eiffel-tower",
    name: "Paris \u2014 Eiffel Tower & Seine Horizon",
    publisher: "WorldCam / Public Paris Portal",
    publisherWebsite: "https://www.paris.fr/",
    category: "PANORAMIC_SYSTEM",
    lat: 48.8591,
    lng: 2.2939,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/france/ile-de-france/paris/tour-eiffel.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/france/ile-de-france/paris/tour-eiffel.html",
    coverage: "Panoramic skyline overlooking the Champ de Mars and Eiffel Tower."
  }),
  makeWorldCam({
    id: "cam-london-thames",
    locationId: "loc-tower-of-london",
    name: "London \u2014 River Thames & Tower Bridge Approach",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "CITY_WEBCAM",
    lat: 51.5065,
    lng: -0.0754,
    viewerPageUrl: "https://www.earthcam.com/world/england/london/towerbridge/",
    streamUrl: "https://www.earthcam.com/world/england/london/towerbridge/",
    coverage: "Thames embankment facing Tower Bridge and the historic Tower of London precinct."
  }),
  makeWorldCam({
    id: "cam-prague-charles",
    locationId: "loc-charles-bridge",
    name: "Prague \u2014 Charles Bridge & Vltava River",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 50.0861,
    lng: 14.412,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/czech-republic/prague/prague/charles-bridge.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/czech-republic/prague/prague/charles-bridge.html",
    coverage: "Riverfront panorama across Charles Bridge toward Prague Castle hill."
  }),
  makeWorldCam({
    id: "cam-granada-alhambra",
    locationId: "loc-alhambra",
    name: "Granada \u2014 Alhambra & Sierra Nevada Ridge",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 37.1765,
    lng: -3.5889,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/espana/andalucia/granada/alhambra.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/espana/andalucia/granada/alhambra.html",
    coverage: "Mirador vista framing the red ramparts of the Alhambra against the Sierra Nevada."
  }),
  makeWorldCam({
    id: "cam-giza-pyramids",
    locationId: "loc-giza-pyramids",
    name: "Giza \u2014 Great Pyramids Plateau View",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "HISTORICAL_SITE_WEBCAM",
    lat: 29.9788,
    lng: 31.1362,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/egypt/giza/giza/pyramids-of-giza.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/egypt/giza/giza/pyramids-of-giza.html",
    coverage: "Desert plateau framing the Great Pyramid of Khufu and Khafre from the eastern rim."
  }),
  makeWorldCam({
    id: "cam-jerusalem-dome",
    locationId: "loc-dome-of-the-rock",
    name: "Jerusalem \u2014 Old City Skyline & Dome of the Rock",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: 31.7785,
    lng: 35.2349,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/israel/jerusalem/jerusalem/western-wall.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/israel/jerusalem/jerusalem/western-wall.html",
    coverage: "Wide Old City vantage spanning historic limestone domes and courtyards."
  }),
  makeWorldCam({
    id: "cam-tokyo-sensoji",
    locationId: "loc-sensoji",
    name: "Tokyo \u2014 Asakusa & Sens\u014D-ji District Cam",
    publisher: "YouTube Live Public Broadcast",
    publisherWebsite: "https://www.youtube.com/",
    category: "TOURISM_WEBCAM",
    lat: 35.7142,
    lng: 139.7962,
    viewerPageUrl: "https://www.youtube.com/results?search_query=asakusa+sensoji+live+cam",
    streamUrl: "https://www.youtube.com/embed/live_stream?channel=UCk0M9Q8X4Y3mH7n1qR7J5wA",
    embeddable: false,
    streamType: "EXTERNAL_LINK",
    coverage: "Historic Asakusa approach toward Kaminarimon Gate and Sens\u014D-ji pagoda."
  }),
  makeWorldCam({
    id: "cam-kyoto-city",
    locationId: "loc-kyoto-temples",
    name: "Kyoto \u2014 Higashiyama & Historic Pagoda Horizon",
    publisher: "YouTube Live / Kyoto Tourism",
    publisherWebsite: "https://kyoto.travel/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: 34.9953,
    lng: 135.7844,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/japan/kansai/kyoto/kyoto.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/japan/kansai/kyoto/kyoto.html",
    coverage: "Eastern hills vista over historic wooden roofs and temple spires of Kyoto."
  }),
  makeWorldCam({
    id: "cam-nyc-liberty",
    locationId: "loc-statue-of-liberty",
    name: "New York \u2014 Statue of Liberty & Harbor Cam",
    publisher: "EarthCam Public Portal",
    publisherWebsite: "https://www.earthcam.com/",
    category: "TOURISM_WEBCAM",
    lat: 40.6889,
    lng: -74.0439,
    viewerPageUrl: "https://www.earthcam.com/usa/newyork/statueofliberty/?cam=liberty_hd",
    streamUrl: "https://www.earthcam.com/usa/newyork/statueofliberty/?cam=liberty_hd",
    coverage: "Upper New York Bay view framing Liberty Island and the Lower Manhattan skyline."
  }),
  makeWorldCam({
    id: "cam-rio-christ",
    locationId: "loc-christ-redeemer",
    name: "Rio de Janeiro \u2014 Corcovado & Guanabara Bay",
    publisher: "SkylineWebcams",
    publisherWebsite: "https://www.skylinewebcams.com/",
    category: "PANORAMIC_SYSTEM",
    lat: -22.9514,
    lng: -43.2102,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/brasil/rio-de-janeiro/rio-de-janeiro/copacabana.html",
    coverage: "Coastal mountain panorama across Rio\u2019s shoreline toward the granite peaks."
  }),
  makeWorldCam({
    id: "cam-sydney-opera",
    locationId: "loc-sydney-opera",
    name: "Sydney \u2014 Harbour & Opera House Panorama",
    publisher: "Sydney Harbour Webcam",
    publisherWebsite: "https://www.sydney.com/",
    category: "PANORAMIC_SYSTEM",
    lat: -33.8562,
    lng: 151.2147,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/australia/new-south-wales/sydney/sydney-opera-house.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/australia/new-south-wales/sydney/sydney-opera-house.html",
    coverage: "Harbour-wide view of Bennelong Point and the concrete sail vaults of the Opera House."
  }),
  makeWorldCam({
    id: "cam-machu-picchu",
    locationId: "loc-machu-picchu",
    name: "Peru \u2014 Sacred Valley & Andes Approach",
    publisher: "SkylineWebcams / Andes Portal",
    publisherWebsite: "https://www.machupicchu.gob.pe/",
    category: "PUBLIC_LANDSCAPE_CAMERA",
    lat: -13.1628,
    lng: -72.5446,
    viewerPageUrl: "https://www.skylinewebcams.com/en/webcam/peru/cusco/cusco/plaza-de-armas.html",
    streamUrl: "https://www.skylinewebcams.com/en/webcam/peru/cusco/cusco/plaza-de-armas.html",
    coverage: "High-altitude Andean light and cloud conditions over the Cusco / Machu Picchu gateway."
  })
];

// server/lib/geo.ts
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => deg * Math.PI / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}
function normalizeTurkish(input) {
  return input.replace(/İ/g, "i").replace(/I/g, "i").replace(/ı/g, "i").replace(/ş/g, "s").replace(/Ş/g, "s").replace(/ğ/g, "g").replace(/Ğ/g, "g").replace(/ü/g, "u").replace(/Ü/g, "u").replace(/ö/g, "o").replace(/Ö/g, "o").replace(/ç/g, "c").replace(/Ç/g, "c").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function levenshtein(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = Array.from(
    { length: a.length + 1 },
    () => new Array(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i += 1) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}
function scoreTextMatch(queryRaw, candidateRaw, weight) {
  const q = normalizeTurkish(queryRaw);
  const c = normalizeTurkish(candidateRaw);
  if (!q || !c) return 0;
  if (c === q) return Math.round(100 * weight);
  if (c.startsWith(q)) return Math.round(88 * weight);
  const words = c.split(/[\s\-/,()']+/).filter(Boolean);
  if (words.some((w) => w === q)) return Math.round(82 * weight);
  if (words.some((w) => w.startsWith(q))) return Math.round(72 * weight);
  if (c.includes(q)) return Math.round(62 * weight);
  if (q.length >= 3) {
    const maxDist = q.length >= 6 ? 2 : 1;
    let best = Infinity;
    for (const w of words) {
      if (Math.abs(w.length - q.length) <= maxDist + 1) {
        const d = levenshtein(q, w);
        if (d < best) best = d;
      }
    }
    if (best <= maxDist) {
      return Math.round((best === 1 ? 58 : 46) * weight);
    }
    if (Math.abs(c.length - q.length) <= 3 && c.length <= 28) {
      const d = levenshtein(q, c);
      if (d <= 2) return Math.round(54 * weight);
    }
  }
  return 0;
}

// server/lib/security.ts
import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
var SCRYPT_N = 16384;
var SCRYPT_R = 8;
var SCRYPT_P = 1;
var KEY_LEN = 64;
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}
async function verifyPassword(password, stored) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4], "hex");
  const expected = Buffer.from(parts[5], "hex");
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || expected.length !== KEY_LEN) {
    return false;
  }
  const actual = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, KEY_LEN, { N, r, p }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
var cachedDummyHash = null;
async function verifyDummyPassword(password) {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword(crypto.randomBytes(24).toString("hex"));
  }
  await verifyPassword(password, cachedDummyHash);
}
function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}
var EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");
function getSessionSecret() {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) return envSecret;
  return EPHEMERAL_SECRET;
}
function hashIp(ip) {
  if (!ip) return null;
  return crypto.createHmac("sha256", getSessionSecret()).update(ip).digest("hex").slice(0, 24);
}
function isPrivateOrReservedIp(ip) {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 192 && b === 0 && parts[2] === 2) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) {
      return true;
    }
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice("::ffff:".length);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    if (normalized.startsWith("ff")) return true;
    return false;
  }
  return true;
}
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "instance-data",
  "metadata",
  "0.0.0.0"
]);
async function assertSafeExternalUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Embedded credentials in URLs are forbidden");
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Target host is blocked by security policy");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Private or loopback IP targets are forbidden");
    }
    return parsed;
  }
  let addresses;
  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new Error("Unable to resolve target hostname");
  }
  if (addresses.length === 0) {
    throw new Error("Target hostname resolved to no addresses");
  }
  for (const addr of addresses) {
    if (isPrivateOrReservedIp(addr.address)) {
      throw new Error("Target hostname resolves to a restricted network address");
    }
  }
  return parsed;
}
async function safeFetchExternalPage(initialUrl, timeoutMs, maxRedirects = 3) {
  let currentUrl = initialUrl;
  const start2 = Date.now();
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);
    const response = await fetch(safeUrl.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent": "HeritageAR-HealthCheck/1.0 (official public page verification)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5"
      }
    });
    const isRedirect = response.status >= 300 && response.status < 400;
    const location = response.headers.get("location");
    if (response.body) {
      response.body.cancel().catch(() => {
      });
    }
    if (isRedirect && location) {
      if (hop === maxRedirects) {
        throw new Error("Too many redirects");
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }
    return {
      status: response.status,
      latencyMs: Date.now() - start2,
      finalUrl: safeUrl.toString(),
      redirectsFollowed: hop
    };
  }
  throw new Error("Redirect limit exceeded");
}

// server/store.ts
var CAMERA_STATUS_LABELS = {
  AVAILABLE: "Publisher page responded at last check (link-out)",
  TEMPORARILY_UNAVAILABLE: "Publisher page temporarily unavailable",
  OFFLINE: "Offline \u2014 omitted from public listings",
  RESTRICTED: "Restricted viewing conditions",
  EXTERNAL_ONLY: "View on official publisher portal",
  NOT_VERIFIED: "Not yet reachability-checked"
};
function createStore() {
  const sources = new Map(
    Object.entries({ ...SEED_SOURCES, ...WORLD_SEED_SOURCES }).map(([, s]) => [s.id, { ...s }])
  );
  const locations = new Map(
    [...SEED_LOCATIONS, ...WORLD_SEED_LOCATIONS].map((l) => [l.id, structuredClone(l)])
  );
  const cameras = new Map(
    [...SEED_CAMERAS, ...WORLD_SEED_CAMERAS].map((c) => [c.id, structuredClone(c)])
  );
  const cameraHealthChecks = /* @__PURE__ */ new Map();
  const arModels = new Map(
    SEED_AR_MODELS.map((m) => [m.id, structuredClone(m)])
  );
  const arExperiences = new Map(
    SEED_AR_EXPERIENCES.map((e) => [e.id, structuredClone(e)])
  );
  const quests = new Map(SEED_QUESTS.map((q) => [q.id, structuredClone(q)]));
  const quizzes = new Map(SEED_QUIZZES.map((q) => [q.id, structuredClone(q)]));
  const achievements = new Map(SEED_ACHIEVEMENTS.map((a) => [a.id, { ...a }]));
  const users = /* @__PURE__ */ new Map();
  const sessions = /* @__PURE__ */ new Map();
  const resetTokens = /* @__PURE__ */ new Map();
  const devInbox = [];
  const bookmarks = [];
  const questProgress = /* @__PURE__ */ new Map();
  const quizResults = [];
  const userAchievements = [];
  const submissions = /* @__PURE__ */ new Map();
  const auditLogs = [];
  const notifications = [];
  let adminClaimed = false;
  for (const cam of cameras.values()) {
    if (cam.lastCheckedAt) {
      cameraHealthChecks.set(cam.id, [
        {
          id: `hc-${crypto2.randomUUID().slice(0, 8)}`,
          cameraId: cam.id,
          checkedAt: cam.lastCheckedAt,
          status: cam.lastKnownStatus,
          httpStatus: cam.lastKnownStatus === "AVAILABLE" ? 200 : cam.lastKnownStatus === "OFFLINE" ? 503 : null,
          latencyMs: cam.lastKnownStatus === "AVAILABLE" ? 310 : 840,
          note: cam.lastKnownStatus === "AVAILABLE" ? "Official publisher page confirmed reachable at curation time." : cam.verificationNotes
        }
      ]);
    }
  }
  async function initEnvAdmin() {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (email && password && password.length >= 10) {
      const existing = [...users.values()].find((u) => u.email === email);
      if (!existing) {
        const id = `usr-${crypto2.randomUUID().slice(0, 10)}`;
        users.set(id, {
          id,
          email,
          passwordHash: await hashPassword(password),
          displayName: "Lead Curator",
          role: "SUPER_ADMIN",
          preferredLanguage: "en",
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        adminClaimed = true;
      }
    }
  }
  function hasAdmin() {
    return adminClaimed || [...users.values()].some((u) => u.role === "SUPER_ADMIN" || u.role === "ADMIN");
  }
  function markAdminClaimed() {
    adminClaimed = true;
  }
  function toUserDTO(u) {
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      displayName: u.displayName,
      preferredLanguage: u.preferredLanguage,
      createdAt: u.createdAt
    };
  }
  function writeAudit(entry) {
    auditLogs.unshift({
      id: `aud-${crypto2.randomUUID().slice(0, 10)}`,
      actorId: entry.actorId,
      actorEmail: entry.actorEmail,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ?? {},
      ipHash: entry.ipHash ?? null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (auditLogs.length > 2e3) auditLogs.pop();
  }
  function pushNotification(userId, type, title, body) {
    notifications.unshift({
      id: `ntf-${crypto2.randomUUID().slice(0, 10)}`,
      userId,
      type,
      title,
      body,
      readAt: null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  function evaluateAchievements(userId) {
    const earnedSet = new Set(
      userAchievements.filter((ua) => ua.userId === userId).map((ua) => ua.achievementId)
    );
    const grant = (achId) => {
      if (earnedSet.has(achId)) return;
      const ach = achievements.get(achId);
      if (!ach) return;
      userAchievements.push({
        userId,
        achievementId: achId,
        earnedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      pushNotification(userId, "ACHIEVEMENT", `Achievement earned: ${ach.title}`, ach.description);
    };
    const bmCount = bookmarks.filter((b) => b.userId === userId).length;
    if (bmCount >= 1) grant("ach-first-bm");
    if (bmCount >= 5) grant("ach-five-bm");
    const finishedQuest = [...questProgress.values()].some(
      (p) => p.userId === userId && p.status === "COMPLETED"
    );
    if (finishedQuest) grant("ach-quest");
    const perfectQuiz = quizResults.some((r) => r.userId === userId && r.total > 0 && r.score === r.total);
    if (perfectQuiz) grant("ach-quiz");
  }
  function mapCameraDTO(c, distanceKm) {
    const loc = c.locationId ? locations.get(c.locationId) : null;
    return {
      id: c.id,
      locationId: c.locationId,
      locationName: loc?.officialName ?? null,
      name: c.name,
      publisher: c.publisher,
      publisherWebsite: c.publisherWebsite,
      category: c.category,
      latitude: c.latitude,
      longitude: c.longitude,
      viewerPageUrl: c.viewerPageUrl,
      streamUrl: c.streamUrl,
      streamType: c.streamType,
      embeddable: c.embeddable,
      accessConditions: c.accessConditions,
      license: c.license,
      coverage: c.coverage,
      authorizationState: c.authorizationState,
      lastKnownStatus: c.lastKnownStatus,
      statusLabel: CAMERA_STATUS_LABELS[c.lastKnownStatus],
      sourceVerified: c.authorizationState === "AUTHORIZED" && Boolean(c.lastVerifiedAt),
      lastVerifiedAt: c.lastVerifiedAt,
      lastCheckedAt: c.lastCheckedAt,
      ...distanceKm !== void 0 ? { distanceKm } : {}
    };
  }
  function getNearbyCameras(lat, lng, radiusKm = 1.5, limit = 50) {
    const matching = [...cameras.values()].filter(
      (c) => c.active && c.authorizationState === "AUTHORIZED" && c.lastKnownStatus !== "OFFLINE"
    ).map((c) => ({ c, distanceKm: haversineKm(lat, lng, c.latitude, c.longitude) })).filter((item) => item.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit).map((item) => mapCameraDTO(item.c, item.distanceKm));
    return {
      cameras: matching,
      searchRadiusKm: radiusKm,
      message: matching.length === 0 ? `No authorized public live camera is available within ${radiusKm} km of this location.` : null
    };
  }
  function getPublicCameras(category) {
    return [...cameras.values()].filter(
      (c) => c.active && c.authorizationState === "AUTHORIZED" && c.lastKnownStatus !== "OFFLINE" && (!category || c.category === category)
    ).sort((a, b) => a.name.localeCompare(b.name)).map((c) => mapCameraDTO(c));
  }
  function getLocationSummary(loc, lang = "en", distanceKm) {
    const trans = loc.translations[lang] ?? loc.translations.en;
    const nearbyCams = getNearbyCameras(loc.latitude, loc.longitude, 1.5, 20).cameras;
    const hasAr = [...arExperiences.values()].some((e) => e.locationId === loc.id);
    return {
      id: loc.id,
      slug: loc.slug,
      accessionCode: loc.accessionCode,
      officialName: loc.officialName,
      localizedName: trans.name,
      altNames: loc.altNames,
      historicalNames: loc.historicalNames,
      city: loc.city,
      region: loc.region,
      country: loc.country,
      latitude: loc.latitude,
      longitude: loc.longitude,
      category: loc.category,
      periodSlug: loc.periodSlug,
      periodLabel: trans.periodLabel,
      constructionDateText: loc.constructionDateText,
      verificationStatus: loc.verificationStatus,
      confidence: loc.confidence,
      hasArExperience: hasAr,
      hasAuthorizedCamera: nearbyCams.length > 0,
      cameraCount: nearbyCams.length,
      thumbnailUrl: loc.thumbnailUrl,
      excerpt: trans.description.length > 155 ? `${trans.description.slice(0, 152)}\u2026` : trans.description,
      ...distanceKm !== void 0 ? { distanceKm } : {},
      quarantine: loc.quarantine
    };
  }
  function findLocationByKey(idOrSlug) {
    const byId = locations.get(idOrSlug);
    if (byId) return byId;
    const normalized = idOrSlug.toLowerCase();
    return [...locations.values()].find(
      (l) => l.slug.toLowerCase() === normalized || l.wikidataId?.toLowerCase() === normalized
    );
  }
  function getLocationDetail(loc, lang = "en") {
    const summary = getLocationSummary(loc, lang);
    const trans = loc.translations[lang] ?? loc.translations.en;
    const cams = getNearbyCameras(loc.latitude, loc.longitude, 1.5, 10);
    const arExps = [...arExperiences.values()].filter((e) => e.locationId === loc.id);
    const related = [...locations.values()].filter((other) => other.id !== loc.id && !other.quarantine).map((other) => ({
      other,
      d: haversineKm(loc.latitude, loc.longitude, other.latitude, other.longitude)
    })).sort((a, b) => a.d - b.d).slice(0, 4).map((x) => getLocationSummary(x.other, lang, x.d));
    const timeline = [...loc.events].sort((a, b) => (a.startYear ?? 9999) - (b.startYear ?? 9999)).map((ev) => ({
      id: ev.id,
      title: ev.title,
      description: ev.description,
      startYear: ev.startYear,
      endYear: ev.endYear,
      datePrecision: ev.datePrecision,
      periodLabel: ev.periodLabel,
      confidence: ev.confidence,
      verificationStatus: ev.verificationStatus,
      claims: [
        {
          id: `cl-${ev.id}`,
          text: ev.description,
          verificationStatus: ev.verificationStatus,
          confidence: ev.confidence,
          source: sources.get(ev.sourceId) ?? null
        }
      ]
    }));
    const claims = loc.claims.filter((c) => c.verificationStatus !== "REJECTED").map((c) => ({
      id: c.id,
      text: c.text,
      verificationStatus: c.verificationStatus,
      confidence: c.confidence,
      source: sources.get(c.sourceId) ?? null
    }));
    const historicalMedia = loc.media.filter(
      (m) => m.type !== "MODERN_PHOTOGRAPH" && m.verificationStatus !== "REJECTED"
    );
    const currentMedia = loc.media.filter(
      (m) => m.type === "MODERN_PHOTOGRAPH" && m.verificationStatus !== "REJECTED"
    );
    return {
      ...summary,
      description: trans.description,
      datePrecision: loc.datePrecision,
      address: loc.address,
      elevationM: loc.elevationM,
      currentCondition: loc.currentCondition,
      historicalSignificance: trans.historicalSignificance,
      wikidataId: loc.wikidataId,
      wikipediaUrl: loc.wikipediaUrl,
      lastVerifiedAt: loc.lastVerifiedAt,
      updatedAt: loc.updatedAt,
      translations: loc.translations,
      presentInfo: loc.presentInfo,
      timeline,
      claims,
      historicalMedia,
      currentMedia,
      cameras: cams,
      arExperiences: arExps,
      comparisons: loc.comparisons,
      relatedLocations: related
    };
  }
  function searchLocations(query, filters, lang = "en") {
    const start2 = Date.now();
    const candidates = [...locations.values()].filter((l) => {
      if (l.quarantine) return false;
      if (filters?.category && l.category !== filters.category) return false;
      if (filters?.city && l.city.toLowerCase() !== filters.city.toLowerCase()) return false;
      if (filters?.period && l.periodSlug !== filters.period) return false;
      return true;
    });
    const scored = candidates.map((l) => {
      const checks = [
        [l.officialName, 1, "officialName"],
        [l.translations[lang]?.name ?? l.officialName, 0.98, "localizedName"],
        ...l.altNames.map((n) => [n, 0.95, "altName"]),
        ...l.historicalNames.map((n) => [n, 0.9, "historicalName"]),
        [l.city, 0.65, "city"],
        [l.region, 0.55, "region"],
        [l.description, 0.45, "description"]
      ];
      let bestScore = 0;
      let matchedField = "officialName";
      for (const [text, weight, field] of checks) {
        const s = scoreTextMatch(query, text, weight);
        if (s > bestScore) {
          bestScore = s;
          matchedField = field;
        }
      }
      return { l, score: bestScore, matchedField };
    }).filter((r) => r.score >= 38).sort((a, b) => b.score - a.score || a.l.officialName.localeCompare(b.l.officialName));
    return {
      results: scored.map((r) => ({
        type: "location",
        id: r.l.id,
        slug: r.l.slug,
        name: r.l.translations[lang]?.name ?? r.l.officialName,
        officialName: r.l.officialName,
        city: r.l.city,
        country: r.l.country,
        category: r.l.category,
        matchedField: r.matchedField,
        score: r.score,
        thumbnailUrl: r.l.thumbnailUrl,
        verificationStatus: r.l.verificationStatus
      })),
      total: scored.length,
      tookMs: Date.now() - start2
    };
  }
  function getQuestsForUser(userId) {
    return [...quests.values()].map((q) => {
      const p = userId ? questProgress.get(`${userId}:${q.id}`) : void 0;
      return {
        ...q,
        progress: p ? {
          status: p.status,
          completedSteps: p.completedSteps,
          completedAt: p.completedAt
        } : { status: "NOT_STARTED", completedSteps: [], completedAt: null }
      };
    });
  }
  function getAchievementsForUser(userId) {
    return [...achievements.values()].map((a) => {
      const earned = userAchievements.find((ua) => ua.userId === userId && ua.achievementId === a.id);
      return {
        ...a,
        earned: Boolean(earned),
        earnedAt: earned?.earnedAt ?? null
      };
    });
  }
  function getNotificationsForUser(userId) {
    return notifications.filter((n) => n.userId === userId).slice(0, 50);
  }
  function mapSubmissionDTO(s) {
    const u = users.get(s.userId);
    const l = s.locationId ? locations.get(s.locationId) : null;
    return {
      id: s.id,
      userId: s.userId,
      userEmail: u?.email ?? "deleted-user",
      locationId: s.locationId,
      locationName: l?.officialName ?? null,
      type: s.type,
      title: s.title,
      description: s.description,
      sourceUrl: s.sourceUrl,
      sourceName: s.sourceName,
      rightsConfirmed: s.rightsConfirmed,
      status: s.status,
      reviewNotes: s.reviewNotes,
      promotedTo: s.promotedTo,
      createdAt: s.createdAt,
      reviewedAt: s.reviewedAt
    };
  }
  function getAuditLogs(options) {
    const filtered = options.action ? auditLogs.filter((l) => l.action.toLowerCase().includes(options.action.toLowerCase())) : auditLogs;
    const offset = Math.max(0, options.offset ?? 0);
    const limit = Math.min(200, Math.max(1, options.limit ?? 50));
    return {
      total: filtered.length,
      logs: filtered.slice(offset, offset + limit)
    };
  }
  return {
    sources,
    locations,
    cameras,
    cameraHealthChecks,
    arModels,
    arExperiences,
    quests,
    quizzes,
    achievements,
    users,
    sessions,
    resetTokens,
    devInbox,
    bookmarks,
    questProgress,
    quizResults,
    userAchievements,
    submissions,
    auditLogs,
    notifications,
    initEnvAdmin,
    hasAdmin,
    markAdminClaimed,
    toUserDTO,
    writeAudit,
    pushNotification,
    evaluateAchievements,
    mapCameraDTO,
    getNearbyCameras,
    getPublicCameras,
    getLocationSummary,
    findLocationByKey,
    getLocationDetail,
    searchLocations,
    getQuestsForUser,
    getAchievementsForUser,
    getNotificationsForUser,
    mapSubmissionDTO,
    getAuditLogs
  };
}

// server/lib/errors.ts
var AppError = class extends Error {
  status;
  code;
  details;
  constructor(status, code, message, details) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
};
function formatZodError(err) {
  const fieldErrors = {};
  for (const issue of err.issues) {
    const key = issue.path.map(String).join(".") || "_root";
    if (!fieldErrors[key]) fieldErrors[key] = [];
    fieldErrors[key].push(issue.message);
  }
  return fieldErrors;
}

// server/services/assistant.ts
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "and",
  "for",
  "with",
  "about",
  "what",
  "when",
  "where",
  "who",
  "why",
  "how",
  "was",
  "were",
  "are",
  "is",
  "in",
  "on",
  "at",
  "of",
  "to",
  "from",
  "tell",
  "me",
  "this",
  "that",
  "does",
  "did",
  "can",
  "has",
  "have",
  "which",
  "many",
  "nedir",
  "ne",
  "zaman",
  "nerede",
  "kim",
  "nasil",
  "ve",
  "ile",
  "bir",
  "bu",
  "hakkinda"
]);
function detectLanguage(question, explicit) {
  if (explicit) return explicit;
  if (/[\u0600-\u06FF]/.test(question)) return "ar";
  if (/[ğüşöçıİĞÜŞÖÇ]|\b(nedir|nerede|zaman|cami|kale|saray|tarih|nasıl)\b/i.test(question)) {
    return "tr";
  }
  return "en";
}
function findNamedLocations(question, store) {
  const tokens = normalizeTurkish(question).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  const candidateQueries = [question];
  for (let len = Math.min(4, tokens.length); len >= 1; len -= 1) {
    for (let i = 0; i <= tokens.length - len; i += 1) {
      candidateQueries.push(tokens.slice(i, i + len).join(" "));
    }
  }
  const scoreMap = /* @__PURE__ */ new Map();
  for (const q of candidateQueries.slice(0, 18)) {
    const res = store.searchLocations(q);
    for (const item of res.results.slice(0, 5)) {
      const prev = scoreMap.get(item.id) ?? 0;
      if (item.score > prev) scoreMap.set(item.id, item.score);
    }
  }
  const ranked = [...scoreMap.entries()].sort((a, b) => b[1] - a[1]).map(([id, score]) => ({ loc: store.locations.get(id), score })).filter((x) => Boolean(x.loc) && !x.loc.quarantine && x.score >= 58);
  const best = ranked[0]?.loc ?? null;
  const suggestions = ranked.slice(0, 3).map((r) => ({
    id: r.loc.id,
    slug: r.loc.slug,
    name: r.loc.officialName
  }));
  return { best, suggestions };
}
function extractPassages(loc, store, lang) {
  const trans = loc.translations[lang] ?? loc.translations.en;
  const passages = [
    {
      text: `${trans.name} (${loc.constructionDateText}, ${loc.city}): ${trans.description}`,
      sourceIds: loc.claims.map((c) => c.sourceId),
      label: "Overview"
    },
    {
      text: `Historical significance: ${trans.historicalSignificance}`,
      sourceIds: loc.claims.map((c) => c.sourceId),
      label: "Significance"
    },
    {
      text: `Present condition: ${loc.currentCondition}. Visitor note: ${loc.presentInfo.visitorInfo}`,
      sourceIds: [],
      label: "Present status"
    }
  ];
  for (const ev of loc.events) {
    passages.push({
      text: `${ev.title} (${ev.startYear ?? "?"}${ev.endYear && ev.endYear !== ev.startYear ? `\u2013${ev.endYear}` : ""}): ${ev.description} [verification: ${ev.verificationStatus}]`,
      sourceIds: [ev.sourceId],
      label: "Timeline"
    });
  }
  for (const cl of loc.claims) {
    if (cl.verificationStatus === "REJECTED") continue;
    passages.push({
      text: `${cl.text} [verification: ${cl.verificationStatus}]`,
      sourceIds: [cl.sourceId],
      label: "Claim"
    });
  }
  const allCitations = [];
  const seenUrls = /* @__PURE__ */ new Set();
  const addSource = (id) => {
    const s = store.sources.get(id);
    if (!s || seenUrls.has(s.id)) return;
    seenUrls.add(s.id);
    allCitations.push({ label: s.title, url: s.url, sourceName: s.publisher });
  };
  for (const p of passages) p.sourceIds.forEach(addSource);
  if (allCitations.length === 0 && loc.wikipediaUrl) {
    allCitations.push({ label: loc.officialName, url: loc.wikipediaUrl, sourceName: "Wikipedia" });
  }
  return { passages, allCitations };
}
function localizedNoMatch(lang) {
  if (lang === "tr") {
    return "Veritaban\u0131m\u0131zda bu soruyla e\u015Fle\u015Fen bir tarih\xEE mek\xE2n bulunamad\u0131. L\xFCtfen bir yer ad\u0131 belirtin (\xF6r. Ayasofya, Galata Kulesi, Selimiye) veya Atlas aramas\u0131n\u0131 kullan\u0131n.";
  }
  if (lang === "ar") {
    return "\u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0645\u0639\u0644\u0645 \u062A\u0627\u0631\u064A\u062E\u064A \u0645\u0637\u0627\u0628\u0642 \u0641\u064A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A. \u064A\u064F\u0631\u062C\u0649 \u0630\u0643\u0631 \u0627\u0633\u0645 \u0645\u0648\u0642\u0639 \u0645\u062D\u062F\u062F (\u0645\u062B\u0644 \u0622\u064A\u0627 \u0635\u0648\u0641\u064A\u0627 \u0623\u0648 \u0628\u0631\u062C \u063A\u0644\u0637\u0629 \u0623\u0648 \u062C\u0627\u0645\u0639 \u0627\u0644\u0633\u0644\u064A\u0645\u064A\u0629) \u0623\u0648 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0628\u062D\u062B.";
  }
  return "No matching historical location was found in the HeritageAR database for this question. Try naming a site directly (for example: Hagia Sophia, Galata Tower, Rumeli Fortress, or Silivri) or browsing the Atlas.";
}
function buildExtractiveAnswer(loc, question, lang, store, extraUncertainty, suggestions = []) {
  const { passages, allCitations } = extractPassages(loc, store, lang);
  const keywords = normalizeTurkish(question).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const scored = passages.map((p, idx) => {
    const hay = normalizeTurkish(p.text);
    let hits = 0;
    for (const kw of keywords) {
      if (hay.includes(kw)) hits += 1;
    }
    return { p, score: hits * 10 - idx * 0.1 };
  }).sort((a, b) => b.score - a.score);
  const selected = scored.some((s) => s.score > 0) ? scored.slice(0, 3).map((s) => s.p) : passages.slice(0, 2);
  const header = lang === "tr" ? `Kay\u0131tl\u0131 kaynaklara g\xF6re (${loc.translations.tr.name}):` : lang === "ar" ? `\u0627\u0633\u062A\u0646\u0627\u062F\u0627\u064B \u0625\u0644\u0649 \u0627\u0644\u0633\u062C\u0644\u0627\u062A \u0627\u0644\u0645\u0648\u062B\u0642\u0629 (${loc.translations.ar.name}):` : `From verified HeritageAR records (${loc.officialName}):`;
  const footer = lang === "tr" ? "Not: Bu yan\u0131t haric\xEE bir yapay zek\xE2 modeli olmadan, do\u011Frudan veritaban\u0131 kay\u0131tlar\u0131ndan derlenmi\u015Ftir." : lang === "ar" ? "\u0645\u0644\u0627\u062D\u0638\u0629: \u0623\u064F\u0639\u0650\u062F\u0651\u062A \u0647\u0630\u0647 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0645\u0628\u0627\u0634\u0631\u0629\u064B \u0645\u0646 \u0633\u062C\u0644\u0627\u062A \u0642\u0627\u0639\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u062F\u0648\u0646 \u0646\u0645\u0648\u0630\u062C \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u062E\u0627\u0631\u062C\u064A." : "Assembled directly from database records (extractive fallback mode, no external model called).";
  const citedIds = new Set(selected.flatMap((s) => s.sourceIds));
  let citations = [...citedIds].map((id) => store.sources.get(id)).filter((s) => Boolean(s)).map((s) => ({ label: s.title, url: s.url, sourceName: s.publisher }));
  if (citations.length === 0) citations = allCitations.slice(0, 3);
  const uncertainties = [];
  if (loc.verificationStatus !== "VERIFIED") {
    uncertainties.push(
      `Location record is marked ${loc.verificationStatus} (${loc.confidence} confidence). Verify key dates against cited references.`
    );
  }
  if (extraUncertainty) uncertainties.push(extraUncertainty);
  return {
    answer: `${header}

${selected.map((s) => `${s.label}: ${s.text}`).join("\n\n")}

${footer}`,
    mode: "extractive_fallback",
    provider: null,
    locationId: loc.id,
    locationName: loc.officialName,
    citations,
    uncertainties,
    suggestions,
    language: lang
  };
}
async function callConfiguredAiProvider(question, loc, lang, store, history = []) {
  const provider = (process.env.AI_PROVIDER ?? "none").trim().toLowerCase();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (provider === "none" || !apiKey || !model) return null;
  const maxTokens = Math.min(1200, Math.max(100, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 600)));
  const timeoutMs = Math.min(3e4, Math.max(2e3, Number(process.env.AI_TIMEOUT_MS ?? 2e4)));
  const { passages, allCitations } = extractPassages(loc, store, lang);
  const contextText = passages.map((p, i) => `[S${i + 1}] ${p.label}: ${p.text}`).join("\n");
  const systemPrompt = `You are the HeritageAR historical research assistant. Answer strictly in language "${lang}" using ONLY the supplied context below. Never invent dates, measurements, live opening hours, or sources. Cite claims with [S#] labels and mention uncertainty where verification is SINGLE_SOURCE or UNVERIFIED.

Context:
${contextText}`;
  const messages = [
    ...history.slice(-4).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: question }
  ];
  let answerText = "";
  if (provider === "openai-compatible") {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: maxTokens,
        messages: [{ role: "system", content: systemPrompt }, ...messages]
      })
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = await res.json();
    answerText = data.choices?.[0]?.message?.content?.trim() ?? "";
  } else if (provider === "anthropic") {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || "https://api.anthropic.com").replace(/\/$/, "");
    const res = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.1,
        system: systemPrompt,
        messages
      })
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = await res.json();
    answerText = (data.content ?? []).filter((c) => c.type === "text" && typeof c.text === "string").map((c) => c.text).join("\n").trim();
  } else {
    return null;
  }
  if (!answerText) throw new Error("Empty AI response");
  return {
    answer: answerText,
    mode: "ai",
    provider,
    locationId: loc.id,
    locationName: loc.officialName,
    citations: allCitations.slice(0, 5),
    uncertainties: [
      "AI-generated summary: verify against the cited sources before relying on it."
    ],
    suggestions: [],
    language: lang
  };
}
async function askAssistant(store, input) {
  const lang = detectLanguage(input.question, input.language);
  let loc = null;
  let suggestions = [];
  if (input.locationId) {
    const found = store.findLocationByKey(input.locationId);
    if (found && !found.quarantine) loc = found;
  }
  if (!loc) {
    const res = findNamedLocations(input.question, store);
    loc = res.best;
    suggestions = res.suggestions;
  }
  if (!loc) {
    return {
      answer: localizedNoMatch(lang),
      mode: "extractive_fallback",
      provider: null,
      locationId: null,
      locationName: null,
      citations: [],
      uncertainties: ["No matching location record was identified in the database."],
      suggestions: [...store.locations.values()].filter((l) => !l.quarantine).slice(0, 3).map((l) => ({ id: l.id, slug: l.slug, name: l.officialName })),
      language: lang
    };
  }
  try {
    const aiAnswer = await callConfiguredAiProvider(input.question, loc, lang, store, input.history);
    if (aiAnswer) return aiAnswer;
  } catch {
    return buildExtractiveAnswer(
      loc,
      input.question,
      lang,
      store,
      "Configured AI provider was unavailable; degraded gracefully to database extractive fallback.",
      suggestions
    );
  }
  return buildExtractiveAnswer(loc, input.question, lang, store, void 0, suggestions);
}

// server/app.ts
var SESSION_COOKIE = "heritagear_session";
function parseLang(raw) {
  if (typeof raw === "string" && LANGUAGES.includes(raw)) {
    return raw;
  }
  return "en";
}
function parseBody(schema, data) {
  const res = schema.safeParse(data);
  if (!res.success) {
    throw new AppError(400, "BAD_REQUEST", "Invalid request data", formatZodError(res.error));
  }
  return res.data;
}
function createRateLimiter(maxRequests, windowMs) {
  const hits = /* @__PURE__ */ new Map();
  return (req, _res, next) => {
    if (process.env.NODE_ENV === "test") return next();
    const key = req.ip || "unknown";
    const now = Date.now();
    const cutoff = now - windowMs;
    const arr = (hits.get(key) ?? []).filter((t) => t > cutoff);
    if (arr.length >= maxRequests) {
      return next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again shortly."));
    }
    arr.push(now);
    hits.set(key, arr);
    if (hits.size > 5e3) {
      for (const [k, v] of hits.entries()) {
        if (v.every((t) => t <= cutoff)) hits.delete(k);
      }
    }
    return next();
  };
}
async function createApp(customStore) {
  const store = customStore ?? createStore();
  await store.initEnvAdmin();
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: "64kb" }));
  app.use((req, res, next) => {
    req.requestId = crypto3.randomUUID().slice(0, 12);
    res.setHeader("X-Request-Id", req.requestId);
    next();
  });
  const configuredOrigins = new Set(
    [
      process.env.WEB_ORIGIN,
      ...process.env.CORS_EXTRA_ORIGINS?.split(",") ?? []
    ].map((s) => s?.trim()).filter((s) => Boolean(s))
  );
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      let sameHost = false;
      try {
        sameHost = Boolean(host) && new URL(origin).host === host;
      } catch {
        sameHost = false;
      }
      if (sameHost || configuredOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
      }
    }
    if (req.method === "OPTIONS") return res.status(204).end();
    next();
  });
  app.use((req, _res, next) => {
    const authHeader = req.headers.authorization;
    let rawToken;
    let viaCookie = false;
    if (authHeader?.startsWith("Bearer ")) {
      rawToken = authHeader.slice(7).trim();
    } else if (req.cookies?.[SESSION_COOKIE]) {
      rawToken = String(req.cookies[SESSION_COOKIE]);
      viaCookie = true;
    }
    if (rawToken && rawToken.length >= 16) {
      const tokenHash = sha256Hex(rawToken);
      const sess = [...store.sessions.values()].find((s) => s.tokenHash === tokenHash);
      if (sess) {
        if (sess.expiresAt <= Date.now()) {
          store.sessions.delete(sess.id);
        } else {
          const user = store.users.get(sess.userId);
          if (user) {
            req.user = user;
            req.sessionId = sess.id;
            req.authViaCookie = viaCookie;
            if (Date.now() - sess.lastUsedAt > 36e5) sess.lastUsedAt = Date.now();
          }
        }
      }
    }
    next();
  });
  const csrfGuard = (req, _res, next) => {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
    if (!req.authViaCookie) return next();
    const xReq = req.headers["x-requested-with"];
    if (xReq === "HeritageAR") return next();
    const origin = req.headers.origin;
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    if (origin && host) {
      try {
        if (new URL(origin).host === host) return next();
      } catch {
      }
    }
    return next(new AppError(403, "FORBIDDEN", "CSRF verification failed for cookie-authenticated mutation."));
  };
  const requireAuth = (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, "UNAUTHENTICATED", "Authentication required."));
    }
    return next();
  };
  const requireRole = (allowed) => (req, _res, next) => {
    if (!req.user) return next(new AppError(401, "UNAUTHENTICATED", "Authentication required."));
    if (!allowed.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "Insufficient role for this action."));
    }
    return next();
  };
  const issueSession = (res, req, userId) => {
    const rawToken = generateOpaqueToken(32);
    const ttlHours = Math.max(1, Number(process.env.SESSION_TTL_HOURS ?? 168));
    const sess = {
      id: `ses-${crypto3.randomUUID().slice(0, 12)}`,
      tokenHash: sha256Hex(rawToken),
      userId,
      expiresAt: Date.now() + ttlHours * 36e5,
      lastUsedAt: Date.now(),
      userAgent: req.headers["user-agent"]?.slice(0, 200) ?? null,
      ipHash: hashIp(req.ip)
    };
    store.sessions.set(sess.id, sess);
    const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; Max-Age=${ttlHours * 3600}; SameSite=${isHttps ? "None; Secure; Partitioned" : "Lax"}`
    );
    return rawToken;
  };
  const clearSessionCookie = (res) => {
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=None; Secure; Partitioned`
    );
  };
  const apiLimiter = createRateLimiter(300, 6e4);
  const authLimiter = createRateLimiter(25, 15 * 6e4);
  const assistantLimiter = createRateLimiter(20, 6e4);
  const submissionLimiter = createRateLimiter(12, 60 * 6e4);
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "heritage-ar-api" });
  });
  const api = express.Router();
  api.use(apiLimiter);
  api.use(csrfGuard);
  api.get("/health", (_req, res) => {
    const publicCams = store.getPublicCameras();
    const publicLocs = [...store.locations.values()].filter((l) => !l.quarantine).length;
    res.json({
      status: "ok",
      db: "ok (seeded store)",
      locations: publicLocs,
      authorizedCameras: publicCams.length,
      arStudies: store.arExperiences.size,
      aiMode: (process.env.AI_PROVIDER ?? "none").toLowerCase() !== "none" && process.env.AI_API_KEY ? "configured" : "extractive_fallback"
    });
  });
  api.get("/auth/bootstrap-status", (_req, res) => {
    res.json({ adminClaimed: store.hasAdmin() });
  });
  api.post("/auth/admin-bootstrap", authLimiter, async (req, res, next) => {
    try {
      if (store.hasAdmin()) {
        throw new AppError(409, "CONFLICT", "Administrator account is already configured.");
      }
      const input = parseBody(adminBootstrapSchema, req.body);
      const email = input.email.toLowerCase();
      if ([...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, "CONFLICT", "Email is already registered.");
      }
      const id = `usr-${crypto3.randomUUID().slice(0, 10)}`;
      const user = {
        id,
        email,
        passwordHash: await hashPassword(input.password),
        displayName: input.displayName || "Lead Curator",
        role: "SUPER_ADMIN",
        preferredLanguage: "en",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.users.set(id, user);
      store.markAdminClaimed();
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.admin_bootstrapped",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/register", authLimiter, async (req, res, next) => {
    try {
      const input = parseBody(registerSchema, req.body);
      const email = input.email.toLowerCase();
      if ([...store.users.values()].some((u) => u.email === email)) {
        throw new AppError(409, "CONFLICT", "An account with this email already exists.");
      }
      const id = `usr-${crypto3.randomUUID().slice(0, 10)}`;
      const user = {
        id,
        email,
        passwordHash: await hashPassword(input.password),
        displayName: input.displayName || email.split("@")[0],
        role: "USER",
        preferredLanguage: input.preferredLanguage ?? "en",
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      store.users.set(id, user);
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.register",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/login", authLimiter, async (req, res, next) => {
    try {
      const input = parseBody(loginSchema, req.body);
      const email = input.email.toLowerCase();
      const user = [...store.users.values()].find((u) => u.email === email);
      if (!user) {
        await verifyDummyPassword(input.password);
        throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
      }
      const ok = await verifyPassword(input.password, user.passwordHash);
      if (!ok) {
        throw new AppError(401, "UNAUTHENTICATED", "Invalid email or password");
      }
      const token = issueSession(res, req, user.id);
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.login",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.json({ user: store.toUserDTO(user), token });
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/logout", (req, res) => {
    if (req.sessionId) store.sessions.delete(req.sessionId);
    if (req.user) {
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "auth.logout",
        entityType: "User",
        entityId: req.user.id,
        ipHash: hashIp(req.ip)
      });
    }
    clearSessionCookie(res);
    res.status(204).end();
  });
  api.get("/auth/me", requireAuth, (req, res) => {
    res.json({ user: store.toUserDTO(req.user) });
  });
  api.patch("/auth/me", requireAuth, (req, res, next) => {
    try {
      const input = parseBody(profileUpdateSchema, req.body);
      const user = req.user;
      if (input.displayName !== void 0) user.displayName = input.displayName;
      if (input.preferredLanguage !== void 0) user.preferredLanguage = input.preferredLanguage;
      res.json({ user: store.toUserDTO(user) });
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/change-password", requireAuth, async (req, res, next) => {
    try {
      const input = parseBody(changePasswordSchema, req.body);
      const user = req.user;
      if (!await verifyPassword(input.currentPassword, user.passwordHash)) {
        throw new AppError(400, "BAD_REQUEST", "Current password is incorrect.");
      }
      user.passwordHash = await hashPassword(input.newPassword);
      for (const [id, sess] of store.sessions.entries()) {
        if (sess.userId === user.id && id !== req.sessionId) {
          store.sessions.delete(id);
        }
      }
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.password_changed",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
  api.post("/auth/forgot-password", authLimiter, (req, res, next) => {
    try {
      const input = parseBody(forgotPasswordSchema, req.body);
      const email = input.email.toLowerCase();
      const user = [...store.users.values()].find((u) => u.email === email);
      if (user) {
        for (const rt of store.resetTokens.values()) {
          if (rt.userId === user.id && !rt.usedAt) rt.usedAt = (/* @__PURE__ */ new Date()).toISOString();
        }
        const raw = generateOpaqueToken(24);
        const rtId = `rst-${crypto3.randomUUID().slice(0, 10)}`;
        store.resetTokens.set(rtId, {
          id: rtId,
          userId: user.id,
          tokenHash: sha256Hex(raw),
          expiresAt: Date.now() + 36e5,
          usedAt: null,
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        if (process.env.NODE_ENV !== "production") {
          store.devInbox.unshift({
            id: `mail-${crypto3.randomUUID().slice(0, 8)}`,
            to: user.email,
            subject: "HeritageAR Password Reset Token (local preview capture)",
            resetToken: raw,
            createdAt: (/* @__PURE__ */ new Date()).toISOString()
          });
          if (store.devInbox.length > 20) store.devInbox.pop();
        }
        store.writeAudit({
          actorId: user.id,
          actorEmail: user.email,
          action: "auth.password_reset_requested",
          entityType: "User",
          entityId: user.id,
          ipHash: hashIp(req.ip)
        });
      }
      res.status(202).json({
        message: "If an account matches that email, a password reset instruction has been queued."
      });
    } catch (err) {
      next(err);
    }
  });
  api.get("/auth/dev-inbox", (req, res, next) => {
    if (process.env.NODE_ENV === "production") {
      return next(new AppError(404, "NOT_FOUND", "Not found"));
    }
    const email = typeof req.query.email === "string" ? req.query.email.toLowerCase() : void 0;
    const items = email ? store.devInbox.filter((m) => m.to === email) : store.devInbox;
    return res.json({ messages: items.slice(0, 5) });
  });
  api.post("/auth/reset-password", authLimiter, async (req, res, next) => {
    try {
      const input = parseBody(resetPasswordSchema, req.body);
      const tokenHash = sha256Hex(input.token);
      const rt = [...store.resetTokens.values()].find((t) => t.tokenHash === tokenHash);
      if (!rt || rt.usedAt || rt.expiresAt <= Date.now()) {
        throw new AppError(400, "BAD_REQUEST", "Invalid or expired reset token.");
      }
      const user = store.users.get(rt.userId);
      if (!user) throw new AppError(400, "BAD_REQUEST", "Invalid reset token.");
      rt.usedAt = (/* @__PURE__ */ new Date()).toISOString();
      user.passwordHash = await hashPassword(input.newPassword);
      for (const [id, sess] of store.sessions.entries()) {
        if (sess.userId === user.id) store.sessions.delete(id);
      }
      store.writeAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: "auth.password_reset_completed",
        entityType: "User",
        entityId: user.id,
        ipHash: hashIp(req.ip)
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
  api.get("/auth/export", requireAuth, (req, res) => {
    const u = req.user;
    const payload = {
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      account: store.toUserDTO(u),
      bookmarks: store.bookmarks.filter((b) => b.userId === u.id).map((b) => ({
        createdAt: b.createdAt,
        location: store.locations.get(b.locationId)?.officialName ?? b.locationId
      })),
      quests: store.getQuestsForUser(u.id).filter((q) => q.progress.status !== "NOT_STARTED"),
      quizResults: store.quizResults.filter((r) => r.userId === u.id),
      achievements: store.getAchievementsForUser(u.id).filter((a) => a.earned),
      submissions: [...store.submissions.values()].filter((s) => s.userId === u.id).map((s) => store.mapSubmissionDTO(s)),
      notifications: store.getNotificationsForUser(u.id)
    };
    res.setHeader("Content-Disposition", 'attachment; filename="heritage-ar-data-export.json"');
    res.json(payload);
  });
  api.delete("/auth/account", requireAuth, async (req, res, next) => {
    try {
      const input = parseBody(deleteAccountSchema, req.body);
      const user = req.user;
      if (!await verifyPassword(input.password, user.passwordHash)) {
        throw new AppError(400, "BAD_REQUEST", "Password confirmation failed.");
      }
      store.writeAudit({
        actorId: null,
        actorEmail: null,
        action: "auth.account_deleted",
        entityType: "User",
        entityId: sha256Hex(user.id).slice(0, 16),
        metadata: { anonymized: true },
        ipHash: hashIp(req.ip)
      });
      store.users.delete(user.id);
      for (const [id, sess] of store.sessions.entries()) {
        if (sess.userId === user.id) store.sessions.delete(id);
      }
      for (let i = store.bookmarks.length - 1; i >= 0; i -= 1) {
        if (store.bookmarks[i].userId === user.id) store.bookmarks.splice(i, 1);
      }
      for (const [k, p] of store.questProgress.entries()) {
        if (p.userId === user.id) store.questProgress.delete(k);
      }
      for (const [id, s] of store.submissions.entries()) {
        if (s.userId === user.id) store.submissions.delete(id);
      }
      clearSessionCookie(res);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });
  api.get("/locations/categories", (_req, res) => {
    const counts = /* @__PURE__ */ new Map();
    for (const l of store.locations.values()) {
      if (l.quarantine) continue;
      counts.set(l.category, (counts.get(l.category) ?? 0) + 1);
    }
    const categories = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug, count]) => ({ slug, count }));
    res.json({ categories });
  });
  api.get("/locations/nearby", (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Math.min(200, Math.max(0.05, Number(req.query.radiusKm ?? 10)));
      const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
      const lang = parseLang(req.query.lang);
      const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      const items = [...store.locations.values()].filter((l) => !l.quarantine && (!category || l.category === category)).map((l) => ({ l, distanceKm: haversineKm(lat, lng, l.latitude, l.longitude) })).filter((x) => x.distanceKm <= radiusKm).sort((a, b) => a.distanceKm - b.distanceKm).slice(0, limit).map((x) => store.getLocationSummary(x.l, lang, x.distanceKm));
      res.json({ items, radiusKm });
    } catch (err) {
      next(err);
    }
  });
  api.get("/locations/bbox", (req, res, next) => {
    try {
      const west = Number(req.query.west);
      const south = Number(req.query.south);
      const east = Number(req.query.east);
      const north = Number(req.query.north);
      const lang = parseLang(req.query.lang);
      const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
      if (![west, south, east, north].every(Number.isFinite)) {
        throw new AppError(400, "BAD_REQUEST", "Valid west, south, east, north coordinates are required.");
      }
      const items = [...store.locations.values()].filter(
        (l) => !l.quarantine && (!category || l.category === category) && l.longitude >= west && l.longitude <= east && l.latitude >= south && l.latitude <= north
      ).map((l) => store.getLocationSummary(l, lang));
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });
  api.get("/locations", (req, res) => {
    const limit = Math.min(250, Math.max(1, Number(req.query.limit ?? 120)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));
    const lang = parseLang(req.query.lang);
    const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
    const city = typeof req.query.city === "string" && req.query.city ? req.query.city : void 0;
    const region = typeof req.query.region === "string" && req.query.region ? req.query.region : void 0;
    const period = typeof req.query.period === "string" && req.query.period ? req.query.period : void 0;
    const filtered = [...store.locations.values()].filter((l) => {
      if (l.quarantine) return false;
      if (category && l.category !== category) return false;
      if (city && l.city.toLowerCase() !== city.toLowerCase()) return false;
      if (region && l.region.toLowerCase() !== region.toLowerCase()) return false;
      if (period && l.periodSlug !== period) return false;
      return true;
    });
    const items = filtered.slice(offset, offset + limit).map((l) => store.getLocationSummary(l, lang));
    res.json({ items, total: filtered.length });
  });
  api.get("/locations/:id", (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc || loc.quarantine) {
      return next(new AppError(404, "NOT_FOUND", "Location not found."));
    }
    return res.json(store.getLocationDetail(loc, parseLang(req.query.lang)));
  });
  api.get("/locations/:id/cameras", (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc || loc.quarantine) return next(new AppError(404, "NOT_FOUND", "Location not found."));
    const radiusKm = Math.min(50, Math.max(0.2, Number(req.query.radiusKm ?? CAMERA_NEARBY_RADIUS_KM)));
    return res.json(store.getNearbyCameras(loc.latitude, loc.longitude, radiusKm));
  });
  api.get("/cameras", (req, res) => {
    const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
    const cameras = store.getPublicCameras(category);
    res.json({
      cameras,
      total: cameras.length,
      policy: "Only active, publisher-authorized, non-offline public camera portals are listed."
    });
  });
  api.get("/cameras/nearby", (req, res, next) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const radiusKm = Math.min(200, Math.max(0.05, Number(req.query.radiusKm ?? CAMERA_NEARBY_RADIUS_KM)));
      const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        throw new AppError(400, "BAD_REQUEST", "Valid lat and lng query parameters are required.");
      }
      res.json(store.getNearbyCameras(lat, lng, radiusKm, limit));
    } catch (err) {
      next(err);
    }
  });
  api.get("/search", (req, res, next) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (!q || q.length > 120) {
        throw new AppError(400, "BAD_REQUEST", "Query parameter q must be between 1 and 120 characters.");
      }
      const category = typeof req.query.category === "string" && req.query.category ? req.query.category : void 0;
      const city = typeof req.query.city === "string" && req.query.city ? req.query.city : void 0;
      const period = typeof req.query.period === "string" && req.query.period ? req.query.period : void 0;
      const lang = parseLang(req.query.lang);
      res.json(store.searchLocations(q, { category, city, period }, lang));
    } catch (err) {
      next(err);
    }
  });
  api.post("/assistant/ask", assistantLimiter, async (req, res, next) => {
    try {
      const input = parseBody(assistantAskSchema, req.body);
      const answer = await askAssistant(store, input);
      res.json(answer);
    } catch (err) {
      next(err);
    }
  });
  api.get("/quests", (req, res) => {
    res.json({ quests: store.getQuestsForUser(req.user?.id) });
  });
  api.post("/quests/:id/progress", requireAuth, (req, res, next) => {
    try {
      const quest = store.quests.get(String(req.params.id));
      if (!quest) throw new AppError(404, "NOT_FOUND", "Quest not found.");
      const { stepIndex } = parseBody(questProgressSchema, req.body);
      if (stepIndex >= quest.steps.length) {
        throw new AppError(400, "BAD_REQUEST", "Step index out of range.");
      }
      const key = `${req.user.id}:${quest.id}`;
      const existing = store.questProgress.get(key) ?? {
        userId: req.user.id,
        questId: quest.id,
        status: "IN_PROGRESS",
        completedSteps: [],
        startedAt: (/* @__PURE__ */ new Date()).toISOString(),
        completedAt: null
      };
      if (!existing.completedSteps.includes(stepIndex)) {
        existing.completedSteps.push(stepIndex);
        existing.completedSteps.sort((a, b) => a - b);
      }
      if (existing.completedSteps.length >= quest.steps.length) {
        existing.status = "COMPLETED";
        existing.completedAt = existing.completedAt ?? (/* @__PURE__ */ new Date()).toISOString();
        store.pushNotification(
          req.user.id,
          "QUEST_COMPLETED",
          `Quest completed: ${quest.title}`,
          `You completed all ${quest.steps.length} stops and unlocked "${quest.reward}".`
        );
      } else {
        existing.status = "IN_PROGRESS";
      }
      store.questProgress.set(key, existing);
      store.evaluateAchievements(req.user.id);
      res.json({
        questId: quest.id,
        status: existing.status,
        completedSteps: existing.completedSteps,
        completedAt: existing.completedAt
      });
    } catch (err) {
      next(err);
    }
  });
  api.get("/quizzes", (_req, res) => {
    res.json({
      quizzes: [...store.quizzes.values()].map((q) => ({
        id: q.id,
        title: q.title,
        description: q.description,
        questionCount: q.questions.length,
        locationSlug: q.locationSlug
      }))
    });
  });
  api.get("/quizzes/:id", (req, res, next) => {
    const q = store.quizzes.get(String(req.params.id));
    if (!q) return next(new AppError(404, "NOT_FOUND", "Quiz not found."));
    return res.json({
      id: q.id,
      title: q.title,
      description: q.description,
      questionCount: q.questions.length,
      locationSlug: q.locationSlug,
      questions: q.questions.map((item) => ({
        id: item.id,
        question: item.question,
        options: item.options
      }))
    });
  });
  api.post("/quizzes/:id/submit", (req, res, next) => {
    try {
      const q = store.quizzes.get(String(req.params.id));
      if (!q) throw new AppError(404, "NOT_FOUND", "Quiz not found.");
      const { answers } = parseBody(quizSubmitSchema, req.body);
      if (answers.length !== q.questions.length) {
        throw new AppError(400, "BAD_REQUEST", `Expected ${q.questions.length} answers.`);
      }
      let score = 0;
      const review = q.questions.map((item, idx) => {
        const selectedIndex = answers[idx];
        const correct = selectedIndex === item.correctIndex;
        if (correct) score += 1;
        const src = store.sources.get(item.sourceId);
        return {
          questionId: item.id,
          selectedIndex,
          correctIndex: item.correctIndex,
          correct,
          explanation: item.explanation,
          sourceLabel: src ? `${src.title} (${src.publisher})` : "HeritageAR citation",
          sourceUrl: src?.url ?? null
        };
      });
      if (req.user) {
        store.quizResults.push({
          id: `qr-${crypto3.randomUUID().slice(0, 10)}`,
          quizId: q.id,
          userId: req.user.id,
          score,
          total: q.questions.length,
          answers,
          completedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        store.evaluateAchievements(req.user.id);
      }
      res.json({ quizId: q.id, score, total: q.questions.length, review });
    } catch (err) {
      next(err);
    }
  });
  api.get("/achievements", requireAuth, (req, res) => {
    res.json({ achievements: store.getAchievementsForUser(req.user.id) });
  });
  api.get("/notifications", requireAuth, (req, res) => {
    res.json({ notifications: store.getNotificationsForUser(req.user.id) });
  });
  api.post("/notifications/read-all", requireAuth, (req, res) => {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    for (const n of store.notifications) {
      if (n.userId === req.user.id && !n.readAt) n.readAt = now;
    }
    res.status(204).end();
  });
  api.post("/notifications/:id/read", requireAuth, (req, res, next) => {
    const n = store.notifications.find((item) => item.id === req.params.id && item.userId === req.user.id);
    if (!n) return next(new AppError(404, "NOT_FOUND", "Notification not found."));
    n.readAt = (/* @__PURE__ */ new Date()).toISOString();
    return res.status(204).end();
  });
  api.get("/me/bookmarks", requireAuth, (req, res) => {
    const lang = parseLang(req.query.lang);
    const items = store.bookmarks.filter((b) => b.userId === req.user.id).map((b) => {
      const loc = store.locations.get(b.locationId);
      if (!loc || loc.quarantine) return null;
      return {
        id: b.id,
        createdAt: b.createdAt,
        location: store.getLocationSummary(loc, lang)
      };
    }).filter(Boolean);
    res.json({ bookmarks: items });
  });
  api.post("/me/bookmarks", requireAuth, (req, res, next) => {
    try {
      const locationId = typeof req.body?.locationId === "string" ? req.body.locationId : "";
      const loc = store.findLocationByKey(locationId);
      if (!loc || loc.quarantine) throw new AppError(404, "NOT_FOUND", "Location not found.");
      if (store.bookmarks.some((b) => b.userId === req.user.id && b.locationId === loc.id)) {
        throw new AppError(409, "CONFLICT", "Location is already bookmarked.");
      }
      store.bookmarks.unshift({
        id: `bm-${crypto3.randomUUID().slice(0, 10)}`,
        userId: req.user.id,
        locationId: loc.id,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      store.evaluateAchievements(req.user.id);
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });
  api.delete("/me/bookmarks/:locationId", requireAuth, (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.locationId));
    const targetId = loc?.id ?? String(req.params.locationId);
    const idx = store.bookmarks.findIndex((b) => b.userId === req.user.id && b.locationId === targetId);
    if (idx === -1) return next(new AppError(404, "NOT_FOUND", "Bookmark not found."));
    store.bookmarks.splice(idx, 1);
    return res.status(204).end();
  });
  api.post("/submissions", requireAuth, submissionLimiter, (req, res, next) => {
    try {
      const input = parseBody(submissionCreateSchema, req.body);
      if (input.locationId && !store.findLocationByKey(input.locationId)) {
        throw new AppError(400, "BAD_REQUEST", "Referenced location does not exist.");
      }
      const id = `sub-${crypto3.randomUUID().slice(0, 10)}`;
      const loc = input.locationId ? store.findLocationByKey(input.locationId) : void 0;
      const sub = {
        id,
        userId: req.user.id,
        locationId: loc?.id ?? null,
        type: input.type,
        title: input.title,
        description: input.description,
        sourceUrl: input.sourceUrl ?? null,
        sourceName: input.sourceName || null,
        rightsConfirmed: true,
        status: "PENDING",
        reviewerId: null,
        reviewNotes: null,
        promotedTo: null,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        reviewedAt: null
      };
      store.submissions.set(id, sub);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "submission.created",
        entityType: "UserSubmission",
        entityId: id,
        metadata: { type: sub.type, locationId: sub.locationId },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ submission: store.mapSubmissionDTO(sub) });
    } catch (err) {
      next(err);
    }
  });
  api.get("/submissions/mine", requireAuth, (req, res) => {
    const items = [...store.submissions.values()].filter((s) => s.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((s) => store.mapSubmissionDTO(s));
    res.json({ submissions: items });
  });
  const admin = express.Router();
  admin.use(requireRole(ADMIN_ROLES));
  admin.get("/stats", (_req, res) => {
    const locs = [...store.locations.values()];
    const cams = [...store.cameras.values()];
    const subs = [...store.submissions.values()];
    res.json({
      locations: locs.length,
      activeLocations: locs.filter((l) => !l.quarantine).length,
      quarantinedLocations: locs.filter((l) => l.quarantine).length,
      events: locs.reduce((acc, l) => acc + l.events.length, 0),
      claims: locs.reduce((acc, l) => acc + l.claims.length, 0),
      sources: store.sources.size,
      totalCameras: cams.length,
      authorizedPublicCameras: cams.filter((c) => c.active && c.authorizationState === "AUTHORIZED" && c.lastKnownStatus !== "OFFLINE").length,
      pendingCameras: cams.filter((c) => c.authorizationState === "PENDING_REVIEW").length,
      arModels: store.arModels.size,
      arExperiences: store.arExperiences.size,
      pendingSubmissions: subs.filter((s) => s.status === "PENDING").length,
      users: store.users.size,
      auditEntries: store.auditLogs.length
    });
  });
  admin.get("/audit-logs", (req, res) => {
    const limit = Number(req.query.limit ?? 50);
    const offset = Number(req.query.offset ?? 0);
    const action = typeof req.query.action === "string" ? req.query.action : void 0;
    res.json(store.getAuditLogs({ limit, offset, action }));
  });
  admin.get("/locations", (_req, res) => {
    const items = [...store.locations.values()].map((l) => ({
      ...store.getLocationSummary(l, "en"),
      quarantine: l.quarantine
    }));
    res.json({ items });
  });
  admin.post("/locations", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const input = parseBody(locationCreateSchema, req.body);
      if (store.findLocationByKey(input.slug)) {
        throw new AppError(409, "CONFLICT", "A location with this slug already exists.");
      }
      const id = `loc-${crypto3.randomUUID().slice(0, 8)}`;
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const loc = {
        id,
        slug: input.slug,
        accessionCode: `HAR-CUS-${String(store.locations.size + 1).padStart(3, "0")}`,
        officialName: input.officialName,
        altNames: input.altNames,
        historicalNames: input.historicalNames,
        description: input.description,
        city: input.city,
        region: input.region,
        country: input.country,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        elevationM: null,
        category: input.category,
        periodSlug: input.periodSlug,
        periodLabel: input.periodLabel,
        constructionDateText: input.constructionDateText,
        datePrecision: input.datePrecision,
        currentCondition: input.currentCondition,
        historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
        verificationStatus: input.verificationStatus,
        confidence: input.confidence,
        wikidataId: input.wikidataId ?? null,
        wikipediaUrl: input.wikipediaUrl ?? null,
        thumbnailUrl: null,
        quarantine: false,
        lastVerifiedAt: now,
        updatedAt: now,
        translations: {
          en: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel
          },
          tr: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel
          },
          ar: {
            name: input.officialName,
            description: input.description,
            historicalSignificance: input.historicalSignificance || input.description.slice(0, 140),
            periodLabel: input.periodLabel
          }
        },
        presentInfo: {
          presentName: input.officialName,
          accessibility: "Verify locally before visiting.",
          openingHours: "Check official site notices.",
          restorationStatus: input.currentCondition,
          visitorInfo: "Curator-submitted entry.",
          recentUpdates: "Added via HeritageAR Editorial Console.",
          officialUrl: input.wikipediaUrl ?? null
        },
        events: [],
        claims: [],
        media: [],
        comparisons: []
      };
      store.locations.set(id, loc);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "location.created",
        entityType: "Location",
        entityId: id,
        metadata: { slug: loc.slug },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ location: store.getLocationSummary(loc) });
    } catch (err) {
      next(err);
    }
  });
  admin.post("/locations/:id/quarantine", requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc) return next(new AppError(404, "NOT_FOUND", "Location not found."));
    loc.quarantine = true;
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "location.quarantined",
      entityType: "Location",
      entityId: loc.id,
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  admin.post("/locations/:id/restore", requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    const loc = store.findLocationByKey(String(req.params.id));
    if (!loc) return next(new AppError(404, "NOT_FOUND", "Location not found."));
    loc.quarantine = false;
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "location.restored",
      entityType: "Location",
      entityId: loc.id,
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  admin.get("/cameras", (_req, res) => {
    const list = [...store.cameras.values()].map((c) => ({
      ...store.mapCameraDTO(c),
      active: c.active,
      verificationNotes: c.verificationNotes,
      verifiedBy: c.verifiedBy
    }));
    res.json({ cameras: list });
  });
  admin.post("/cameras", requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    try {
      if (req.body?.authorizationState === "AUTHORIZED") {
        throw new AppError(
          400,
          "BAD_REQUEST",
          "New cameras cannot be created as AUTHORIZED. Independent admin authorization with notes is required."
        );
      }
      const input = parseBody(cameraCreateSchema, req.body);
      const id = `cam-${crypto3.randomUUID().slice(0, 8)}`;
      const loc = input.locationId ? store.findLocationByKey(input.locationId) : void 0;
      const cam = {
        id,
        locationId: loc?.id ?? null,
        name: input.name,
        publisher: input.publisher,
        publisherWebsite: input.publisherWebsite,
        category: input.category,
        latitude: input.latitude,
        longitude: input.longitude,
        viewerPageUrl: input.viewerPageUrl,
        streamUrl: input.streamUrl ?? null,
        streamType: input.streamType,
        embeddable: input.embeddable,
        accessConditions: input.accessConditions,
        license: input.license,
        coverage: input.coverage,
        authorizationState: input.authorizationState,
        lastKnownStatus: "NOT_VERIFIED",
        active: true,
        verificationNotes: input.verificationNotes,
        verifiedBy: null,
        lastVerifiedAt: null,
        lastCheckedAt: null
      };
      store.cameras.set(id, cam);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "camera.created",
        entityType: "CameraSource",
        entityId: id,
        metadata: { authorizationState: cam.authorizationState, publisher: cam.publisher },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ id, authorizationState: cam.authorizationState });
    } catch (err) {
      next(err);
    }
  });
  admin.patch("/cameras/:id", requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, "NOT_FOUND", "Camera not found.");
      const input = parseBody(cameraUpdateSchema, req.body);
      Object.assign(cam, input);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "camera.updated",
        entityType: "CameraSource",
        entityId: cam.id,
        ipHash: hashIp(req.ip)
      });
      res.json({ camera: store.mapCameraDTO(cam) });
    } catch (err) {
      next(err);
    }
  });
  admin.delete("/cameras/:id", requireRole(CAMERA_MANAGER_ROLES), (req, res, next) => {
    const cam = store.cameras.get(String(req.params.id));
    if (!cam) return next(new AppError(404, "NOT_FOUND", "Camera not found."));
    cam.active = false;
    cam.authorizationState = "REVOKED";
    cam.lastKnownStatus = "NOT_VERIFIED";
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "camera.revoked",
      entityType: "CameraSource",
      entityId: cam.id,
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  admin.patch("/cameras/:id/authorization", requireRole(SYSTEM_ADMIN_ROLES), (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, "NOT_FOUND", "Camera not found.");
      const input = parseBody(cameraAuthorizationSchema, req.body);
      if (input.authorizationState === "AUTHORIZED" && !input.notes?.trim()) {
        throw new AppError(400, "BAD_REQUEST", "Non-blank verification notes are required to authorize a camera.");
      }
      cam.authorizationState = input.authorizationState;
      if (input.notes) cam.verificationNotes = input.notes;
      cam.lastVerifiedAt = (/* @__PURE__ */ new Date()).toISOString();
      cam.verifiedBy = req.user.email;
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: `camera.authorization.${input.authorizationState.toLowerCase()}`,
        entityType: "CameraSource",
        entityId: cam.id,
        metadata: { notes: input.notes ?? null },
        ipHash: hashIp(req.ip)
      });
      res.json({
        id: cam.id,
        authorizationState: cam.authorizationState,
        lastVerifiedAt: cam.lastVerifiedAt
      });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/cameras/:id/health", (req, res, next) => {
    const cam = store.cameras.get(String(req.params.id));
    if (!cam) return next(new AppError(404, "NOT_FOUND", "Camera not found."));
    const history = store.cameraHealthChecks.get(cam.id) ?? [];
    return res.json({ history: history.slice(0, 50) });
  });
  admin.post("/cameras/:id/check", requireRole(CAMERA_MANAGER_ROLES), async (req, res, next) => {
    try {
      const cam = store.cameras.get(String(req.params.id));
      if (!cam) throw new AppError(404, "NOT_FOUND", "Camera not found.");
      const timeoutMs = Math.min(15e3, Math.max(1500, Number(process.env.CAMERA_CHECK_TIMEOUT_MS ?? 8e3)));
      let status = "OFFLINE";
      let httpStatus = null;
      let latencyMs = 0;
      let note = "";
      try {
        const result = await safeFetchExternalPage(cam.viewerPageUrl, timeoutMs, 3);
        httpStatus = result.status;
        latencyMs = result.latencyMs;
        if (result.status >= 200 && result.status < 300) {
          status = "AVAILABLE";
          note = `Publisher page responded HTTP ${result.status} (${result.redirectsFollowed} redirect hop(s) validated).`;
        } else if (result.status === 429 || result.status >= 500) {
          status = "TEMPORARILY_UNAVAILABLE";
          note = `Publisher page returned HTTP ${result.status}.`;
        } else {
          status = "OFFLINE";
          note = `Publisher page returned HTTP ${result.status}.`;
        }
      } catch (err) {
        status = "OFFLINE";
        note = err instanceof Error ? `Reachability check failed: ${err.message}` : "Network error during check.";
      }
      const checkedAt = (/* @__PURE__ */ new Date()).toISOString();
      cam.lastKnownStatus = status;
      cam.lastCheckedAt = checkedAt;
      const list = store.cameraHealthChecks.get(cam.id) ?? [];
      list.unshift({
        id: `hc-${crypto3.randomUUID().slice(0, 8)}`,
        cameraId: cam.id,
        checkedAt,
        status,
        httpStatus,
        latencyMs,
        note
      });
      store.cameraHealthChecks.set(cam.id, list.slice(0, 50));
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "camera.checked",
        entityType: "CameraSource",
        entityId: cam.id,
        metadata: { status, httpStatus },
        ipHash: hashIp(req.ip)
      });
      res.json({ status, httpStatus, latencyMs, note });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/ar", (_req, res) => {
    res.json({
      models: [...store.arModels.values()],
      experiences: [...store.arExperiences.values()]
    });
  });
  admin.post("/models", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const input = parseBody(arModelCreateSchema, req.body);
      const id = `arm-${crypto3.randomUUID().slice(0, 8)}`;
      const model = {
        id,
        title: input.title,
        format: input.format,
        url: input.url ?? null,
        creator: input.creator,
        sourceMaterial: input.sourceMaterial,
        reconstructionMethod: input.reconstructionMethod,
        periodLabel: input.periodLabel,
        architecturalReferences: input.architecturalReferences,
        estimatedAccuracy: input.estimatedAccuracy,
        knownUncertainties: input.knownUncertainties,
        license: input.license,
        licenseUrl: input.licenseUrl ?? null,
        version: input.version,
        verificationStatus: input.verificationStatus
      };
      store.arModels.set(id, model);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "model.created",
        entityType: "ArModel",
        entityId: id,
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ model });
    } catch (err) {
      next(err);
    }
  });
  admin.post("/locations/:id/ar-experiences", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const loc = store.findLocationByKey(String(req.params.id));
      if (!loc) throw new AppError(404, "NOT_FOUND", "Location not found.");
      const input = parseBody(arExperienceCreateSchema, req.body);
      const model = store.arModels.get(input.modelId);
      if (!model) throw new AppError(400, "BAD_REQUEST", "Referenced AR model does not exist.");
      const id = `arx-${crypto3.randomUUID().slice(0, 8)}`;
      const exp = {
        id,
        locationId: loc.id,
        title: input.title,
        periodLabel: input.periodLabel,
        anchorType: input.anchorType,
        supportedDevices: input.supportedDevices,
        verificationStatus: input.verificationStatus,
        version: input.version,
        preset: input.preset ?? "domed-basilica",
        model
      };
      store.arExperiences.set(id, exp);
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "ar_experience.created",
        entityType: "ArExperience",
        entityId: id,
        metadata: { locationId: loc.id, modelId: model.id },
        ipHash: hashIp(req.ip)
      });
      res.status(201).json({ experience: exp });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/submissions", (req, res) => {
    const status = typeof req.query.status === "string" && req.query.status ? req.query.status : void 0;
    const items = [...store.submissions.values()].filter((s) => !status || s.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((s) => store.mapSubmissionDTO(s));
    res.json({ submissions: items });
  });
  admin.post("/submissions/:id/moderate", requireRole(MEDIA_MODERATOR_ROLES), (req, res, next) => {
    try {
      const sub = store.submissions.get(String(req.params.id));
      if (!sub) throw new AppError(404, "NOT_FOUND", "Submission not found.");
      const input = parseBody(moderateSubmissionSchema, req.body);
      if (sub.status === input.decision) {
        throw new AppError(400, "BAD_REQUEST", "Submission is already in that status.");
      }
      sub.status = input.decision;
      sub.reviewerId = req.user.id;
      sub.reviewNotes = input.reviewNotes ?? null;
      sub.reviewedAt = (/* @__PURE__ */ new Date()).toISOString();
      store.pushNotification(
        sub.userId,
        "MODERATION",
        `Submission ${input.decision.toLowerCase()}: ${sub.title}`,
        input.reviewNotes || `Moderators updated your contribution to ${input.decision}.`
      );
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: `submission.${input.decision.toLowerCase()}`,
        entityType: "UserSubmission",
        entityId: sub.id,
        metadata: { notes: input.reviewNotes ?? null },
        ipHash: hashIp(req.ip)
      });
      res.json({ id: sub.id, status: sub.status });
    } catch (err) {
      next(err);
    }
  });
  admin.post("/submissions/:id/promote", requireRole(CONTENT_WRITER_ROLES), (req, res, next) => {
    try {
      const sub = store.submissions.get(String(req.params.id));
      if (!sub) throw new AppError(404, "NOT_FOUND", "Submission not found.");
      if (sub.status !== "APPROVED") {
        throw new AppError(400, "BAD_REQUEST", "Only APPROVED submissions can be promoted to draft content.");
      }
      if (!sub.locationId) {
        throw new AppError(400, "BAD_REQUEST", "Submission must be linked to a location before promotion.");
      }
      const loc = store.locations.get(sub.locationId);
      if (!loc) throw new AppError(404, "NOT_FOUND", "Linked location not found.");
      const input = parseBody(promoteSubmissionSchema, req.body);
      const srcId = `src-sub-${sub.id}`;
      store.sources.set(srcId, {
        id: srcId,
        title: sub.sourceName || sub.title,
        publisher: "Community submission (curator promoted)",
        url: sub.sourceUrl,
        sourceType: "COMMUNITY_SUBMISSION",
        license: "Contributor rights confirmed"
      });
      if (input.target === "claim") {
        loc.claims.push({
          id: `cl-sub-${crypto3.randomUUID().slice(0, 6)}`,
          text: `${sub.title}: ${sub.description}`,
          verificationStatus: "SINGLE_SOURCE",
          confidence: "MEDIUM",
          sourceId: srcId
        });
        sub.promotedTo = `claim:${loc.slug}`;
      } else {
        loc.events.push({
          id: `ev-sub-${crypto3.randomUUID().slice(0, 6)}`,
          title: sub.title,
          description: sub.description,
          startYear: input.startYear ?? null,
          endYear: input.startYear ?? null,
          datePrecision: input.startYear ? "EXACT_YEAR" : "UNKNOWN",
          periodLabel: "Community Draft",
          confidence: "MEDIUM",
          verificationStatus: "UNVERIFIED",
          sourceId: srcId
        });
        sub.promotedTo = `event:${loc.slug}`;
      }
      store.writeAudit({
        actorId: req.user.id,
        actorEmail: req.user.email,
        action: "submission.promoted",
        entityType: "UserSubmission",
        entityId: sub.id,
        metadata: { target: input.target, locationId: loc.id },
        ipHash: hashIp(req.ip)
      });
      res.json({ id: sub.id, promotedTo: sub.promotedTo });
    } catch (err) {
      next(err);
    }
  });
  admin.get("/users", requireRole(SYSTEM_ADMIN_ROLES), (_req, res) => {
    res.json({ users: [...store.users.values()].map((u) => store.toUserDTO(u)) });
  });
  admin.patch("/users/:id/role", requireRole(["SUPER_ADMIN"]), (req, res, next) => {
    const target = store.users.get(String(req.params.id));
    if (!target) return next(new AppError(404, "NOT_FOUND", "User not found."));
    const nextRole = req.body?.role;
    if (!ROLES.includes(nextRole)) {
      return next(new AppError(400, "BAD_REQUEST", "Invalid role."));
    }
    target.role = nextRole;
    store.writeAudit({
      actorId: req.user.id,
      actorEmail: req.user.email,
      action: "user.role_changed",
      entityType: "User",
      entityId: target.id,
      metadata: { role: nextRole },
      ipHash: hashIp(req.ip)
    });
    return res.status(204).end();
  });
  api.use("/admin", admin);
  app.use("/api/v1", api);
  app.use((err, _req, res, _next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({
        error: {
          code: err.code,
          message: err.message,
          ...err.details ? { details: err.details } : {}
        }
      });
    }
    if (err instanceof SyntaxError && "status" in err && err.status === 400) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "Malformed JSON request body."
        }
      });
    }
    console.error("[HeritageAR] Unexpected server error:", err instanceof Error ? err.message : "unknown");
    return res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred."
      }
    });
  });
  return { app, store };
}

// server.ts
async function start() {
  const { app } = await createApp();
  const port = Number(process.env.PORT ?? 3e3);
  const host = "0.0.0.0";
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    const assetsDir = path.resolve(process.cwd(), "src/assets");
    if (fs.existsSync(assetsDir)) {
      app.use("/src/assets", express2.static(assetsDir));
    }
    app.use(express2.static(distDir));
    app.use((req, res, next) => {
      if (req.method === "GET" && !req.path.startsWith("/api/") && !req.path.startsWith("/health")) {
        return res.sendFile(path.join(distDir, "index.html"));
      }
      return next();
    });
  }
  app.listen(port, host, () => {
    console.log(`HeritageAR listening on http://${host}:${port} (${isProd ? "production" : "development"})`);
  });
}
start().catch((err) => {
  console.error("Failed to start HeritageAR server:", err);
  process.exit(1);
});
