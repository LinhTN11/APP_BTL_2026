import {
  loadAllPages,
  type Api,
  type BoostStatus,
  type CuratedPick,
  type DemoPurchaseResult,
  type EntitlementSummary,
  type PlansCatalogResponse,
  type RewindResult,
  type SentLikeItem,
  type SuperLikeResult,
} from '../../shared/api';

export async function getPlans(api: Api): Promise<PlansCatalogResponse> {
  const response = await api.request<PlansCatalogResponse>('/v1/plans');
  return response.data;
}

export async function getMyEntitlements(
  api: Api,
): Promise<EntitlementSummary> {
  const response = await api.request<EntitlementSummary>('/v1/me/entitlements');
  return response.data;
}

export async function purchaseDemoPlan(
  api: Api,
  plan: 'plus' | 'gold',
  clientPurchaseId: string,
): Promise<DemoPurchaseResult> {
  const response = await api.request<DemoPurchaseResult>(
    '/v1/demo/purchases',
    'POST',
    { plan, clientPurchaseId },
  );
  return response.data;
}

export async function resetDemoWallet(
  api: Api,
): Promise<{ walletBalanceVnd: number; mode: 'demo' }> {
  const response = await api.request<{ walletBalanceVnd: number; mode: 'demo' }>(
    '/v1/demo/wallet/reset',
    'POST',
    {},
  );
  return response.data;
}

export async function getCuratedPicks(
  api: Api,
  limit = 10,
): Promise<CuratedPick[]> {
  const response = await api.request<CuratedPick[]>(
    `/v1/me/curated-picks?limit=${limit}`,
  );
  return response.data;
}

export async function sendSuperLike(
  api: Api,
  targetUserId: string,
  gateAnswer?: string,
): Promise<SuperLikeResult> {
  const response = await api.request<SuperLikeResult>(
    '/v1/super-likes',
    'POST',
    {
      targetUserId,
      ...(gateAnswer ? { gateAnswer } : {}),
    },
  );
  return response.data;
}

export async function getSentLikes(api: Api): Promise<SentLikeItem[]> {
  return loadAllPages<SentLikeItem>(api, '/v1/me/sent-likes');
}

export async function getBoostStatus(api: Api): Promise<BoostStatus> {
  const res = await api.request<BoostStatus>('/v1/me/boost');
  return res.data;
}

export async function activateBoost(
  api: Api,
  tier: 'boost' | 'super_boost' = 'boost',
): Promise<BoostStatus> {
  const res = await api.request<BoostStatus>('/v1/me/boost', 'POST', { tier });
  return res.data;
}

export async function rewindLastPass(api: Api): Promise<RewindResult> {
  const res = await api.request<RewindResult>('/v1/swipes/rewind', 'POST', {});
  return res.data;
}
