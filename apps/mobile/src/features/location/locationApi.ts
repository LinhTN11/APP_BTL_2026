import { Api, type OwnLocationStatus } from '../../shared/api';

export interface LocationConsent {
  latitude: number;
  longitude: number;
  consent: true;
}

export function getOwnLocation(api: Api) {
  return api.request<OwnLocationStatus>('/v1/me/location');
}

export function saveOwnLocation(api: Api, location: LocationConsent) {
  return api.request<{ consent: true; updatedAt: string }>(
    '/v1/me/location',
    'PUT',
    location,
  );
}

export function deleteOwnLocation(api: Api) {
  return api.request<{ consent: false }>('/v1/me/location', 'DELETE');
}
