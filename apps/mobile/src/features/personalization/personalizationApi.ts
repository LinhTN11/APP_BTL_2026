import type {
  Api,
  ChatGameState,
  ItunesSearchResponse,
  ItunesTrackItem,
  LikeGateOwn,
  MbtiQuizResponse,
  MoodStatus,
  MusicProfile,
  MusicStatusResponse,
  PersonalityProfile,
  SpotifySearchResponse,
} from '../../shared/api';

export async function getMbtiQuiz(api: Api): Promise<MbtiQuizResponse> {
  const res = await api.request<MbtiQuizResponse>('/v1/personality/quiz');
  return res.data;
}

export async function submitMbtiQuiz(
  api: Api,
  answers: Array<{ questionId: string; choice: 'A' | 'B' }>,
  visible = true,
): Promise<PersonalityProfile> {
  const res = await api.request<PersonalityProfile>(
    '/v1/me/personality',
    'POST',
    { answers, visible },
  );
  return res.data;
}

export async function setMbtiVisibility(
  api: Api,
  visible: boolean,
): Promise<PersonalityProfile> {
  const res = await api.request<PersonalityProfile>(
    '/v1/me/personality',
    'PATCH',
    { visible },
  );
  return res.data;
}

export async function deleteMbtiResult(api: Api): Promise<void> {
  await api.request<{ deleted: boolean }>('/v1/me/personality', 'DELETE');
}

export async function getMusicStatus(api: Api): Promise<MusicStatusResponse> {
  const res = await api.request<MusicStatusResponse>('/v1/me/music');
  return res.data;
}

export async function saveMusicTaste(
  api: Api,
  artists: string[],
  genres: string[],
  provider: 'manual' | 'demo_spotify' | 'itunes' = 'manual',
  tracks?: ItunesTrackItem[],
): Promise<MusicProfile> {
  const res = await api.request<MusicProfile>('/v1/me/music', 'PUT', {
    consent: true,
    artists,
    genres,
    provider,
    ...(tracks && tracks.length
      ? {
          tracks: tracks.slice(0, 5).map(t => ({
            id: t.id,
            trackName: t.trackName,
            artistName: t.artistName,
            ...(t.genre ? { genre: t.genre } : {}),
            ...(t.artworkUrl ? { artworkUrl: t.artworkUrl } : {}),
            ...(t.previewUrl ? { previewUrl: t.previewUrl } : {}),
          })),
        }
      : {}),
  });
  return res.data;
}

export async function searchItunesTracks(
  api: Api,
  q: string,
): Promise<ItunesSearchResponse> {
  const res = await api.request<ItunesSearchResponse>(
    `/v1/music/itunes/search?q=${encodeURIComponent(q)}`,
  );
  return res.data;
}

export async function deleteMusicTaste(api: Api): Promise<void> {
  await api.request<{ deleted: boolean }>('/v1/me/music', 'DELETE');
}

export async function searchSpotifyArtists(
  api: Api,
  q: string,
): Promise<SpotifySearchResponse> {
  const res = await api.request<SpotifySearchResponse>(
    `/v1/music/spotify/search?q=${encodeURIComponent(q)}`,
  );
  return res.data;
}

export async function importDemoSpotify(api: Api): Promise<MusicProfile> {
  const res = await api.request<MusicProfile>(
    '/v1/me/music/import-spotify',
    'POST',
    { consent: true },
  );
  return res.data;
}

export async function getLikeGate(api: Api): Promise<LikeGateOwn | null> {
  const res = await api.request<LikeGateOwn | null>('/v1/me/like-gate');
  return res.data;
}

export async function saveLikeGate(
  api: Api,
  question: string,
  answer: string,
): Promise<LikeGateOwn> {
  const res = await api.request<LikeGateOwn>('/v1/me/like-gate', 'PUT', {
    question,
    answer,
  });
  return res.data;
}

export async function deleteLikeGate(api: Api): Promise<void> {
  await api.request<{ deleted: boolean }>('/v1/me/like-gate', 'DELETE');
}

export async function saveMood(
  api: Api,
  code: string,
  label: string,
  expiresHours = 24,
): Promise<MoodStatus> {
  const res = await api.request<MoodStatus>('/v1/me/mood', 'PUT', {
    code,
    label,
    expiresHours,
  });
  return res.data;
}

export async function deleteMood(api: Api): Promise<void> {
  await api.request<{ deleted: boolean }>('/v1/me/mood', 'DELETE');
}

export async function getChatGame(
  api: Api,
  matchId: string,
): Promise<ChatGameState | null> {
  const res = await api.request<ChatGameState | null>(
    `/v1/matches/${encodeURIComponent(matchId)}/game`,
  );
  return res.data;
}

export interface IcebreakerCard {
  id: string;
  mode: 'truth' | 'dare';
  prompt: string;
}

export async function generateIcebreakerPack(
  api: Api,
  matchId: string,
): Promise<{ cards: IcebreakerCard[]; mode: 'real' | 'demo' }> {
  const res = await api.request<{
    cards: IcebreakerCard[];
    mode: 'real' | 'demo';
  }>(`/v1/matches/${encodeURIComponent(matchId)}/icebreakers/pack`, 'POST');
  return res.data;
}

export async function postChatGameAction(
  api: Api,
  matchId: string,
  input: {
    action: 'start' | 'answer' | 'skip' | 'end';
    mode?: 'truth' | 'dare';
    responseText?: string;
  },
): Promise<ChatGameState> {
  const res = await api.request<ChatGameState>(
    `/v1/matches/${encodeURIComponent(matchId)}/game`,
    'POST',
    input,
  );
  return res.data;
}
