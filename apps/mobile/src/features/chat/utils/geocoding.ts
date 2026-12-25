export interface PlaceAddress {
  name?: string;
  address: string;
}

const cache = new Map<string, { value: PlaceAddress | null; expiresAt: number }>();
const MAX_CACHE = 80;
const TTL_MS = 30 * 60_000;

function makeKey(latitude: number, longitude: number) {
  return `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
}

async function fetchNominatim(
  latitude: number,
  longitude: number,
): Promise<PlaceAddress | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(latitude),
    )}&lon=${encodeURIComponent(String(longitude))}&accept-language=vi`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'GapDatingApp/1.0',
      },
    });
    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as {
      name?: string;
      display_name?: string;
    };
    const address = typeof data?.display_name === 'string' ? data.display_name.trim() : '';
    if (!address) {
      return null;
    }
    const name = typeof data?.name === 'string' ? data.name.trim() : undefined;
    return { name: name || undefined, address };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<PlaceAddress | null> {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }
  const key = makeKey(latitude, longitude);
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.value;
  }
  const value = await fetchNominatim(latitude, longitude);
  if (value !== null) {
    cache.set(key, { value, expiresAt: Date.now() + TTL_MS });
    while (cache.size > MAX_CACHE) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) {
        cache.delete(oldest);
      }
    }
  }
  return value;
}

export async function retryReverseGeocode(
  latitude: number,
  longitude: number,
): Promise<PlaceAddress | null> {
  const key = makeKey(latitude, longitude);
  cache.delete(key);
  return reverseGeocode(latitude, longitude);
}
