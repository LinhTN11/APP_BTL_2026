import {
  Api,
  loadAllPages,
  type AccountStatusSummary,
  type ContactBlockCreateResult,
  type ContactBlockItem,
  type Envelope,
  type ReportSummary,
  type SafetyContentCheckResult,
  type SafetyKeywordItem,
  type SafetyResources,
} from '../../shared/api';

export interface BlockedUser {
  targetUserId: string;
  createdAt: string;
  displayName?: string;
  avatarUrl?: string | null;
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

export async function getSafetyResources(api: Api): Promise<SafetyResources> {
  const response = await api.request<SafetyResources>('/v1/safety/resources');
  return response.data;
}

export async function checkSafetyContent(
  api: Api,
  text: string,
  useAi = false,
  consent = false,
): Promise<SafetyContentCheckResult> {
  const response = await api.request<SafetyContentCheckResult>(
    '/v1/safety/content-check',
    'POST',
    { text, ...(useAi ? { useAi: true, consent } : {}) },
  );
  return response.data;
}

export function getMyReports(api: Api): Promise<ReportSummary[]> {
  return loadAllPages<ReportSummary>(api, '/v1/reports');
}

export function getContactBlocks(api: Api): Promise<ContactBlockItem[]> {
  return loadAllPages<ContactBlockItem>(api, '/v1/me/contact-blocks');
}

export async function addContactBlocks(
  api: Api,
  contacts: Array<{ phone: string; label?: string }>,
): Promise<ContactBlockCreateResult> {
  const response = await api.request<ContactBlockCreateResult>(
    '/v1/me/contact-blocks',
    'POST',
    { consent: true, contacts },
  );
  return response.data;
}

export function deleteContactBlock(api: Api, id: string) {
  return api.request<{ deleted: boolean }>(
    `/v1/me/contact-blocks/${encodeURIComponent(id)}`,
    'DELETE',
  );
}

export async function getSafetyKeywords(
  api: Api,
): Promise<SafetyKeywordItem[]> {
  const res = await api.request<SafetyKeywordItem[]>('/v1/me/safety-keywords');
  return res.data;
}

export async function addSafetyKeyword(
  api: Api,
  keyword: string,
): Promise<SafetyKeywordItem> {
  const res = await api.request<SafetyKeywordItem>(
    '/v1/me/safety-keywords',
    'POST',
    { keyword },
  );
  return res.data;
}

export function deleteSafetyKeyword(api: Api, id: string) {
  return api.request<{ deleted: boolean }>(
    `/v1/me/safety-keywords/${encodeURIComponent(id)}`,
    'DELETE',
  );
}

export async function getAccountStatus(
  api: Api,
): Promise<AccountStatusSummary> {
  const res = await api.request<AccountStatusSummary>('/v1/me/account-status');
  return res.data;
}

export function submitAccountAppeal(api: Api, reason: string) {
  return api.request<{ id: string; status: string }>(
    '/v1/me/appeals',
    'POST',
    { reason },
  );
}
