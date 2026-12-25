import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export interface StickerCatalogItem {
  id: string;
  codepoint: string;
  label: string;
  category: string;
  kind: "gif" | "sticker";
  url: string;
  previewUrl: string;
  staticPreviewUrl?: string;
  lottieUrl: string;
  tags: string[];
}

export interface StickerCatalogResponse {
  provider: string;
  mode: "real" | "demo";
  gifs: string[];
  stickers: string[];
  items: StickerCatalogItem[];
}

const NOTO_API_URL =
  "https://googlefonts.github.io/noto-emoji-animation/data/api.json";

function buildNotoUrls(codepoint: string) {
  const clean = codepoint
    .toLowerCase()
    .replace(/_fe0f/g, "")
    .replace(/[^0-9a-f_]/g, "");
  return {
    gifUrl: `https://fonts.gstatic.com/s/e/notoemoji/latest/${clean}/512.gif`,
    lottieUrl: `https://fonts.gstatic.com/s/e/notoemoji/latest/${clean}/lottie.json`,
    webpUrl: `https://fonts.gstatic.com/s/e/notoemoji/latest/${clean}/512.webp`,
    staticPngUrl: `https://fonts.gstatic.com/s/e/notoemoji/latest/${clean}/128.png`,
  };
}

interface SeedEntry {
  id: string;
  codepoint: string;
  label: string;
  category: string;
  kind: "gif" | "sticker";
  tags: string[];
}

// Official Google Noto Animated Emoji codepoints (Apache 2.0) with Vietnamese tags.
// Keeps legacy IDs (coffee, hello, celebrate, heart, wave, smile) mapped to real CDN assets.
const CURATED_NOTO_ITEMS: readonly SeedEntry[] = [
  { id: "hello", codepoint: "1f44b", label: "Chào bạn", category: "Chào hỏi", kind: "gif", tags: ["hello", "hi", "chao", "wave", "vay tay"] },
  { id: "celebrate", codepoint: "1f389", label: "Chúc mừng", category: "Cảm xúc", kind: "gif", tags: ["celebrate", "party", "chuc mung", "phao giay"] },
  { id: "coffee", codepoint: "2615", label: "Đi cà phê", category: "Hẹn hò", kind: "gif", tags: ["coffee", "ca phe", "hen ho", "drink"] },
  { id: "love-eyes", codepoint: "1f60d", label: "Thả tim mắt", category: "Yêu thương", kind: "gif", tags: ["love", "tim", "yeu", "thich", "crush"] },
  { id: "blush-heart", codepoint: "1f970", label: "Ấm áp", category: "Yêu thương", kind: "gif", tags: ["warm", "am ap", "de thuong", "tim", "cute"] },
  { id: "kiss", codepoint: "1f618", label: "Gửi nụ hôn", category: "Yêu thương", kind: "gif", tags: ["kiss", "hon", "yeu", "tim"] },
  { id: "laugh", codepoint: "1f602", label: "Cười vỡ bụng", category: "Vui vẻ", kind: "gif", tags: ["laugh", "haha", "cuoi", "vui"] },
  { id: "rofl", codepoint: "1f923", label: "Cười lăn lộn", category: "Vui vẻ", kind: "gif", tags: ["rofl", "haha", "cuoi", "hai"] },
  { id: "hug", codepoint: "1f917", label: "Ôm một cái", category: "Yêu thương", kind: "gif", tags: ["hug", "om", "an ui", "thuong"] },
  { id: "fire", codepoint: "1f525", label: "Quá cháy", category: "Cảm xúc", kind: "gif", tags: ["fire", "chay", "hot", "dinh"] },
  { id: "sparkles", codepoint: "2728", label: "Lấp lánh", category: "Cảm xúc", kind: "gif", tags: ["sparkle", "lap lanh", "xinh", "dep"] },
  { id: "wink", codepoint: "1f609", label: "Nháy mắt", category: "Vui vẻ", kind: "gif", tags: ["wink", "nhay mat", "tha thinh"] },

  { id: "heart", codepoint: "2764", label: "Trái tim đỏ", category: "Yêu thương", kind: "sticker", tags: ["heart", "tim", "yeu", "love"] },
  { id: "wave", codepoint: "1f44b", label: "Vẫy tay", category: "Chào hỏi", kind: "sticker", tags: ["wave", "chao", "hi", "hello"] },
  { id: "smile", codepoint: "1f60a", label: "Mỉm cười", category: "Vui vẻ", kind: "sticker", tags: ["smile", "cuoi", "vui", "hi"] },
  { id: "pleading", codepoint: "1f97a", label: "Mắt long lanh", category: "Cảm xúc", kind: "sticker", tags: ["pleading", "cute", "de thuong", "nan ni"] },
  { id: "shy", codepoint: "1fae3", label: "Ngại quá", category: "Cảm xúc", kind: "sticker", tags: ["shy", "ngai", "xau ho", "peek"] },
  { id: "rose", codepoint: "1f339", label: "Hoa hồng", category: "Hẹn hò", kind: "sticker", tags: ["rose", "hoa", "tang hoa", "hen ho"] },
  { id: "clink", codepoint: "1f942", label: "Cụng ly", category: "Hẹn hò", kind: "sticker", tags: ["cheers", "cung ly", "hen ho", "drink"] },
  { id: "music", codepoint: "1f3b5", label: "Âm nhạc", category: "Sở thích", kind: "sticker", tags: ["music", "nhac", "chill"] },
  { id: "star-struck", codepoint: "1f929", label: "Quá tuyệt", category: "Vui vẻ", kind: "sticker", tags: ["wow", "tuyet", "star", "an tuong"] },
  { id: "thumbs-up", codepoint: "1f44d", label: "Đồng ý", category: "Chào hỏi", kind: "sticker", tags: ["ok", "like", "dong y", "tot"] },
  { id: "mind-blown", codepoint: "1f92f", label: "Bất ngờ", category: "Cảm xúc", kind: "sticker", tags: ["wow", "bat ngo", "shock"] },
  { id: "melting", codepoint: "1fae0", label: "Tan chảy", category: "Yêu thương", kind: "sticker", tags: ["melt", "tan chay", "ngot", "crush"] },
];

