import {
  loadAllPages,
  type Api,
  type CalendarStatus,
  type DatePlan,
  type DatePlanCreateInput,
  type DatePlanPatchInput,
  type DatePlanReview,
  type PlaceSuggestion,
  type VenueItem,
  type VenueReview,
} from '../../shared/api';

export const PLACE_IMAGE_HEADERS = {
  'User-Agent': 'GapDatingApp/1.0 (https://gap.local; contact@gap.local)',
} as const;

const PLACE_FALLBACK_IMAGES = {
  cafe: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=720&q=80',
  restaurant: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=720&q=80',
  park: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?w=720&q=80',
  art: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=720&q=80',
  lounge: 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=720&q=80',
  default: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=720&q=80',
} as const;

export function getPlaceImageSource(input: {
  imageUrl?: string | null;
  category?: string | null;
  name?: string | null;
  address?: string | null;
}): { uri: string; headers?: Record<string, string> } {
  if (input.imageUrl) {
    return { uri: input.imageUrl, headers: PLACE_IMAGE_HEADERS };
  }
  const text = `${input.category ?? ''} ${input.name ?? ''} ${input.address ?? ''}`.toLowerCase();
  if (/(cà phê|ca phe|cafe|coffee|trà|tea|bakery|bánh)/.test(text)) {
    return { uri: PLACE_FALLBACK_IMAGES.cafe };
  }
  if (/(nhà hàng|ẩm thực|ăn|quán|bistro|food|restaurant|lẩu|nướng)/.test(text)) {
    return { uri: PLACE_FALLBACK_IMAGES.restaurant };
  }
  if (/(công viên|dạo bộ|hồ|park|vườn|ngoài trời|quảng trường)/.test(text)) {
    return { uri: PLACE_FALLBACK_IMAGES.park };
  }
  if (/(phim|rạp|triển lãm|bảo tàng|nghệ thuật|gallery|museum|cinema|sách|book)/.test(text)) {
    return { uri: PLACE_FALLBACK_IMAGES.art };
  }
  if (/(bar|lounge|pub|rooftop|club|cocktail|nhạc)/.test(text)) {
    return { uri: PLACE_FALLBACK_IMAGES.lounge };
  }
  return { uri: PLACE_FALLBACK_IMAGES.default };
}

export async function getCalendarStatus(api: Api): Promise<CalendarStatus> {
  const response = await api.request<CalendarStatus>('/v1/me/calendar/status');
  return response.data;
}

export async function getDatePlans(
  api: Api,
  matchId?: string,
): Promise<DatePlan[]> {
  const query = matchId
    ? `/v1/date-plans?matchId=${encodeURIComponent(matchId)}`
    : '/v1/date-plans';
  return loadAllPages<DatePlan>(api, query);
}

export async function createDatePlan(
  api: Api,
  input: DatePlanCreateInput,
): Promise<DatePlan> {
  const response = await api.request<DatePlan>('/v1/date-plans', 'POST', input);
  return response.data;
}

export async function updateDatePlan(
  api: Api,
  id: string,
  input: DatePlanPatchInput,
): Promise<DatePlan> {
  const response = await api.request<DatePlan>(
    `/v1/date-plans/${id}`,
    'PATCH',
    input,
  );
  return response.data;
}

export async function fetchDatePlanIcs(api: Api, id: string): Promise<string> {
  return api.requestText(`/v1/date-plans/${id}/calendar.ics`);
}

function formatGCalUtc(iso: string): string {
  const ms = Date.parse(iso);
  const d = Number.isFinite(ms) ? new Date(ms) : new Date();
  return d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarUrl(plan: DatePlan): string {
  const startMs = Date.parse(plan.scheduledAt);
  const durationMs = Math.max(15, plan.durationMinutes || 90) * 60_000;
  const endIso = new Date(
    (Number.isFinite(startMs) ? startMs : Date.now()) + durationMs,
  ).toISOString();
  const params = [
    'action=TEMPLATE',
    `text=${encodeURIComponent(plan.title)}`,
    `dates=${formatGCalUtc(plan.scheduledAt)}/${formatGCalUtc(endIso)}`,
    ...(plan.locationName
      ? [`location=${encodeURIComponent(plan.locationName)}`]
      : []),
    ...(plan.notes ? [`details=${encodeURIComponent(plan.notes)}`] : []),
    ...(plan.timezone ? [`ctz=${encodeURIComponent(plan.timezone)}`] : []),
  ];
  return `https://calendar.google.com/calendar/render?${params.join('&')}`;
}

export function buildGoogleMapsDirectionsUrl(plan: DatePlan): string {
  const destination =
    typeof plan.locationLat === 'number' &&
    typeof plan.locationLng === 'number'
      ? `${plan.locationLat},${plan.locationLng}`
      : plan.locationName ?? '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export async function searchPlaces(
  api: Api,
  q: string,
  coords?: { lat: number; lon: number },
): Promise<PlaceSuggestion[]> {
  const params = [`q=${encodeURIComponent(q.trim())}`];
  if (coords) {
    params.push(`lat=${coords.lat}`, `lon=${coords.lon}`);
  }
  const res = await api.request<PlaceSuggestion[]>(
    `/v1/places/search?${params.join('&')}`,
  );
  return res.data;
}

export async function reversePlace(
  api: Api,
  lat: number,
  lon: number,
): Promise<PlaceSuggestion | null> {
  const res = await api.request<PlaceSuggestion | null>(
    `/v1/places/reverse?lat=${lat}&lon=${lon}`,
  );
  return res.data;
}

export async function getVenues(
  api: Api,
  q?: string,
  coords?: { lat: number; lon: number },
): Promise<VenueItem[]> {
  const params: string[] = [];
  if (q) params.push(`q=${encodeURIComponent(q)}`);
  if (coords) {
    params.push(`lat=${coords.lat}`, `lon=${coords.lon}`);
  }
  const path = params.length ? `/v1/venues?${params.join('&')}` : '/v1/venues';
  const res = await api.request<VenueItem[]>(path);
  return res.data;
}

export async function getVenueReviews(
  api: Api,
  venueId: string,
): Promise<VenueReview[]> {
  return loadAllPages<VenueReview>(
    api,
    `/v1/venues/${encodeURIComponent(venueId)}/reviews`,
  );
}

export async function submitVenueReview(
  api: Api,
  venueId: string,
  input: {
    rating: number;
    wellLit: boolean;
    crowdedEnough: boolean;
    comment?: string;
  },
): Promise<VenueReview> {
  const res = await api.request<VenueReview>(
    `/v1/venues/${encodeURIComponent(venueId)}/reviews`,
    'POST',
    input,
  );
  return res.data;
}

export async function submitDatePlanReview(
  api: Api,
  planId: string,
  input: {
    punctual: boolean;
    accuratePhotos: boolean;
    respectful: boolean;
    note?: string;
  },
): Promise<DatePlanReview> {
  const res = await api.request<DatePlanReview>(
    `/v1/date-plans/${encodeURIComponent(planId)}/reviews`,
    'POST',
    input,
  );
  return res.data;
}
