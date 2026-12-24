import type { FastifyInstance } from "fastify";
import { FirestoreContext, fail, uid } from "./context.js";
import { object, str } from "../schemas.js";
import {
  encodePageCursor,
  pagination,
  requireTransactionSession,
} from "./matching.js";

const namedPhotoCache = new Map<
  string,
  { expiresAt: number; url: string | null }
>();
const REAL_PHOTO_TTL_MS = 60 * 60 * 1000;
const WIKI_USER_AGENT = "GapDatingApp/1.0 (https://gap.local; contact@gap.local)";

function normalizeWikiTitle(name: string): string {
  return name
    .trim()
    .replace(/^Khu dạo bộ\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function lookupNamedPlacePhotos(
  names: string[]
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();
  const now = Date.now();
  const titleToNames = new Map<string, string[]>();
  const uncachedTitles: string[] = [];

  for (const name of names) {
    const title = normalizeWikiTitle(name);
    if (!title) {
      result.set(name, null);
      continue;
    }
    const cached = namedPhotoCache.get(title);
    if (cached && cached.expiresAt > now) {
      result.set(name, cached.url);
      continue;
    }
    const group = titleToNames.get(title);
    if (group) {
      group.push(name);
    } else {
      titleToNames.set(title, [name]);
      uncachedTitles.push(title);
    }
  }

  for (let i = 0; i < uncachedTitles.length; i += 20) {
    const batch = uncachedTitles.slice(i, i + 20);
    const resolvedByTitle = new Map<string, string | null>();
    try {
      const endpoint = `https://vi.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(batch.join("|"))}&redirects=1&prop=pageimages&pithumbsize=640&format=json`;
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(3000),
        headers: {
          Accept: "application/json",
          "User-Agent": WIKI_USER_AGENT,
        },
      });
      if (response.ok) {
        const json = (await response.json()) as {
          query?: {
            normalized?: Array<{ from?: string; to?: string }>;
            redirects?: Array<{ from?: string; to?: string }>;
            pages?: Record<
              string,
              {
                pageid?: number;
                missing?: string;
                title?: string;
                thumbnail?: { source?: string };
              }
            >;
          };
        };
        const normalizedMap = new Map<string, string>();
        for (const item of json?.query?.normalized ?? []) {
          if (item.from && item.to) normalizedMap.set(item.from, item.to);
        }
        const redirectMap = new Map<string, string>();
        for (const item of json?.query?.redirects ?? []) {
          if (item.from && item.to) redirectMap.set(item.from, item.to);
        }
        const pageThumbByTitle = new Map<string, string | null>();
        const pages = json?.query?.pages ? Object.values(json.query.pages) : [];
        for (const page of pages) {
          if (!page.title || page.missing !== undefined) continue;
          const src = page.thumbnail?.source ?? "";
          const valid =
            Boolean(src) && /\.(jpe?g|png|webp)(\?|$)/i.test(src) ? src : null;
          pageThumbByTitle.set(page.title, valid);
        }
        for (const requested of batch) {
          let current = normalizedMap.get(requested) ?? requested;
          const visited = new Set<string>();
          while (redirectMap.has(current) && !visited.has(current)) {
            visited.add(current);
            current = redirectMap.get(current)!;
          }
          const url = pageThumbByTitle.get(current) ?? null;
          resolvedByTitle.set(requested, url);
          namedPhotoCache.set(requested, {
            expiresAt: now + REAL_PHOTO_TTL_MS,
            url,
          });
        }
        while (namedPhotoCache.size > 200) {
          const oldest = namedPhotoCache.keys().next().value;
          if (oldest !== undefined) namedPhotoCache.delete(oldest);
        }
      }
    } catch {
      // Keep uncached null when Wikipedia is unreachable
    }
    for (const requested of batch) {
      const url = resolvedByTitle.get(requested) ?? null;
      for (const origName of titleToNames.get(requested) ?? []) {
        result.set(origName, url);
      }
    }
  }

  return result;
}