function toCatalogItem(entry: SeedEntry): StickerCatalogItem {
  const { gifUrl, lottieUrl, webpUrl, staticPngUrl } = buildNotoUrls(
    entry.codepoint
  );
  return {
    id: entry.id,
    codepoint: entry.codepoint,
    label: entry.label,
    category: entry.category,
    kind: entry.kind,
    url: entry.kind === "gif" ? gifUrl : webpUrl,
    previewUrl: webpUrl,
    staticPreviewUrl: staticPngUrl,
    lottieUrl,
    tags: entry.tags,
  };
}

const BUILTIN_ITEMS: StickerCatalogItem[] = CURATED_NOTO_ITEMS.map(toCatalogItem);

let cachedRemoteItems: StickerCatalogItem[] | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 60 * 60 * 1000;

async function fetchNotoCatalog(): Promise<StickerCatalogItem[]> {
  const now = Date.now();
  if (cachedRemoteItems && cacheExpiresAt > now) {
    return cachedRemoteItems;
  }
  const merged = new Map<string, StickerCatalogItem>(
    BUILTIN_ITEMS.map((item) => [`${item.kind}:${item.id}`, item])
  );
  const existingCodepoints = new Set(BUILTIN_ITEMS.map((i) => i.codepoint));
  try {
    const response = await fetch(NOTO_API_URL, {
      signal: AbortSignal.timeout(4000),
      headers: { Accept: "application/json" },
    });
    if (response.ok) {
      const json = (await response.json()) as {
        icons?: Array<{
          codepoint?: string;
          tags?: string[];
          categories?: string[];
        }>;
      };
      const icons = Array.isArray(json?.icons) ? json.icons : [];
      let added = 0;
      for (const icon of icons) {
        if (added >= 60) break;
        const cp = String(icon.codepoint ?? "")
          .trim()
          .toLowerCase();
        if (!cp || !/^[0-9a-f_]+$/.test(cp) || existingCodepoints.has(cp)) {
          continue;
        }
        const tags = Array.isArray(icon.tags)
          ? icon.tags
              .filter((t): t is string => typeof t === "string" && !!t.trim())
              .map((t) => t.replace(/^:+|:+$/g, "").replace(/_/g, " "))
          : [];
        const label = tags[0] ?? cp;
        const category =
          Array.isArray(icon.categories) && typeof icon.categories[0] === "string"
            ? icon.categories[0]
            : "Biểu cảm";
        const kind: "gif" | "sticker" = added % 2 === 0 ? "gif" : "sticker";
        const id = `noto-${cp}`;
        const item = toCatalogItem({
          id,
          codepoint: cp,
          label,
          category,
          kind,
          tags: [id, cp, label, ...tags.slice(0, 6)],
        });
        merged.set(`${kind}:${id}`, item);
        existingCodepoints.add(cp);
        added++;
      }
    }
  } catch {
    // Offline or sandboxed environment: keep official built-in Google Noto items.
  }
  cachedRemoteItems = [...merged.values()];
  cacheExpiresAt = now + CACHE_TTL_MS;
  return cachedRemoteItems;
}

