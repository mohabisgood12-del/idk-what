import { Country, State, City } from 'country-state-city';
import { WORLD_DISTRICTS, type DistrictEntry } from '../data/worldDistricts.ts';

export type GlobalRegion =
  | 'Europe'
  | 'Asia'
  | 'Americas'
  | 'MENA'
  | 'Africa'
  | 'Oceania'
  | 'Türkiye';

export interface GlobalCountryDTO {
  isoCode: string;
  name: string;
  flag: string;
  region: GlobalRegion;
  lat: number;
  lng: number;
  stateCount: number;
  cityCount: number;
}

export interface GlobalStateDTO {
  isoCode: string;
  countryCode: string;
  countryName: string;
  name: string;
  region: GlobalRegion;
  lat: number;
  lng: number;
  cityCount: number;
}

export interface GlobalCityDTO {
  id: string;
  name: string;
  stateName: string;
  stateCode: string;
  countryName: string;
  countryCode: string;
  countryFlag: string;
  region: GlobalRegion;
  lat: number;
  lng: number;
  kind: 'province' | 'district' | 'city' | 'neighborhood';
}

export interface GlobalDirectoryStats {
  countries: number;
  states: number;
  cities: number;
  curatedHighlights: number;
  turkeyProvinceCount: number;
}

const MENA_CODES = new Set([
  'AE', 'BH', 'DZ', 'EG', 'IL', 'IQ', 'IR', 'JO', 'KW', 'LB', 'LY',
  'MA', 'OM', 'PS', 'QA', 'SA', 'SD', 'SY', 'TN', 'YE',
]);

const EUROPE_CODES = new Set([
  'AD', 'AL', 'AT', 'AX', 'BA', 'BE', 'BG', 'BY', 'CH', 'CY', 'CZ', 'DE',
  'DK', 'EE', 'ES', 'FI', 'FO', 'FR', 'GB', 'GG', 'GI', 'GR', 'HR', 'HU',
  'IE', 'IM', 'IS', 'IT', 'JE', 'LI', 'LT', 'LU', 'LV', 'MC', 'MD', 'ME',
  'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'RU', 'SE', 'SI', 'SJ',
  'SK', 'SM', 'UA', 'VA', 'XK',
]);

const ASIA_CODES = new Set([
  'AF', 'AM', 'AZ', 'BD', 'BN', 'BT', 'CN', 'GE', 'HK', 'ID', 'IN', 'IO',
  'JP', 'KG', 'KH', 'KP', 'KR', 'KZ', 'LA', 'LK', 'MM', 'MN', 'MO', 'MV',
  'MY', 'NP', 'PH', 'PK', 'SG', 'TH', 'TJ', 'TL', 'TM', 'TW', 'UZ', 'VN',
]);

const AMERICAS_CODES = new Set([
  'AG', 'AI', 'AR', 'AW', 'BB', 'BL', 'BM', 'BO', 'BQ', 'BR', 'BS', 'BZ',
  'CA', 'CL', 'CO', 'CR', 'CU', 'CW', 'DM', 'DO', 'EC', 'FK', 'GD', 'GF',
  'GL', 'GP', 'GS', 'GT', 'GY', 'HN', 'HT', 'JM', 'KN', 'KY', 'LC', 'MF',
  'MQ', 'MS', 'MX', 'NI', 'PA', 'PE', 'PM', 'PR', 'PY', 'SR', 'SV', 'SX',
  'TC', 'TT', 'US', 'UY', 'VC', 'VE', 'VG', 'VI',
]);

const OCEANIA_CODES = new Set([
  'AS', 'AU', 'CC', 'CK', 'CX', 'FJ', 'FM', 'GU', 'KI', 'MH', 'MP', 'NC',
  'NF', 'NR', 'NU', 'NZ', 'PF', 'PG', 'PN', 'PW', 'SB', 'TK', 'TO', 'TV',
  'UM', 'VU', 'WF', 'WS',
]);

const AFRICA_CODES = new Set([
  'AO', 'BF', 'BI', 'BJ', 'BW', 'CD', 'CF', 'CG', 'CI', 'CM', 'CV', 'DJ',
  'EH', 'ER', 'ET', 'GA', 'GH', 'GM', 'GN', 'GQ', 'GW', 'KE', 'KM', 'LR',
  'LS', 'MG', 'ML', 'MR', 'MU', 'MW', 'MZ', 'NA', 'NE', 'NG', 'RE', 'RW',
  'SC', 'SH', 'SL', 'SN', 'SO', 'SS', 'ST', 'SZ', 'TD', 'TF', 'TG', 'TZ',
  'UG', 'YT', 'ZA', 'ZM', 'ZW',
]);