function mapOsmCategory(osmKey?: string, osmValue?: string): string {
  const v = (osmValue ?? "").toLowerCase();
  const k = (osmKey ?? "").toLowerCase();
  if (v === "cafe" || v === "coffee_shop") return "Cà phê";
  if (v === "restaurant" || v === "fast_food") return "Nhà hàng";
  if (v === "park" || v === "garden" || k === "leisure") return "Công viên";
  if (v === "bar" || v === "pub") return "Bar & Lounge";
  if (v === "cinema" || v === "theatre") return "Rạp phim";
  if (v === "mall" || v === "department_store") return "Trung tâm thương mại";
  if (v === "library" || v === "books") return "Nhà sách & Thư viện";
  return "Địa điểm công cộng";
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number | string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    locality?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

export interface VenueRecord {
  id: string;
  name: string;
  category: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  imageUrl: string | null;
  source: string;
  safetyNotes: readonly string[];
  voucher: {
    mode: "demo";
    title: string;
    code: string;
    notice: string;
  } | null;
}

export const CURATED_VENUES: readonly VenueRecord[] = [
  {
    id: "venue-ca-phe-sach-q1",
    name: "Cà Phê Sách Nhã Nam",
    category: "Cà phê yên tĩnh",
    district: "Quận 1, TP.HCM",
    address: "Đường Sách Nguyễn Văn Bình, Bến Nghé, Quận 1",
    latitude: 10.7801,
    longitude: 106.6995,
    imageUrl: null,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Không gian mở, nhiều ánh sáng và có nhân viên thường trực.",
      "Gần khu vực trung tâm, dễ chủ động phương tiện di chuyển.",
    ],
    voucher: {
      mode: "demo" as const,
      title: "Ưu đãi mẫu: Giảm 15% đồ uống cho buổi hẹn đầu",
      code: "GAP-DEMO-15",
      notice: "Ưu đãi minh họa; chưa kết nối đối tác thanh toán thật.",
    },
  },
  {
    id: "venue-the-workshop-q1",
    name: "The Workshop Specialty Coffee",
    category: "Cà phê trò chuyện",
    district: "Quận 1, TP.HCM",
    address: "27 Ngô Đức Kế, Bến Nghé, Quận 1",
    latitude: 10.7745,
    longitude: 106.7043,
    imageUrl: null,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Quán rộng rãi, bàn tách biệt vừa đủ để trò chuyện thoải mái.",
      "Có bảo vệ tòa nhà và dễ gọi xe công nghệ.",
    ],
    voucher: null,
  },
  {
    id: "venue-nha-hang-pho-co",
    name: "Bistro Phố Cổ",
    category: "Nhà hàng ăn tối",
    district: "Hoàn Kiếm, Hà Nội",
    address: "18 Lý Thái Tổ, Hoàn Kiếm, Hà Nội",
    latitude: 21.0278,
    longitude: 105.8565,
    imageUrl: null,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Khu vực đông người qua lại, ánh sáng tốt vào buổi tối.",
      "Phù hợp buổi hẹn thứ hai hoặc ăn tối công khai.",
    ],
    voucher: {
      mode: "demo" as const,
      title: "Ưu đãi mẫu: Tặng 1 món tráng miệng khi đặt bàn trước",
      code: "GAP-DINNER-DEMO",
      notice: "Ưu đãi minh họa; cần xác nhận trực tiếp tại quán.",
    },
  },
  {
    id: "venue-cong-vien-thong-nhat",
    name: "Khu dạo bộ Công viên Thống Nhất",
    category: "Hoạt động ngoài trời",
    district: "Hai Bà Trưng, Hà Nội",
    address: "354A Lê Duẩn, Hai Bà Trưng, Hà Nội",
    latitude: 21.0168,
    longitude: 105.8442,
    imageUrl: null,
    source: "Danh mục công cộng mẫu · Cập nhật 2026-11",
    safetyNotes: [
      "Nên đi vào ban ngày (07:00–17:30) khi đông người tập thể dục.",
      "Không gian thoáng, phù hợp đi dạo và uống nước.",
    ],
    voucher: null,
  },
];

