import { Api, loadAllPages, type Match } from '../../shared/api';

export function getActiveMatches(api: Api) {
  return loadAllPages<Match>(api, '/v1/matches');
}

export function endMatch(api: Api, matchId: string, reasonCode?: string) {
  return api.request<{ ended: boolean }>(
    `/v1/matches/${encodeURIComponent(matchId)}`,
    'DELETE',
    reasonCode ? { reasonCode } : {},
  );
}
