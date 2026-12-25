import {
  loadAllPages,
  type AiOpenerResult,
  type AiPracticePersonasResponse,
  type AiPracticeSession,
  type AiPracticeTurnResult,
  type AiReplySuggestionResult,
  type AiUnmatchInsightsResult,
  type Api,
} from '../../shared/api';

export async function generateOpeners(
  api: Api,
  targetUserId: string,
): Promise<AiOpenerResult> {
  const response = await api.request<AiOpenerResult>('/v1/ai/openers', 'POST', {
    targetUserId,
    consent: true,
  });
  return response.data;
}

export async function generateReplySuggestions(
  api: Api,
  matchId: string,
  tone: 'friendly' | 'playful' | 'thoughtful' = 'friendly',
): Promise<AiReplySuggestionResult> {
  const response = await api.request<AiReplySuggestionResult>(
    '/v1/ai/reply-suggestions',
    'POST',
    { matchId, consent: true, tone },
  );
  return response.data;
}

export async function getPracticePersonas(
  api: Api,
): Promise<AiPracticePersonasResponse> {
  const response = await api.request<AiPracticePersonasResponse>(
    '/v1/ai/practice/personas',
  );
  return response.data;
}

export async function getPracticeSessions(
  api: Api,
): Promise<AiPracticeSession[]> {
  return loadAllPages<AiPracticeSession>(api, '/v1/ai/practice/sessions');
}

export async function createPracticeSession(
  api: Api,
  personaId: string,
): Promise<AiPracticeSession> {
  const response = await api.request<AiPracticeSession>(
    '/v1/ai/practice/sessions',
    'POST',
    { personaId },
  );
  return response.data;
}

export async function sendPracticeMessage(
  api: Api,
  sessionId: string,
  text: string,
): Promise<AiPracticeTurnResult> {
  const response = await api.request<AiPracticeTurnResult>(
    `/v1/ai/practice/sessions/${encodeURIComponent(sessionId)}/messages`,
    'POST',
    { text },
  );
  return response.data;
}

export async function deletePracticeSession(
  api: Api,
  sessionId: string,
): Promise<void> {
  await api.request<{ deleted: boolean }>(
    `/v1/ai/practice/sessions/${encodeURIComponent(sessionId)}`,
    'DELETE',
  );
}

export async function getUnmatchInsights(
  api: Api,
): Promise<AiUnmatchInsightsResult> {
  const response = await api.request<AiUnmatchInsightsResult>(
    '/v1/ai/unmatch-insights',
    'POST',
    { consent: true },
  );
  return response.data;
}