const VENUE_BY_ID = new Map<string, VenueRecord>(
  CURATED_VENUES.map((v) => [v.id, v])
);
const dynamicVenuesCache = new Map<string, VenueRecord>();
const photonSearchCache = new Map<
  string,
  { expiresAt: number; data: VenueRecord[] }
>();
const PHOTON_CACHE_TTL_MS = 5 * 60 * 1000;

function photonFeatureToVenue(f: PhotonFeature): VenueRecord | null {
  const coords = f.geometry?.coordinates;
  if (
    !Array.isArray(coords) ||
    coords.length < 2 ||
    !Number.isFinite(coords[0]) ||
    !Number.isFinite(coords[1])
  ) {
    return null;
  }
  const [longitude, latitude] = coords;
  const props = f.properties ?? {};
  const streetPart = [props.housenumber, props.street]
    .filter(Boolean)
    .join(" ")
    .trim();
  const district = [props.district, props.city || props.state]
    .filter(Boolean)
    .join(", ")
    .trim();
  const name =
    props.name?.trim() ||
    streetPart ||
    props.locality?.trim() ||
    props.district?.trim() ||
    props.city?.trim() ||
    "Địa điểm công cộng";
  const addressParts = [
    streetPart,
    props.locality,
    props.district,
    props.city || props.state,
  ].filter((x): x is string => Boolean(x && x.trim()));
  const uniqueAddr = [...new Set(addressParts)].join(", ");
  const address = uniqueAddr || district || name;
  const rawId = `${props.osm_type ?? "N"}-${props.osm_id ?? `${latitude.toFixed(4)}_${longitude.toFixed(4)}`}`;
  const id = `osm-${String(rawId).replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const category = mapOsmCategory(props.osm_key, props.osm_value);
  const record: VenueRecord = {
    id,
    name,
    category,
    district: district || props.country || "Việt Nam",
    address,
    latitude,
    longitude,
    imageUrl: null,
    source: "OpenStreetMap · Photon",
    safetyNotes: [
      "Không gian công cộng từ dữ liệu OpenStreetMap.",
      "Ưu tiên đi cùng khung giờ đông người và chủ động di chuyển.",
    ],
    voucher: null,
  };
  dynamicVenuesCache.set(id, record);
  while (dynamicVenuesCache.size > 300) {
    const oldest = dynamicVenuesCache.keys().next().value;
    if (oldest !== undefined) dynamicVenuesCache.delete(oldest);
  }
  return record;
}

const OSM_USER_AGENT =
  "GapDatingApp/1.0 (https://app-btl-2026.onrender.com; contact@gap.local)";

function cacheDynamicVenue(record: VenueRecord): VenueRecord {
  dynamicVenuesCache.set(record.id, record);
  while (dynamicVenuesCache.size > 300) {
    const oldest = dynamicVenuesCache.keys().next().value;
    if (oldest !== undefined) dynamicVenuesCache.delete(oldest);
  }
  return record;
}

interface NominatimItem {
  osm_type?: string;
  osm_id?: number | string;
  place_id?: number | string;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  category?: string;
  type?: string;
  address?: {
    house_number?: string;
    road?: string;
    suburb?: string;
    quarter?: string;
    neighbourhood?: string;
    city_district?: string;
    county?: string;
    town?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

function nominatimItemToVenue(item: NominatimItem): VenueRecord | null {
  const latitude = Number(item.lat);
  const longitude = Number(item.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }
  const addr = item.address ?? {};
  const streetPart = [addr.house_number, addr.road]
    .filter(Boolean)
    .join(" ")
    .trim();
  const cityPart = addr.city || addr.town || addr.state || "";
  const districtPart = addr.city_district || addr.county || addr.suburb || "";
  const district = [districtPart, cityPart].filter(Boolean).join(", ").trim();
  const name =
    item.name?.trim() ||
    streetPart ||
    addr.neighbourhood?.trim() ||
    addr.quarter?.trim() ||
    districtPart ||
    cityPart ||
    item.display_name?.split(",")[0]?.trim() ||
    "Địa điểm công cộng";
  const addressParts = [
    streetPart,
    addr.neighbourhood || addr.quarter,
    districtPart,
    cityPart,
  ].filter((x): x is string => Boolean(x && x.trim()));
  const address =
    [...new Set(addressParts)].join(", ") ||
    item.display_name?.trim() ||
    district ||
    name;
  const rawId = `${item.osm_type ?? "N"}-${item.osm_id ?? item.place_id ?? `${latitude.toFixed(4)}_${longitude.toFixed(4)}`}`;
  const id = `nom-${String(rawId).replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return cacheDynamicVenue({
    id,
    name,
    category: mapOsmCategory(item.category, item.type),
    district: district || addr.country || "Việt Nam",
    address,
    latitude,
    longitude,
    imageUrl: null,
    source: "OpenStreetMap · Nominatim",
    safetyNotes: [
      "Không gian công cộng từ dữ liệu OpenStreetMap.",
      "Ưu tiên đi cùng khung giờ đông người và chủ động di chuyển.",
    ],
    voucher: null,
  });
}

async function fetchNominatimSearch(
  q: string,
  limit: number,
  countryCode?: string,
  lat?: number,
  lon?: number
): Promise<VenueRecord[]> {
  const params = new URLSearchParams({
    q,
    format: "jsonv2",
    addressdetails: "1",
    "accept-language": "vi",
    limit: String(limit),
  });
  if (countryCode) {
    params.set("countrycodes", countryCode);
  }
  if (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    typeof lon === "number" &&
    Number.isFinite(lon)
  ) {
    const delta = 0.25;
    params.set(
      "viewbox",
      `${(lon - delta).toFixed(4)},${(lat + delta).toFixed(4)},${(lon + delta).toFixed(4)},${(lat - delta).toFixed(4)}`
    );
  }
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: "application/json",
          "User-Agent": OSM_USER_AGENT,
        },
      }
    );
    if (!response.ok) return [];
    const json = (await response.json()) as unknown;
    if (!Array.isArray(json)) return [];
    return (json as NominatimItem[])
      .map(nominatimItemToVenue)
      .filter((x): x is VenueRecord => x !== null);
  } catch {
    return [];
  }
}

