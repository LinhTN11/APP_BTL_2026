import {
  loadAllPages,
  type Api,
  type CalendarStatus,
  type DatePlan,
  type DatePlanCreateInput,
  type DatePlanPatchInput,
  type DatePlanReview,
  type VenueItem,
  type VenueReview,
} from '../../shared/api';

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

export async function getVenues(api: Api, q?: string): Promise<VenueItem[]> {
  const path = q ? `/v1/venues?q=${encodeURIComponent(q)}` : '/v1/venues';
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
