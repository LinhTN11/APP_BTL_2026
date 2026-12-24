export type LinkMetadata = {
  url: string;
  domain: string;
  title?: string;
  description?: string;
  image?: string;
  logo?: string;
};

export type TextSegment = {
  text: string;
  url?: string;
};

const URL_FINDER =
  /(https?:\/\/[^\s<>"{}|\\^`[\]]+|(?:www\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:com|vn|net|org|io|edu|gov|co|me|app|dev|be|ly|gg|tv|info|xyz)(?:\/[^\s<>"{}|\\^`[\]]*)?)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)]+$/;
const DIRECT_TIMEOUT_MS = 5000;
const FALLBACK_TIMEOUT_MS = 6000;
const CRAWLER_USER_AGENT =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const WHATSAPP_USER_AGENT = 'WhatsApp/2.24.1.0';

export const LINK_IMAGE_HEADERS = {
  'User-Agent': CRAWLER_USER_AGENT,
};

const cache = new Map<string, LinkMetadata>();
const pending = new Map<string, Promise<LinkMetadata>>();

const STATS_TOKEN =
  '(?:[\\d.,]+\\s*(?:[kmb]|nghìn|ngàn|triệu|tỉ|tỷ)?\\s*(?:lượt\\s+xem|cảm\\s+xúc|bình\\s+luận|lượt\\s+thích|lượt\\s+chia\\s+sẻ|chia\\s+sẻ|views?|reactions?|likes?|comments?|shares?))';
const LEADING_SOCIAL_STATS = new RegExp(
  `^${STATS_TOKEN}(?:\\s*[·•,]\\s*${STATS_TOKEN})*\\s*[|•]\\s*(.+)$`,
  'i',
);
const TRAILING_PLATFORM_NAME =
  /\s*(?:\||-|·|•)\s*(?:Facebook|Instagram|Threads|TikTok)\s*$/i;
const AUTHOR_PREFIX =
  /^(?:reel|video|short|clip|post)\s+by\s+(.+)$|^(?:thước\s+phim|video|bài\s+viết)\s+của\s+(.+)$/i;
const SOCIAL_DOMAIN =
  /(?:^|\.)(?:facebook\.com|fb\.watch|fb\.com|instagram\.com|threads\.net|tiktok\.com)/i;

function normalizeCompare(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLocaleLowerCase('vi');
}

function isLookasideUrl(url?: string): boolean {
  return Boolean(url && /lookaside\.(?:fbsbx|instagram)\.com/i.test(url));
}

function isFacebookLikeUrl(url: string): boolean {
  return /(?:facebook\.com|fb\.watch|fb\.com|instagram\.com)/i.test(url);
}

function isGenericSocialStub(
  title?: string,
  description?: string,
  image?: string,
): boolean {
  if (image) {
    return false;
  }
  const normTitle = title ? normalizeCompare(title) : '';
  const normDesc = description ? normalizeCompare(description) : '';
  if (normTitle === 'facebook' || normTitle === 'instagram') {
    return (
      !normDesc ||
      /explore the things you love|log in|đăng nhập|create an account/i.test(
        normDesc,
      )
    );
  }
  return false;
}

export function cleanLinkTitle(title?: string): string | undefined {
  let trimmed = title?.trim();
  if (!trimmed) {
    return undefined;
  }
  const statsMatch = trimmed.match(LEADING_SOCIAL_STATS);
  if (statsMatch?.[1]) {
    trimmed = statsMatch[1].trim();
  }
  trimmed = trimmed.replace(TRAILING_PLATFORM_NAME, '').trim();
  return trimmed || undefined;
}

export function normalizeMetadataContent(
  rawTitle?: string,
  rawDescription?: string,
  domain?: string,
): { title?: string; description?: string } {
  let title = cleanLinkTitle(rawTitle);
  let description = rawDescription?.trim() || undefined;

  if (title) {
    const authorMatch = title.match(AUTHOR_PREFIX);
    const extractedAuthor = (authorMatch?.[1] ?? authorMatch?.[2])?.trim();
    if (extractedAuthor) {
      title = extractedAuthor;
    } else if (title.includes('|')) {
      const parts = title
        .split(/\s*\|\s*/)
        .map(part => part.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        const lastPart = parts[parts.length - 1].replace(/^by\s+/i, '').trim();
        const leadingCaption = parts.slice(0, -1).join(' | ').trim();
        const normLeading = normalizeCompare(leadingCaption).replace(
          /\.{2,}$/,
          '',
        );
        const normDesc = description ? normalizeCompare(description) : '';
        const looksLikeCaptionAndAuthor =
          Boolean(domain && SOCIAL_DOMAIN.test(domain)) ||
          (Boolean(normDesc) &&
            Boolean(normLeading) &&
            (normDesc.startsWith(normLeading.slice(0, 16)) ||
              normLeading.startsWith(normDesc.slice(0, 16))));

        if (lastPart && looksLikeCaptionAndAuthor) {
          title = lastPart;
          if (!description && leadingCaption) {
            description = leadingCaption;
          }
        }
      }
    } else {
      const dashIndex = title.lastIndexOf(' - ');
      if (dashIndex > 0) {
        const prefix = title
          .slice(0, dashIndex)
          .replace(/\.{2,}$/, '')
          .trim();
        const suffixAuthor = title.slice(dashIndex + 3).trim();
        const normDesc = description ? normalizeCompare(description) : '';
        const normPrefix = normalizeCompare(prefix);
        if (
          suffixAuthor &&
          (prefix === '' ||
            (Boolean(normDesc) &&
              Boolean(normPrefix) &&
              normDesc.startsWith(normPrefix.slice(0, 12))))
        ) {
          title = suffixAuthor;
        }
      }
    }
  }

  if (
    title &&
    description &&
    normalizeCompare(title) === normalizeCompare(description)
  ) {
    description = undefined;
  }

  return { title, description };
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(TRAILING_PUNCTUATION, '');
  if (!trimmed) {
    return '';
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function getDomain(url: string): string {
  const normalized = normalizeUrl(url);
  const match = normalized.match(/^https?:\/\/(?:[^@/\n]+@)?([^:/?#\n]+)/i);
  if (!match?.[1]) {
    return url;
  }
  return match[1].replace(/^www\./i, '');
}

export function splitTextWithUrls(text: string): TextSegment[] {
  if (!text) {
    return [{ text: '' }];
  }
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  URL_FINDER.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = URL_FINDER.exec(text)) !== null) {
    const start = match.index;
    const prevChar = start > 0 ? text[start - 1] : '';
    if (
      !/^https?:\/\//i.test(match[0]) &&
      prevChar &&
      /[a-z0-9_@.-]/i.test(prevChar)
    ) {
      continue;
    }

    if (start > lastIndex) {
      segments.push({ text: text.slice(lastIndex, start) });
    }

    const rawMatch = match[0];
    const cleanMatch = rawMatch.replace(TRAILING_PUNCTUATION, '');
    const trailing = rawMatch.slice(cleanMatch.length);

    if (cleanMatch) {
      segments.push({
        text: cleanMatch,
        url: normalizeUrl(cleanMatch),
      });
    }
    if (trailing) {
      segments.push({ text: trailing });
    }

    lastIndex = start + rawMatch.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments.length ? segments : [{ text }];
}

export function extractUrls(text: string): string[] {
  const urls: string[] = [];
  for (const segment of splitTextWithUrls(text)) {
    if (segment.url) {
      urls.push(segment.url);
    }
  }
  return urls;
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code: string) => {
      const num = Number.parseInt(code, 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const num = Number.parseInt(hex, 16);
      return Number.isFinite(num) ? String.fromCodePoint(num) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function getOrigin(url: string): string {
  const match = url.match(/^(https?:\/\/[^/?#]+)/i);
  return match?.[1] ?? '';
}

function getProtocol(url: string): string {
  const match = url.match(/^(https?:)/i);
  return match?.[1]?.toLowerCase() ?? 'https:';
}

export function resolveUrl(
  candidate: string | undefined,
  baseUrl: string,
): string | undefined {
  if (!candidate) {
    return undefined;
  }
  const clean = candidate.trim();
  if (!clean || /^(?:data|javascript|mailto|tel):/i.test(clean)) {
    return undefined;
  }
  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }
  if (clean.startsWith('//')) {
    return `${getProtocol(baseUrl)}${clean}`;
  }
  const origin = getOrigin(baseUrl);
  if (!origin) {
    return undefined;
  }
  if (clean.startsWith('/')) {
    return `${origin}${clean}`;
  }
  const basePath = baseUrl.split(/[?#]/)[0];
  const lastSlash = basePath.lastIndexOf('/');
  const dir =
    lastSlash > origin.length
      ? basePath.slice(0, lastSlash + 1)
      : `${origin}/`;
  return `${dir}${clean}`;
}

function extractMetaTags(html: string): Record<string, string> {
  const result: Record<string, string> = {};
  const metaRegex = /<meta\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const tag = match[0];
    const keyMatch = tag.match(
      /\b(?:property|name|itemprop)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s/>]+))/i,
    );
    const contentMatch = tag.match(
      /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/i,
    );
    const key = (
      keyMatch?.[1] ??
      keyMatch?.[2] ??
      keyMatch?.[3] ??
      ''
    ).toLowerCase();
    const content =
      contentMatch?.[1] ?? contentMatch?.[2] ?? contentMatch?.[3] ?? '';
    if (key && content && !result[key]) {
      result[key] = decodeHtml(content);
    }
  }
  return result;
}

function extractLinkTags(html: string): { icon?: string; imageSrc?: string } {
  let icon: string | undefined;
  let imageSrc: string | undefined;
  const linkRegex = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(html)) !== null) {
    const tag = match[0];
    const relMatch = tag.match(
      /\brel\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s/>]+))/i,
    );
    const hrefMatch = tag.match(
      /\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s/>]+))/i,
    );
    const rel = (
      relMatch?.[1] ??
      relMatch?.[2] ??
      relMatch?.[3] ??
      ''
    ).toLowerCase();
    const href = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3];
    if (!href) {
      continue;
    }
    if (rel === 'image_src' && !imageSrc) {
      imageSrc = decodeHtml(href);
    } else if (
      /(?:apple-touch-icon|shortcut icon|icon)/i.test(rel) &&
      !icon
    ) {
      icon = decodeHtml(href);
    }
  }
  return { icon, imageSrc };
}

function readTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1] ? decodeHtml(match[1]) : undefined;
}

function getYouTubeId(url: string): string | undefined {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i,
  );
  return match?.[1];
}

async function fetchHtmlWithUserAgent(
  url: string,
  userAgent: string,
): Promise<{ html: string; finalUrl: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DIRECT_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml',
        'User-Agent': userAgent,
      },
    });
    if (!response.ok) {
      return null;
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType && !contentType.toLowerCase().includes('text/html')) {
      return null;
    }
    const html = (await response.text()).slice(0, 300_000);
    return { html, finalUrl: response.url || url };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickImageFromHtml(
  meta: Record<string, string>,
  links: { icon?: string; imageSrc?: string },
  finalUrl: string,
): string | undefined {
  return resolveUrl(
    meta['og:image'] ??
      meta['og:image:secure_url'] ??
      meta['og:image:url'] ??
      meta['twitter:image'] ??
      meta['twitter:image:src'] ??
      links.imageSrc,
    finalUrl,
  );
}

async function fetchWhatsAppImage(url: string): Promise<string | undefined> {
  const page = await fetchHtmlWithUserAgent(url, WHATSAPP_USER_AGENT);
  if (!page) {
    return undefined;
  }
  const meta = extractMetaTags(page.html);
  const links = extractLinkTags(page.html);
  const candidate = pickImageFromHtml(meta, links, page.finalUrl);
  return candidate && !isLookasideUrl(candidate) ? candidate : undefined;
}

async function fetchDirectHtml(
  url: string,
): Promise<Partial<LinkMetadata> | null> {
  const page = await fetchHtmlWithUserAgent(url, CRAWLER_USER_AGENT);
  if (!page) {
    return null;
  }
  const meta = extractMetaTags(page.html);
  const links = extractLinkTags(page.html);
  const { finalUrl } = page;

  const domain = meta['og:site_name'] ?? getDomain(finalUrl);
  const rawTitle =
    meta['og:title'] ??
    meta['twitter:title'] ??
    meta.title ??
    readTitle(page.html);
  const rawDescription =
    meta['og:description'] ?? meta['twitter:description'] ?? meta.description;
  const { title, description } = normalizeMetadataContent(
    rawTitle,
    rawDescription,
    domain,
  );

  let image = pickImageFromHtml(meta, links, finalUrl);
  if (
    isLookasideUrl(image) ||
    (!image && (isFacebookLikeUrl(url) || isFacebookLikeUrl(finalUrl)))
  ) {
    const directCdnImage = await fetchWhatsAppImage(url);
    if (directCdnImage) {
      image = directCdnImage;
    }
  }

  const logo = resolveUrl(links.icon, finalUrl);
  if (isGenericSocialStub(title, description, image)) {
    return null;
  }
  return { domain, title, description, image, logo };
}

async function fetchMicrolink(
  url: string,
): Promise<Partial<LinkMetadata> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FALLBACK_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(url)}`,
      { signal: controller.signal },
    );
    if (!response.ok) {
      return null;
    }
    const json = (await response.json()) as {
      status?: string;
      data?: {
        title?: string;
        description?: string;
        publisher?: string;
        image?: { url?: string };
        logo?: { url?: string };
      };
    };
    if (json.status !== 'success' || !json.data) {
      return null;
    }
    const domain = json.data.publisher || getDomain(url);
    const { title, description } = normalizeMetadataContent(
      json.data.title,
      json.data.description,
      domain,
    );
    return {
      domain: json.data.publisher || undefined,
      title,
      description,
      image: resolveUrl(json.data.image?.url, url),
      logo: resolveUrl(json.data.logo?.url, url),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getCachedLinkMetadata(url: string): LinkMetadata | undefined {
  const normalized = normalizeUrl(url);
  const cached = cache.get(normalized);
  if (!cached) {
    return undefined;
  }
  if (isLookasideUrl(cached.image)) {
    cache.delete(normalized);
    return undefined;
  }
  const normalizedContent = normalizeMetadataContent(
    cached.title,
    cached.description,
    cached.domain,
  );
  if (
    normalizedContent.title !== cached.title ||
    normalizedContent.description !== cached.description
  ) {
    const updated: LinkMetadata = {
      ...cached,
      title: normalizedContent.title || cached.title,
      description: normalizedContent.description,
    };
    cache.set(normalized, updated);
    return updated;
  }
  return cached;
}

export async function fetchLinkMetadata(rawUrl: string): Promise<LinkMetadata> {
  const url = normalizeUrl(rawUrl);
  const cached = getCachedLinkMetadata(url);
  if (cached) {
    return cached;
  }
  const existing = pending.get(url);
  if (existing) {
    return existing;
  }

  const task = (async (): Promise<LinkMetadata> => {
    const baseDomain = getDomain(url);
    const ytId = getYouTubeId(url);
    const ytThumb = ytId
      ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
      : undefined;

    try {
      const direct = await fetchDirectHtml(url);
      let title = direct?.title;
      let description = direct?.description;
      let image = direct?.image;
      let logo = direct?.logo;
      let domain = direct?.domain || baseDomain;

      if (!title || !image) {
        const fallback = await fetchMicrolink(url);
        if (fallback) {
          title = title || fallback.title;
          description = description || fallback.description;
          image = image || fallback.image;
          logo = logo || fallback.logo;
          domain =
            domain !== baseDomain
              ? domain
              : fallback.domain || baseDomain;
        }
      }

      const normalizedContent = normalizeMetadataContent(
        title,
        description,
        domain,
      );
      const resolvedImage = image || ytThumb;
      const resolvedLogo =
        logo ||
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(baseDomain)}&sz=128`;

      const result: LinkMetadata = {
        url,
        domain,
        title: normalizedContent.title || baseDomain,
        description: normalizedContent.description,
        image: resolvedImage,
        logo: resolvedLogo,
      };

      if (
        (normalizedContent.title || resolvedImage) &&
        !isGenericSocialStub(
          normalizedContent.title,
          normalizedContent.description,
          resolvedImage,
        )
      ) {
        cache.set(url, result);
      }
      return result;
    } finally {
      pending.delete(url);
    }
  })();

  pending.set(url, task);
  return task;
}