async function searchNominatimPlaces(
  q: string,
  lat?: number,
  lon?: number,
  limit = 10
): Promise<VenueRecord[]> {
  const vnResults = await fetchNominatimSearch(q, limit, "vn", lat, lon);
  if (vnResults.length > 0) return vnResults;
  return fetchNominatimSearch(q, limit, undefined, lat, lon);
}

async function reverseNominatimPlace(
  lat: number,
  lon: number
): Promise<VenueRecord | null> {
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      format: "jsonv2",
      addressdetails: "1",
      "accept-language": "vi",
    });
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: "application/json",
          "User-Agent": OSM_USER_AGENT,
        },
      }
    );
    if (!response.ok) return null;
    const item = (await response.json()) as NominatimItem;
    return item ? nominatimItemToVenue(item) : null;
  } catch {
    return null;
  }
}

async function searchOpenMeteoPlaces(
  q: string,
  limit = 10
): Promise<VenueRecord[]> {
  try {
    const params = new URLSearchParams({
      name: q,
      count: String(limit),
      language: "vi",
      format: "json",
    });
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
      {
        signal: AbortSignal.timeout(5000),
        headers: { Accept: "application/json" },
      }
    );
    if (!response.ok) return [];
    const json = (await response.json()) as {
      results?: Array<{
        id?: number;
        name?: string;
        latitude?: number;
        longitude?: number;
        admin1?: string;
        admin2?: string;
        country?: string;
      }>;
    };
    const items = Array.isArray(json?.results) ? json.results : [];
    const mapped: VenueRecord[] = [];
    for (const item of items) {
      if (
        !Number.isFinite(item.latitude) ||
        !Number.isFinite(item.longitude) ||
        !item.name
      ) {
        continue;
      }
      const district = [item.admin2, item.admin1, item.country]
        .filter((x): x is string => Boolean(x && x.trim()))
        .join(", ");
      const id = `om-${item.id ?? `${item.latitude!.toFixed(4)}_${item.longitude!.toFixed(4)}`}`;
      mapped.push(
        cacheDynamicVenue({
          id,
          name: item.name,
          category: "Địa điểm công cộng",
          district: district || "Việt Nam",
          address: district ? `${item.name}, ${district}` : item.name,
          latitude: item.latitude!,
          longitude: item.longitude!,
          imageUrl: null,
          source: "Open-Meteo Geocoding",
          safetyNotes: [
            "Tọa độ địa lý công cộng từ Open-Meteo.",
            "Ưu tiên hẹn gặp ở nơi công cộng, đông người.",
          ],
          voucher: null,
        })
      );
    }
    return mapped;
  } catch {
    return [];
  }
}