function normalizeSearch(value: string): string {
  return value
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function classifyRegion(isoCode: string, tzZone?: string, lat?: number, lng?: number): GlobalRegion {
  if (isoCode === 'TR') return 'Türkiye';
  if (MENA_CODES.has(isoCode)) return 'MENA';
  if (EUROPE_CODES.has(isoCode)) return 'Europe';
  if (ASIA_CODES.has(isoCode)) return 'Asia';
  if (AMERICAS_CODES.has(isoCode)) return 'Americas';
  if (OCEANIA_CODES.has(isoCode)) return 'Oceania';
  if (AFRICA_CODES.has(isoCode)) return 'Africa';

  const zone = tzZone ?? '';
  if (zone.startsWith('Europe/')) return 'Europe';
  if (zone.startsWith('America/')) return 'Americas';
  if (zone.startsWith('Asia/')) return 'Asia';
  if (zone.startsWith('Africa/')) return 'Africa';
  if (zone.startsWith('Australia/') || zone.startsWith('Pacific/')) return 'Oceania';

  if (typeof lng === 'number' && lng < -25) return 'Americas';
  if (typeof lat === 'number' && lat > 35 && typeof lng === 'number' && lng >= -25 && lng <= 45) return 'Europe';
  if (typeof lng === 'number' && lng >= 110 && typeof lat === 'number' && lat < -8) return 'Oceania';
  return 'Asia';
}

interface IndexedCity extends GlobalCityDTO {
  searchKey: string;
  nameNorm: string;
}

interface IndexedCountry extends GlobalCountryDTO {
  searchKey: string;
}

interface IndexedState extends GlobalStateDTO {
  searchKey: string;
}

interface DirectoryIndex {
  countries: IndexedCountry[];
  countryByCode: Map<string, IndexedCountry>;
  statesByCountry: Map<string, IndexedState[]>;
  citiesByCountryState: Map<string, IndexedCity[]>;
  citiesByCountry: Map<string, IndexedCity[]>;
  cityById: Map<string, IndexedCity>;
  allCities: IndexedCity[];
  curatedDistricts: DistrictEntry[];
  turkeyProvinceCount: number;
  totalStates: number;
}

let cachedIndex: DirectoryIndex | null = null;

function safeCoord(raw: string | null | undefined, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function getIndex(): DirectoryIndex {
  if (cachedIndex) return cachedIndex;

  const rawCountries = Country.getAllCountries();
  const rawStates = State.getAllStates();
  const rawCities = City.getAllCities();

  const countryByCode = new Map<string, IndexedCountry>();
  const countries: IndexedCountry[] = [];

  for (const c of rawCountries) {
    const lat = safeCoord(c.latitude);
    const lng = safeCoord(c.longitude);
    const region = classifyRegion(c.isoCode, c.timezones?.[0]?.zoneName, lat, lng);
    const entry: IndexedCountry = {
      isoCode: c.isoCode,
      name: c.name,
      flag: c.flag || '',
      region,
      lat,
      lng,
      stateCount: 0,
      cityCount: 0,
      searchKey: normalizeSearch(`${c.name} ${c.isoCode} ${region}`),
    };
    countries.push(entry);
    countryByCode.set(c.isoCode, entry);
  }

  const statesByCountry = new Map<string, IndexedState[]>();
  const stateMap = new Map<string, IndexedState>();

  for (const s of rawStates) {
    const country = countryByCode.get(s.countryCode);
    if (!country) continue;
    const lat = safeCoord(s.latitude, country.lat);
    const lng = safeCoord(s.longitude, country.lng);
    const st: IndexedState = {
      isoCode: s.isoCode,
      countryCode: s.countryCode,
      countryName: country.name,
      name: s.name,
      region: country.region,
      lat,
      lng,
      cityCount: 0,
      searchKey: normalizeSearch(`${s.name} ${s.isoCode} ${country.name}`),
    };
    country.stateCount += 1;
    stateMap.set(`${s.countryCode}|${s.isoCode}`, st);
    const arr = statesByCountry.get(s.countryCode) ?? [];
    arr.push(st);
    statesByCountry.set(s.countryCode, arr);
  }

  for (const arr of statesByCountry.values()) {
    arr.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }

  const citiesByCountryState = new Map<string, IndexedCity[]>();
  const citiesByCountry = new Map<string, IndexedCity[]>();
  const allCities: IndexedCity[] = [];
  const seenKeys = new Set<string>();

  // Insert curated highlights first (boroughs/districts like Kadıköy, Shibuya, Montmartre)
  const countryCodeByName = new Map<string, string>();
  for (const c of countries) {
    countryCodeByName.set(normalizeSearch(c.name), c.isoCode);
  }
  countryCodeByName.set('turkiye', 'TR');
  countryCodeByName.set('turkey', 'TR');
  countryCodeByName.set('usa', 'US');
  countryCodeByName.set('uk', 'GB');
  countryCodeByName.set('england', 'GB');
  countryCodeByName.set('uae', 'AE');
  countryCodeByName.set('czechia', 'CZ');
  countryCodeByName.set('south korea', 'KR');
  countryCodeByName.set('russia', 'RU');
  countryCodeByName.set('vietnam', 'VN');

  const cleanAdminKey = (val: string) =>
    normalizeSearch(val)
      .replace(/\b(province|prefecture|state|region|governorate|department|county|district|municipality|metropolitan|oblast|il|ili|ilcesi|ku|city)\b/g, '')
      .replace(/[^a-z0-9]/g, '');

  const seenCoordName = new Set<string>();

  for (let i = 0; i < WORLD_DISTRICTS.length; i += 1) {
    const d = WORLD_DISTRICTS[i];
    const cCode = d.region === 'Türkiye'
      ? 'TR'
      : countryCodeByName.get(normalizeSearch(d.country)) ?? 'XX';
    const country = countryByCode.get(cCode);
    const nameNorm = normalizeSearch(d.name);
    const dedupeKey = `${cCode}|${nameNorm}|${cleanAdminKey(d.parent)}`;
    const coordKey = `${cCode}|${nameNorm}|${Math.round(d.lat * 10)}|${Math.round(d.lng * 10)}`;
    if (seenKeys.has(dedupeKey) || seenCoordName.has(coordKey)) continue;
    seenKeys.add(dedupeKey);
    seenCoordName.add(coordKey);

    const item: IndexedCity = {
      id: `cur-${i}-${cCode}`,
      name: d.name,
      stateName: d.parent,
      stateCode: '',
      countryName: country?.name ?? d.country,
      countryCode: cCode,
      countryFlag: country?.flag ?? '',
      region: d.region,
      lat: d.lat,
      lng: d.lng,
      kind: d.kind,
      nameNorm,
      searchKey: normalizeSearch(`${d.name} ${d.parent} ${d.country} ${d.region}`),
    };
    allCities.push(item);
    if (country) {
      country.cityCount += 1;
      const list = citiesByCountry.get(cCode) ?? [];
      list.push(item);
      citiesByCountry.set(cCode, list);
    }
  }

  for (let i = 0; i < rawCities.length; i += 1) {
    const c = rawCities[i];
    const country = countryByCode.get(c.countryCode);
    if (!country) continue;
    const state = stateMap.get(`${c.countryCode}|${c.stateCode}`);
    const stateName = state?.name ?? country.name;
    const lat = safeCoord(c.latitude, state?.lat ?? country.lat);
    const lng = safeCoord(c.longitude, state?.lng ?? country.lng);

    const nameNorm = normalizeSearch(c.name);
    const stateNorm = normalizeSearch(stateName);
    const dedupeKey = `${c.countryCode}|${nameNorm}|${cleanAdminKey(stateName)}`;
    const coordKey = `${c.countryCode}|${nameNorm}|${Math.round(lat * 10)}|${Math.round(lng * 10)}`;
    if (seenKeys.has(dedupeKey) || seenCoordName.has(coordKey)) continue;
    seenKeys.add(dedupeKey);
    seenCoordName.add(coordKey);

    const item: IndexedCity = {
      id: `${c.countryCode}-${c.stateCode}-${i}`,
      name: c.name,
      stateName,
      stateCode: c.stateCode,
      countryName: country.name,
      countryCode: c.countryCode,
      countryFlag: country.flag,
      region: country.region,
      lat,
      lng,
      kind: 'district',
      nameNorm,
      searchKey: `${nameNorm} ${stateNorm} ${country.searchKey}`,
    };

    allCities.push(item);
    country.cityCount += 1;
    if (state) {
      state.cityCount += 1;
      const csKey = `${c.countryCode}|${c.stateCode}`;
      const csArr = citiesByCountryState.get(csKey) ?? [];
      csArr.push(item);
      citiesByCountryState.set(csKey, csArr);
    }
    const cArr = citiesByCountry.get(c.countryCode) ?? [];
    cArr.push(item);
    citiesByCountry.set(c.countryCode, cArr);
  }

  countries.sort((a, b) => a.name.localeCompare(b.name, 'en'));

  const turkeyProvinceCount = WORLD_DISTRICTS.filter(
    (d) => d.region === 'Türkiye' && d.kind === 'province',
  ).length;

  const cityById = new Map<string, IndexedCity>();
  for (let i = 0; i < allCities.length; i += 1) {
    cityById.set(allCities[i].id, allCities[i]);
  }

  cachedIndex = {
    countries,
    countryByCode,
    statesByCountry,
    citiesByCountryState,
    citiesByCountry,
    cityById,
    allCities,
    curatedDistricts: WORLD_DISTRICTS,
    turkeyProvinceCount,
    totalStates: stateMap.size,
  };

  return cachedIndex;
}

export function getGlobalDirectoryStats(): GlobalDirectoryStats {
  const idx = getIndex();
  return {
    countries: idx.countries.length,
    states: idx.totalStates,
    cities: idx.allCities.length,
    curatedHighlights: idx.curatedDistricts.length,
    turkeyProvinceCount: idx.turkeyProvinceCount,
  };
}

export function listGlobalCountries(params: { region?: string; q?: string } = {}): GlobalCountryDTO[] {
  const idx = getIndex();
  const region = params.region && params.region !== 'ALL' ? params.region : '';
  const qNorm = params.q ? normalizeSearch(params.q) : '';

  return idx.countries
    .filter((c) => {
      if (region && c.region !== region) return false;
      if (qNorm && !c.searchKey.includes(qNorm)) return false;
      return true;
    })
    .map(({ searchKey: _sk, ...rest }) => rest);
}

export function listGlobalStates(countryCode: string, q?: string): GlobalStateDTO[] {
  const idx = getIndex();
  const code = countryCode.trim().toUpperCase();
  const arr = idx.statesByCountry.get(code) ?? [];
  const qNorm = q ? normalizeSearch(q) : '';

  return arr
    .filter((s) => !qNorm || s.searchKey.includes(qNorm))
    .map(({ searchKey: _sk, ...rest }) => rest);
}

export function listAllGlobalProvinces(params: {
  region?: string;
  countryCode?: string;
  q?: string;
  limit?: number;
  offset?: number;
} = {}): { items: GlobalStateDTO[]; total: number; limit: number; offset: number } {
  const idx = getIndex();
  const region = params.region && params.region !== 'ALL' ? params.region : '';
  const countryCode = params.countryCode?.trim().toUpperCase() || '';
  const qNorm = params.q ? normalizeSearch(params.q) : '';
  const limit = Math.min(Math.max(Number(params.limit) || 120, 1), 300);
  const offset = Math.max(Number(params.offset) || 0, 0);

  const exact: IndexedState[] = [];
  const prefix: IndexedState[] = [];
  const rest: IndexedState[] = [];

  const pools: IndexedState[][] = countryCode
    ? [idx.statesByCountry.get(countryCode) ?? []]
    : [...idx.statesByCountry.values()];

  for (let p = 0; p < pools.length; p += 1) {
    const arr = pools[p];
    for (let i = 0; i < arr.length; i += 1) {
      const s = arr[i];
      if (region && s.region !== region) continue;
      if (qNorm) {
        const nameNorm = normalizeSearch(s.name);
        if (nameNorm === qNorm) exact.push(s);
        else if (nameNorm.startsWith(qNorm)) prefix.push(s);
        else if (s.searchKey.includes(qNorm)) rest.push(s);
      } else {
        rest.push(s);
      }
    }
  }

  const merged = qNorm ? [...exact, ...prefix, ...rest] : rest;
  return {
    items: merged.slice(offset, offset + limit).map(({ searchKey: _sk, ...s }) => s),
    total: merged.length,
    limit,
    offset,
  };
}

export function listGlobalCities(params: {
  countryCode?: string;
  stateCode?: string;
  region?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): { items: GlobalCityDTO[]; total: number; limit: number; offset: number } {
  const idx = getIndex();
  const countryCode = params.countryCode?.trim().toUpperCase() || '';
  const stateCode = params.stateCode?.trim().toUpperCase() || '';
  const region = params.region && params.region !== 'ALL' ? params.region : '';
  const qNorm = params.q ? normalizeSearch(params.q) : '';
  const limit = Math.min(Math.max(Number(params.limit) || 120, 1), 500);
  const offset = Math.max(Number(params.offset) || 0, 0);

  let pool: IndexedCity[];
  if (countryCode && stateCode) {
    pool = idx.citiesByCountryState.get(`${countryCode}|${stateCode}`) ?? [];
  } else if (countryCode) {
    pool = idx.citiesByCountry.get(countryCode) ?? [];
  } else {
    pool = idx.allCities;
  }

  // If no query and no country filter, filter region directly across indexed pool
  const exactMatches: IndexedCity[] = [];
  const prefixMatches: IndexedCity[] = [];
  const otherMatches: IndexedCity[] = [];

  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    if (region && item.region !== region) continue;
    if (qNorm) {
      if (item.nameNorm === qNorm) {
        exactMatches.push(item);
      } else if (item.nameNorm.startsWith(qNorm)) {
        prefixMatches.push(item);
      } else if (item.searchKey.includes(qNorm)) {
        otherMatches.push(item);
      }
    } else {
      otherMatches.push(item);
    }
  }

  const merged = qNorm ? [...exactMatches, ...prefixMatches, ...otherMatches] : otherMatches;
  const slice = merged.slice(offset, offset + limit).map(({ searchKey: _sk, nameNorm: _nn, ...rest }) => rest);

  return {
    items: slice,
    total: merged.length,
    limit,
    offset,
  };
}

export function queryWorldDistrictsCompat(params: {
  region?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): {
  districts: DistrictEntry[];
  total: number;
  allTotal: number;
  countriesTotal: number;
  statesTotal: number;
  turkeyProvinceCount: number;
} {
  const idx = getIndex();
  const limit = Math.min(Math.max(Number(params.limit) || 240, 1), 600);
  const offset = Math.max(Number(params.offset) || 0, 0);

  const res = listGlobalCities({
    region: params.region,
    q: params.q,
    limit,
    offset,
  });

  const districts: DistrictEntry[] = res.items.map((c) => ({
    name: c.name,
    parent: c.stateName && c.stateName !== c.countryName ? `${c.stateName}, ${c.countryName}` : c.countryName,
    country: c.countryName,
    region: c.region,
    lat: c.lat,
    lng: c.lng,
    kind: c.kind,
  }));

  return {
    districts,
    total: res.total,
    allTotal: idx.allCities.length,
    countriesTotal: idx.countries.length,
    statesTotal: idx.totalStates,
    turkeyProvinceCount: idx.turkeyProvinceCount,
  };
}

export function getGlobalCityById(id: string): GlobalCityDTO | null {
  const idx = getIndex();
  const found = idx.cityById.get(id.trim());
  if (!found) return null;
  const { searchKey: _sk, nameNorm: _nn, ...rest } = found;
  return rest;
}

export function getNearbyGlobalCities(
  lat: number,
  lng: number,
  countryCode?: string,
  excludeId?: string,
  limit = 12,
): (GlobalCityDTO & { distanceKm: number })[] {
  const idx = getIndex();
  const pool = countryCode ? (idx.citiesByCountry.get(countryCode.toUpperCase()) ?? idx.allCities) : idx.allCities;
  const scored: { item: IndexedCity; dSq: number }[] = [];

  for (let i = 0; i < pool.length; i += 1) {
    const item = pool[i];
    if (excludeId && item.id === excludeId) continue;
    const dLat = item.lat - lat;
    const dLng = (item.lng - lng) * Math.cos((lat * Math.PI) / 180);
    const dSq = dLat * dLat + dLng * dLng;
    if (dSq > 16) continue; // ~440km box fast cull
    scored.push({ item, dSq });
  }

  // Fallback globally if country has fewer nearby entries
  if (scored.length < 4 && countryCode) {
    for (let i = 0; i < idx.allCities.length; i += 1) {
      const item = idx.allCities[i];
      if (excludeId && item.id === excludeId) continue;
      const dLat = item.lat - lat;
      const dLng = (item.lng - lng) * Math.cos((lat * Math.PI) / 180);
      const dSq = dLat * dLat + dLng * dLng;
      if (dSq > 9) continue;
      scored.push({ item, dSq });
    }
  }

  scored.sort((a, b) => a.dSq - b.dSq);
  const seen = new Set<string>();
  const out: (GlobalCityDTO & { distanceKm: number })[] = [];

  for (const { item, dSq } of scored) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const { searchKey: _sk, nameNorm: _nn, ...rest } = item;
    out.push({
      ...rest,
      distanceKm: Math.round(Math.sqrt(dSq) * 111.32 * 10) / 10,
    });
    if (out.length >= limit) break;
  }

  return out;
}
