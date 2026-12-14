import { Api, loadAllPages, type Envelope } from '../../shared/api';

export interface BlockedUser {
  targetUserId: string;
  createdAt: string;
}

export interface ReportReceipt {
  id: string;
  status: 'received';
}

export function getBlockedUsers(api: Api) {
  return loadAllPages<BlockedUser>(api, '/v1/blocks');
}

export function blockUser(api: Api, targetUserId: string) {
  return api.request<{ blocked: boolean }>('/v1/blocks', 'POST', {
    targetUserId,
  });
}

export function unblockUser(api: Api, targetUserId: string) {
  return api.request<{ blocked: boolean }>(
    `/v1/blocks/${encodeURIComponent(targetUserId)}`,
    'DELETE',
  );
}

export function submitReport(
  api: Api,
  report: {
    targetUserId: string;
    reasonCode: string;
    detail?: string;
    matchId?: string;
  },
) {
  return api.request<ReportReceipt>('/v1/reports', 'POST', report);
}

export type BlockedUsersPage = Envelope<BlockedUser[]>;