async function searchPhotonPlaces(
  q: string,
  lat?: number,
  lon?: number,
  limit = 10
): Promise<VenueRecord[]> {
  const cleanQ = q.trim();
  if (!cleanQ) return [];
  const cacheKey = `${cleanQ.toLowerCase()}|${lat?.toFixed(2) ?? ""}|${lon?.toFixed(2) ?? ""}|${limit}`;
  const now = Date.now();
  const cached = photonSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }
  const params = new URLSearchParams({
    q: cleanQ,
    limit: String(limit),
  });
  if (typeof lat === "number" && Number.isFinite(lat)) {
    params.set("lat", String(lat));
  }
  if (typeof lon === "number" && Number.isFinite(lon)) {
    params.set("lon", String(lon));
  }
  let list: VenueRecord[] = [];
  try {
    const response = await fetch(
      `https://photon.komoot.io/api/?${params.toString()}`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: "application/json",
          "User-Agent": OSM_USER_AGENT,
        },
      }
    );
    if (response.ok) {
      const json = (await response.json()) as { features?: PhotonFeature[] };
      const features = Array.isArray(json?.features) ? json.features : [];
      list = features
        .map(photonFeatureToVenue)
        .filter((x): x is VenueRecord => x !== null);
    }
  } catch {
    list = [];
  }
  if (list.length === 0) {
    list = await searchNominatimPlaces(cleanQ, lat, lon, limit);
  }
  if (list.length === 0) {
    list = await searchOpenMeteoPlaces(cleanQ, limit);
  }
  if (list.length > 0) {
    photonSearchCache.set(cacheKey, {
      expiresAt: now + PHOTON_CACHE_TTL_MS,
      data: list,
    });
    while (photonSearchCache.size > 60) {
      const oldest = photonSearchCache.keys().next().value;
      if (oldest !== undefined) photonSearchCache.delete(oldest);
    }
  }
  return list;
}

async function reversePhotonPlace(
  lat: number,
  lon: number
): Promise<VenueRecord | null> {
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lon),
      limit: "1",
    });
    const response = await fetch(
      `https://photon.komoot.io/reverse?${params.toString()}`,
      {
        signal: AbortSignal.timeout(5000),
        headers: {
          Accept: "application/json",
          "User-Agent": OSM_USER_AGENT,
        },
      }
    );
    if (response.ok) {
      const json = (await response.json()) as { features?: PhotonFeature[] };
      const first = Array.isArray(json?.features) ? json.features[0] : undefined;
      if (first) {
        const mapped = photonFeatureToVenue(first);
        if (mapped) return mapped;
      }
    }
  } catch {
    // Fall through to Nominatim reverse
  }
  return reverseNominatimPlace(lat, lon);
}

function getVenueById(id: string): VenueRecord | undefined {
  return VENUE_BY_ID.get(id) ?? dynamicVenuesCache.get(id);
}