let cachedKlipyApiKey: string | null = null;

function resolveKlipyApiKey(): string {
  const fromEnv = (process.env.KLIPY_API_KEY ?? "").trim();
  if (fromEnv) {
    return fromEnv;
  }
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return "";
  }
  if (cachedKlipyApiKey !== null) {
    return cachedKlipyApiKey;
  }
  const candidates = [
    resolve(process.cwd(), ".env.local"),
    resolve(process.cwd(), "../../.env.local"),
  ];
  for (const filePath of candidates) {
    try {
      const content = readFileSync(filePath, "utf8");
      const match = content.match(/^KLIPY_API_KEY=(.+)$/m);
      if (match?.[1]) {
        const cleaned = match[1].trim().replace(/^["']|["']$/g, "");
        if (cleaned) {
          cachedKlipyApiKey = cleaned;
          return cleaned;
        }
      }
    } catch {
      // ignore missing file
    }
  }
  cachedKlipyApiKey = "";
  return "";
}

export function isKlipyConfigured(): boolean {
  return Boolean(resolveKlipyApiKey());
}

const klipyItemCache = new Map<string, StickerCatalogItem>();
const klipyResponseCache = new Map<
  string,
  { expiresAt: number; data: StickerCatalogResponse }
>();
const KLIPY_CACHE_TTL_MS = 5 * 60 * 1000;

interface KlipyMediaFormat {
  url?: string;
}

interface KlipyEntry {
  id?: string | number;
  slug?: string;
  title?: string;
  file?: {
    hd?: Record<string, KlipyMediaFormat>;
    md?: Record<string, KlipyMediaFormat>;
    sm?: Record<string, KlipyMediaFormat>;
    xs?: Record<string, KlipyMediaFormat>;
  };
  media_formats?: Record<string, KlipyMediaFormat>;
}

function pickKlipyUrl(entry: KlipyEntry, kind: "gif" | "sticker") {
  if (kind === "sticker") {
    const staticPreviewUrl =
      entry.file?.xs?.png?.url ||
      entry.file?.sm?.png?.url ||
      entry.file?.md?.png?.url ||
      "";
    const preview =
      entry.file?.xs?.webp?.url ||
      entry.file?.sm?.webp?.url ||
      entry.file?.xs?.gif?.url ||
      entry.file?.sm?.gif?.url ||
      staticPreviewUrl ||
      entry.media_formats?.tinygif?.url ||
      entry.file?.md?.webp?.url ||
      "";
    const url =
      entry.file?.md?.webp?.url ||
      entry.file?.sm?.webp?.url ||
      entry.file?.md?.gif?.url ||
      entry.file?.sm?.gif?.url ||
      entry.file?.hd?.webp?.url ||
      entry.file?.hd?.gif?.url ||
      entry.media_formats?.webp?.url ||
      entry.media_formats?.gif?.url ||
      preview;
    return { url, previewUrl: preview || url, staticPreviewUrl: staticPreviewUrl || preview || url };
  }
  const staticPreviewUrl =
    entry.file?.xs?.jpg?.url ||
    entry.file?.sm?.jpg?.url ||
    entry.file?.md?.jpg?.url ||
    "";
  const preview =
    entry.file?.xs?.webp?.url ||
    entry.file?.sm?.webp?.url ||
    entry.file?.xs?.gif?.url ||
    entry.file?.sm?.gif?.url ||
    staticPreviewUrl ||
    entry.media_formats?.tinygif?.url ||
    entry.file?.md?.webp?.url ||
    "";
  const url =
    entry.file?.md?.gif?.url ||
    entry.file?.sm?.gif?.url ||
    entry.file?.md?.webp?.url ||
    entry.media_formats?.gif?.url ||
    entry.media_formats?.webp?.url ||
    entry.file?.hd?.gif?.url ||
    preview;
  return { url, previewUrl: preview || url, staticPreviewUrl: staticPreviewUrl || preview || url };
}

async function fetchKlipyEndpoint(
  apiKey: string,
  kind: "gif" | "sticker",
  query: string,
): Promise<StickerCatalogItem[]> {
  const segment = kind === "gif" ? "gifs" : "stickers";
  const action = query ? "search" : "trending";
  const qs = new URLSearchParams({
    page: "1",
    per_page: "24",
    locale: "vi",
    content_filter: "medium",
  });
  if (query) {
    qs.set("q", query);
  }
  const url = `https://api.klipy.com/api/v1/${encodeURIComponent(
    apiKey,
  )}/${segment}/${action}?${qs.toString()}`;
  const response = await fetch(url, {
    signal: AbortSignal.timeout(4500),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`KLIPY HTTP ${response.status}`);
  }
  const json = (await response.json()) as {
    data?: { data?: KlipyEntry[] } | KlipyEntry[];
  };
  const rows = Array.isArray(json?.data)
    ? json.data
    : Array.isArray(json?.data?.data)
      ? json.data.data
      : [];
  const items: StickerCatalogItem[] = [];
  for (const row of rows) {
    const rawId = row?.id ?? row?.slug;
    if (!rawId) {
      continue;
    }
    const { url: mediaUrl, previewUrl, staticPreviewUrl } = pickKlipyUrl(row, kind);
    if (!mediaUrl && !previewUrl) {
      continue;
    }
    const id = `klipy-${kind}-${String(rawId).replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const label = String(row.title || row.slug || id).slice(0, 60);
    const item: StickerCatalogItem = {
      id,
      codepoint: "",
      label,
      category: kind === "gif" ? "GIF" : "Sticker",
      kind,
      url: mediaUrl || previewUrl,
      previewUrl: previewUrl || mediaUrl,
      staticPreviewUrl: staticPreviewUrl || previewUrl || mediaUrl,
      lottieUrl: "",
      tags: [id, label.toLowerCase(), ...(query ? [query.toLowerCase()] : [])],
    };
    klipyItemCache.set(`${kind}:${id}`, item);
    items.push(item);
  }
  while (klipyItemCache.size > 400) {
    const oldest = klipyItemCache.keys().next().value;
    if (oldest !== undefined) {
      klipyItemCache.delete(oldest);
    }
  }
  return items;
}

export async function getStickerCatalog(
  query?: string
): Promise<StickerCatalogResponse> {
  const q = (query ?? "").trim();
  const klipyKey = resolveKlipyApiKey();
  if (klipyKey) {
    const cacheKey = q.toLowerCase();
    const cached = klipyResponseCache.get(cacheKey);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }
    try {
      const [gifs, stickers] = await Promise.all([
        fetchKlipyEndpoint(klipyKey, "gif", q),
        fetchKlipyEndpoint(klipyKey, "sticker", q),
      ]);
      const items = [...stickers, ...gifs];
      if (items.length > 0) {
        const result: StickerCatalogResponse = {
          provider: "klipy",
          mode: "real",
          gifs: gifs.map((i) => i.id),
          stickers: stickers.map((i) => i.id),
          items,
        };
        klipyResponseCache.set(cacheKey, {
          expiresAt: now + KLIPY_CACHE_TTL_MS,
          data: result,
        });
        while (klipyResponseCache.size > 40) {
          const oldest = klipyResponseCache.keys().next().value;
          if (oldest !== undefined) {
            klipyResponseCache.delete(oldest);
          }
        }
        return result;
      }
    } catch {
      // KLIPY unavailable or invalid key: fall back to official Google Noto Animated Emoji.
    }
  }

  const all = await fetchNotoCatalog();
  const lower = q.toLowerCase();
  const filtered = lower
    ? all.filter(
        (item) =>
          item.id.toLowerCase().includes(lower) ||
          item.label.toLowerCase().includes(lower) ||
          item.category.toLowerCase().includes(lower) ||
          item.tags.some((t) => t.toLowerCase().includes(lower))
      )
    : all;
  return {
    provider: "google-noto-emoji",
    mode: "real",
    gifs: filtered.filter((i) => i.kind === "gif").map((i) => i.id),
    stickers: filtered.filter((i) => i.kind === "sticker").map((i) => i.id),
    items: filtered,
  };
}

export async function findStickerItem(
  kind: "gif" | "sticker",
  catalogId: string
): Promise<StickerCatalogItem | undefined> {
  const klipyCached = klipyItemCache.get(`${kind}:${catalogId}`);
  if (klipyCached) return klipyCached;
  const builtin = BUILTIN_ITEMS.find(
    (item) => item.kind === kind && item.id === catalogId
  );
  if (builtin) return builtin;
  const all = await fetchNotoCatalog();
  return all.find((item) => item.kind === kind && item.id === catalogId);
}