export const EXPLORE_TOPICS = [
  { id: "coffee", label: "Cà phê & Sách", keywords: ["cà phê", "coffee", "đọc sách", "sách"] },
  { id: "sport", label: "Thể thao & Chạy bộ", keywords: ["chạy bộ", "gym", "thể thao", "bơi", "cầu lông"] },
  { id: "music", label: "Âm nhạc & Indie", keywords: ["nhạc", "âm nhạc", "indie", "concert", "guitar"] },
  { id: "travel", label: "Du lịch & Khám phá", keywords: ["du lịch", "phượt", "cắm trại", "biển", "núi"] },
  { id: "food", label: "Ẩm thực & Nấu ăn", keywords: ["nấu ăn", "ẩm thực", "ăn uống", "bánh"] },
] as const;

export const EXPLORE_VIBES = [
  { id: "warm", label: "Ấm áp & Chân thành", datingGoals: ["relationship"] },
  { id: "playful", label: "Vui vẻ & Nhẹ nhàng", datingGoals: ["casual", "friendship"] },
  { id: "deep", label: "Sâu sắc & Lâu dài", datingGoals: ["relationship"] },
  { id: "open", label: "Cởi mở & Kết bạn", datingGoals: ["friendship", "unsure"] },
] as const;

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const r = Math.PI / 180;
  const x =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) *
      Math.cos(lat2 * r) *
      Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(x)));
}

export function registerFirestoreVenues(
  app: FastifyInstance,
  ctx: FirestoreContext
) {
  app.get("/v1/venues", async (req) => {
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const q = typeof queryObj.q === "string" ? queryObj.q.trim().toLowerCase() : "";
    const matchId =
      typeof queryObj.matchId === "string" ? queryObj.matchId.trim() : "";

    // Compute approximate anchor point: prefer live query lat/lon, else own consented GPS (or midpoint with active match partner).
    let anchor: { latitude: number; longitude: number; midpointUsed: boolean } | null = null;
    const qLat = Number(queryObj.lat);
    const qLon = Number(queryObj.lon);
    if (
      queryObj.lat !== undefined &&
      queryObj.lon !== undefined &&
      Number.isFinite(qLat) &&
      Number.isFinite(qLon) &&
      qLat >= -90 &&
      qLat <= 90 &&
      qLon >= -180 &&
      qLon <= 180
    ) {
      anchor = { latitude: qLat, longitude: qLon, midpointUsed: false };
    } else {
      const ownLoc = (await ctx.ref("locations", req.actor).get()).data();
      if (ownLoc?.consent === true) {
        anchor = {
          latitude: ownLoc.latitude,
          longitude: ownLoc.longitude,
          midpointUsed: false,
        };
        if (matchId) {
          const match = (await ctx.ref("matches", matchId).get()).data();
          if (match?.status === "active" && match.memberIds?.includes(req.actor)) {
            const otherId = match.memberIds.find((id: string) => id !== req.actor);
            const otherLoc = otherId
              ? (await ctx.ref("locations", otherId).get()).data()
              : undefined;
            if (otherLoc?.consent === true) {
              anchor = {
                latitude: (ownLoc.latitude + otherLoc.latitude) / 2,
                longitude: (ownLoc.longitude + otherLoc.longitude) / 2,
                midpointUsed: true,
              };
            }
          }
        }
      }
    }

    const filteredCurated = CURATED_VENUES.filter(
      (v) =>
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.district.toLowerCase().includes(q)
    );
    const photonLat = anchor?.latitude ?? 21.0285;
    const photonLon = anchor?.longitude ?? 105.8542;
    const photonVenues = q
      ? await searchPhotonPlaces(q, photonLat, photonLon, 10)
      : (
          await Promise.all([
            searchPhotonPlaces("cafe", photonLat, photonLon, 6),
            searchPhotonPlaces("nhà hàng", photonLat, photonLon, 6),
          ])
        ).flat();
    const seenNames = new Set<string>();
    const combined: VenueRecord[] = [];
    for (const v of [...filteredCurated, ...photonVenues]) {
      const key = v.name.trim().toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        combined.push(v);
      }
    }
    const rawResults = await Promise.all(
      combined.map(async (venue) => {
        const snap = await ctx
          .collection("venueReviews")
          .where("venueId", "==", venue.id)
          .get();
        const reviews = snap.docs.map((d) => d.data());
        const avgRating = reviews.length
          ? Number(
              (
                reviews.reduce((sum, r) => sum + Number(r.rating ?? 0), 0) /
                reviews.length
              ).toFixed(1)
            )
          : null;
        const distanceKm = anchor
          ? Number(
              haversineKm(
                anchor.latitude,
                anchor.longitude,
                venue.latitude,
                venue.longitude
              ).toFixed(1)
            )
          : null;
        return {
          ...venue,
          reviewCount: reviews.length,
          avgRating,
          distanceKm,
        };
      })
    );
    if (anchor) {
      rawResults.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }
    let finalResults = rawResults;
    if (!q && anchor) {
      const within15 = rawResults.filter(
        (r) => r.distanceKm !== null && r.distanceKm <= 15
      );
      const within30 = rawResults.filter(
        (r) => r.distanceKm !== null && r.distanceKm <= 30
      );
      if (within15.length > 0) {
        finalResults = within15;
      } else if (within30.length > 0) {
        finalResults = within30;
      }
    }
    const capped = finalResults.slice(0, 12);
    const photoMap = await lookupNamedPlacePhotos(capped.map((v) => v.name));
    const enriched = capped.map((venue) => ({
      ...venue,
      imageUrl: venue.imageUrl ?? photoMap.get(venue.name) ?? null,
    }));
    return {
      data: enriched,
      meta: {
        midpointUsed: anchor?.midpointUsed ?? false,
        disclaimer:
          "Địa điểm và đánh giá chỉ mang tính tham khảo; luôn ưu tiên không gian công cộng và tự chủ di chuyển.",
      },
    };
  });

  app.get("/v1/places/search", async (req) => {
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const q = typeof queryObj.q === "string" ? queryObj.q.trim() : "";
    const lat = Number(queryObj.lat);
    const lon = Number(queryObj.lon);
    if (!q) {
      return { data: [] };
    }
    const list = await searchPhotonPlaces(
      q,
      Number.isFinite(lat) ? lat : 21.0285,
      Number.isFinite(lon) ? lon : 105.8542,
      10
    );
    const qLower = q.toLowerCase();
    const curatedMatches =
      list.length > 0
        ? []
        : CURATED_VENUES.filter(
            (v) =>
              v.name.toLowerCase().includes(qLower) ||
              v.category.toLowerCase().includes(qLower) ||
              v.district.toLowerCase().includes(qLower) ||
              v.address.toLowerCase().includes(qLower)
          );
    return {
      data: [...list, ...curatedMatches].map((v) => ({
        id: v.id,
        name: v.name,
        category: v.category,
        district: v.district,
        address: v.address,
        latitude: v.latitude,
        longitude: v.longitude,
        imageUrl: null,
      })),
    };
  });

  app.get("/v1/places/reverse", async (req) => {
    const queryObj = (req.query ?? {}) as Record<string, unknown>;
    const lat = Number(queryObj.lat);
    const lon = Number(queryObj.lon);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      fail(400, "VALIDATION_ERROR", "Tọa độ không hợp lệ");
    }
    const place = await reversePhotonPlace(lat, lon);
    if (!place) {
      return { data: null };
    }
    const photoMap = await lookupNamedPlacePhotos([place.name]);
    return {
      data: {
        id: place.id,
        name: place.name,
        category: place.category,
        district: place.district,
        address: place.address,
        latitude: lat,
        longitude: lon,
        imageUrl: photoMap.get(place.name) ?? null,
      },
    };
  });

  app.get<{ Params: { id: string } }>("/v1/venues/:id", async (req) => {
    const venue = getVenueById(req.params.id);
    if (!venue) {
      fail(404, "NOT_FOUND", "Không tìm thấy địa điểm");
    }
    const snap = await ctx
      .collection("venueReviews")
      .where("venueId", "==", venue!.id)
      .get();
    const reviews = snap.docs.map((d) => d.data());
    const avgRating = reviews.length
      ? Number(
          (
            reviews.reduce((sum, r) => sum + Number(r.rating ?? 0), 0) /
            reviews.length
          ).toFixed(1)
        )
      : null;
    return {
      data: {
        ...venue,
        reviewCount: reviews.length,
        avgRating,
      },
    };
  });

  app.get<{ Params: { id: string } }>(
    "/v1/venues/:id/reviews",
    async (req) => {
      if (!getVenueById(req.params.id)) {
        fail(404, "NOT_FOUND", "Không tìm thấy địa điểm");
      }
      const { limit, cursor } = pagination(req.query);
      const snap = await ctx
        .collection("venueReviews")
        .where("venueId", "==", req.params.id)
        .get();
      let rows = snap.docs
        .map((d) => d.data())
        .sort(
          (a, b) =>
            String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")) ||
            String(a.id ?? "").localeCompare(String(b.id ?? ""))
        );
      if (cursor) {
        const [cTime, cId] = cursor;
        rows = rows.filter(
          (r) =>
            String(r.createdAt ?? "") > String(cTime) ||
            (String(r.createdAt ?? "") === String(cTime) &&
              String(r.id ?? "") > String(cId))
        );
      }
      const page = rows.slice(0, limit);
      return {
        data: page.map((r) => ({
          id: r.id,
          venueId: r.venueId,
          rating: r.rating,
          wellLit: r.wellLit,
          crowdedEnough: r.crowdedEnough,
          comment: r.comment ?? null,
          createdAt: r.createdAt,
        })),
        meta: {
          nextCursor:
            rows.length > limit && page.length
              ? encodePageCursor(page.at(-1)!)
              : null,
        },
      };
    }
  );

  app.post<{ Params: { id: string } }>(
    "/v1/venues/:id/reviews",
    {
      schema: {
        body: object(
          {
            rating: { type: "integer", minimum: 1, maximum: 5 },
            wellLit: { type: "boolean" },
            crowdedEnough: { type: "boolean" },
            comment: str(400),
          },
          ["rating", "wellLit", "crowdedEnough"]
        ),
      },
    },
    async (req) => {
      if (!getVenueById(req.params.id)) {
        fail(404, "NOT_FOUND", "Không tìm thấy địa điểm");
      }
      const body = req.body as {
        rating: number;
        wellLit: boolean;
        crowdedEnough: boolean;
        comment?: string;
      };
      const docId = `${req.params.id}_${req.actor}`;
      const saved = await ctx.db.runTransaction(async (tx) => {
        await requireTransactionSession(ctx, tx, req.actor, req.sessionId);
        const ref = ctx.ref("venueReviews", docId);
        const existing = (await tx.get(ref)).data();
        const record = {
          id: existing?.id ?? uid(),
          venueId: req.params.id,
          userId: req.actor,
          rating: body.rating,
          wellLit: body.wellLit,
          crowdedEnough: body.crowdedEnough,
          comment: body.comment?.trim() || null,
          createdAt: existing?.createdAt ?? ctx.date(),
          updatedAt: ctx.date(),
        };
        tx.set(ref, record);
        return record;
      });
      return {
        data: {
          id: saved.id,
          venueId: saved.venueId,
          rating: saved.rating,
          wellLit: saved.wellLit,
          crowdedEnough: saved.crowdedEnough,
          comment: saved.comment,
          createdAt: saved.createdAt,
        },
      };
    }
  );

  app.get("/v1/explore/topics", async () => ({
    data: {
      topics: EXPLORE_TOPICS,
      vibes: EXPLORE_VIBES,
      notice:
        "Lọc theo chủ đề và phong cách dựa trên sở thích, mục đích hẹn hò tự khai; vẫn giữ nguyên bộ lọc an toàn và chặn.",
    },
  }));
}
