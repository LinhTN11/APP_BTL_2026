export interface Session {
  token: string;
  expiresAt: string;
  user: { id: string; displayName: string };
}
export interface Media {
  id: string;
  kind: 'image' | 'video';
  url: string;
  position: number;
  caption?: string | null;
}
export interface AdvancedProfile {
  children?: string | null;
  heightCm?: number | null;
  education?: string | null;
  religion?: string | null;
  hometown?: string | null;
}
export interface Profile {
  userId: string;
  displayName: string;
  dateOfBirth?: string;
  visibility?: 'public' | 'hidden';
  incognito?: boolean;
  distanceKm?: number | null;
  reputationBadges?: string[];
  age: number;
  gender: string;
  bio: string;
  datingGoal: string;
  interests: string[];
  lifestyle: { zodiac?: string; smoking?: string; drinking?: string };
  media: Media[];
  verification?: { status: string; mode: string };
  advanced?: AdvancedProfile;
  personality?: PersonalityProfile | null;
  mood?: MoodStatus | null;
  music?: MusicProfile | null;
  likeGate?: LikeGatePublic | null;
}
export interface ProfilePatch {
  displayName?: string;
  dateOfBirth?: string;
  gender?: string;
  bio?: string;
  datingGoal?: string;
  visibility?: 'public' | 'hidden';
  incognito?: boolean;
  interests?: string[];
  lifestyle?: {
    zodiac?: string | null;
    smoking?: string | null;
    drinking?: string | null;
  };
  advanced?: AdvancedProfile;
}
export interface MatchLastMessage {
  id: string;
  kind: 'text' | 'gif' | 'sticker' | 'location' | 'image';
  text?: string;
  senderId: string;
  createdAt: string;
}
export interface Match {
  id: string;
  otherUser: {
    id: string;
    displayName: string;
    avatarUrl?: string | null;
    online?: boolean;
    lastSeenAt?: string | null;
    verified?: boolean;
  };
  status: 'active' | 'ended';
  createdAt: string;
  lastMessage?: MatchLastMessage | null;
  hasUnread?: boolean;
}
export interface Message {
  id: string;
  matchId: string;
  senderId: string;
  clientMessageId: string;
  kind: 'text' | 'gif' | 'sticker' | 'location' | 'image';
  text?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}
export interface Preferences {
  genders: string[];
  minAge: number;
  maxAge: number;
  radiusKm: number;
  advancedFilters?: Omit<AdvancedProfile, 'heightCm'> & {
    datingGoal?: string | null;
    minHeightCm?: number | null;
    maxHeightCm?: number | null;
  };
}
export interface Capability {
  name: string;
  mode: 'real' | 'demo' | 'unavailable';
  reason?: string;
  provider?: string;
  databaseMode?: 'cloud' | 'emulator';
  projectId?: string;
  namespace?: string;
  storage?: string;
  notice?: string;
}
export interface OwnLocationStatus {
  hasLocation: boolean;
  updatedAt: string | null;
}
export type ProfileRequirement = 'displayName' | 'dateOfBirth' | 'bio' | 'media';
export interface Envelope<T> {
  data: T;
  meta?: {
    nextCursor: string | null;
    radiusAvailable?: boolean;
    reason?: string;
    emptyReason?: string;
    ownProfileComplete?: boolean;
    missingRequirements?: ProfileRequirement[];
    otherReadAt?: string | null;
  };
}

export type PlanTier = 'free' | 'plus' | 'gold';

export interface PlanFeatures {
  advancedFilters: boolean;
  curatedPicks: boolean;
  sentLikes: boolean;
  superLikeDailyQuota: number;
}

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  description: string;
  durationDays: number | null;
  priceVnd?: number;
  features: PlanFeatures;
}

export interface PlansCatalogResponse {
  billingMode: 'demo' | 'unavailable';
  notice: string;
  plans: PlanDefinition[];
}

export interface EntitlementSummary {
  plan: PlanTier;
  mode: 'real' | 'demo';
  expiresAt: string | null;
  features: PlanFeatures;
  walletBalanceVnd?: number;
  superLikesUsedToday: number;
  superLikesRemaining: number;
}

export interface DemoPurchaseResult {
  purchaseId: string;
  plan: 'plus' | 'gold';
  priceVnd?: number;
  walletBalanceVnd?: number;
  mode: 'demo';
  expiresAt: string;
  features: PlanFeatures;
}

export interface CuratedPick {
  profile: Profile;
  score: number;
  reasons: string[];
}

export interface SentLikeItem {
  targetProfile: Profile;
  action: 'like' | 'super_like';
  createdAt: string;
}

export interface SuperLikeResult {
  swipeId: string;
  action: 'super_like';
  match: Match | null;
  superLikesRemaining: number;
}

export type DatePlanStatus = 'proposed' | 'accepted' | 'declined' | 'cancelled';

export interface DatePlan {
  id: string;
  matchId: string;
  proposerId: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  timezone: string;
  locationName: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
  locationImageUrl?: string | null;
  notes: string | null;
  status: DatePlanStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DatePlanCreateInput {
  matchId: string;
  title: string;
  scheduledAt: string;
  durationMinutes?: number;
  timezone: string;
  locationName?: string;
  locationLat?: number;
  locationLng?: number;
  locationImageUrl?: string;
  notes?: string;
  clientRequestId?: string;
}

export interface DatePlanPatchInput {
  action?: 'accept' | 'decline' | 'cancel';
  title?: string;
  scheduledAt?: string;
  durationMinutes?: number;
  timezone?: string;
  locationName?: string;
  locationLat?: number;
  locationLng?: number;
  locationImageUrl?: string;
  notes?: string;
}

export interface CalendarStatus {
  exportIcs: {
    mode: 'real';
    format: string;
    notice: string;
  };
  googleCalendarSync: {
    mode: 'unavailable';
    reason: string;
  };
  appleCalendarSync: {
    mode: 'unavailable';
    reason: string;
  };
}

export interface AiOpenerResult {
  mode: 'real' | 'demo';
  model: string;
  sharedPoints: string[];
  suggestions: string[];
  autoSent: false;
}

export interface AiReplySuggestionResult {
  mode: 'real' | 'demo';
  model: string;
  suggestions: string[];
  autoSent: false;
}

export interface AiPracticePersona {
  id: string;
  name: string;
  role: string;
  opener: string;
}

export interface AiPracticePersonasResponse {
  isAiSimulation: true;
  notice: string;
  personas: AiPracticePersona[];
}

export interface AiPracticeMessage {
  id: string;
  role: 'user' | 'assistant';
  kind?: 'text' | 'sticker' | 'gif';
  text: string;
  payload?: {
    catalogId: string;
    label: string;
    url?: string;
    previewUrl?: string;
  };
  createdAt: string;
}

export interface AiPracticeSession {
  id: string;
  userId: string;
  personaId: string;
  personaName: string;
  isAiSimulation: true;
  messages: AiPracticeMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AiPracticeTurnResult {
  sessionId: string;
  userMessage: AiPracticeMessage;
  assistantMessage: AiPracticeMessage;
  extraMessages?: AiPracticeMessage[];
  mode: 'real' | 'demo';
  model: string;
  isAiSimulation: true;
}

export interface AiUnmatchInsightsResult {
  mode: 'real' | 'demo';
  model: string;
  sampleSize: number;
  topReasons: Array<{ reasonCode: string; count: number }>;
  insights: string[];
}

export interface SafetyGuide {
  id: string;
  title: string;
  summary: string;
  tips: string[];
}

export interface SafetyReportReason {
  code: string;
  label: string;
}

export interface SafetyResources {
  guides: SafetyGuide[];
  redFlags: string[];
  reportReasons: SafetyReportReason[];
  disclaimer: string;
}

export interface SafetyContentCheckResult {
  flagged: boolean;
  severity: 'none' | 'medium' | 'high';
  categories: string[];
  reasons: string[];
  guidance: string;
  mode: 'rule' | 'ai' | 'demo';
  aiFallback: boolean;
  autoActionTaken: false;
}

export interface ReportSummary {
  id: string;
  targetUserId: string;
  matchId: string | null;
  reasonCode: string;
  status: string;
  createdAt: string;
}

export interface ContactBlockItem {
  id: string;
  hashPrefix: string;
  label: string | null;
  createdAt: string;
}

export interface ContactBlockCreateResult {
  added: number;
  items: ContactBlockItem[];
  notice: string;
}

export interface PersonalityProfile {
  type: string;
  title?: string;
  summary: string;
  description?: string;
  traits?: string[];
  version: string;
  visible: boolean;
  answeredAt: string;
}

export interface MbtiQuestion {
  id: string;
  dimension: string;
  prompt: string;
  optionA: string;
  optionB: string;
}

export interface MbtiQuizResponse {
  version: string;
  disclaimer: string;
  questions: MbtiQuestion[];
}

export interface MoodStatus {
  code: string;
  label: string;
  expiresAt: string;
  updatedAt: string;
}

export interface ItunesTrackItem {
  id: string;
  trackName: string;
  artistName: string;
  collectionName?: string | null;
  genre?: string | null;
  artworkUrl?: string | null;
  previewUrl?: string | null;
}

export interface ItunesSearchResponse {
  mode: 'real';
  items: ItunesTrackItem[];
}

export interface MusicProfile {
  artists: string[];
  genres: string[];
  tracks?: ItunesTrackItem[];
  provider: 'manual' | 'demo_spotify' | 'itunes';
  updatedAt: string;
}

export interface MusicStatusResponse {
  music: MusicProfile | null;
  oauthProviders: {
    spotify: { mode: 'real' | 'demo' | 'unavailable'; reason: string };
    appleMusic: { mode: 'unavailable'; reason: string };
    itunes?: { mode: 'real'; reason: string };
  };
}

export interface SpotifyArtistItem {
  id: string;
  name: string;
  genres: string[];
}

export interface SpotifySearchResponse {
  mode: 'real' | 'demo';
  items: SpotifyArtistItem[];
}

export interface LikeGatePublic {
  question: string;
  updatedAt: string;
}

export interface LikeGateOwn {
  question: string;
  answer: string;
  updatedAt: string;
}

export interface ChatGameEntry {
  id: string;
  round: number;
  userId: string;
  action: 'answer' | 'skip';
  prompt: string;
  responseText: string | null;
  createdAt: string;
}

export interface ChatGameState {
  matchId: string;
  status: 'active' | 'ended';
  round: number;
  maxRounds: number;
  turnUserId: string;
  mode: 'truth' | 'dare';
  prompt: string;
  history: ChatGameEntry[];
  updatedAt: string;
}

export interface VenueVoucher {
  mode: 'demo';
  title: string;
  code: string;
  notice: string;
}

export interface VenueItem {
  id: string;
  name: string;
  category: string;
  district: string;
  address: string;
  latitude?: number;
  longitude?: number;
  imageUrl?: string | null;
  distanceKm?: number | null;
  source: string;
  safetyNotes: string[];
  voucher: VenueVoucher | null;
  reviewCount: number;
  avgRating: number | null;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  category: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  imageUrl?: string | null;
}

export interface VenueReview {
  id: string;
  venueId: string;
  rating: number;
  wellLit: boolean;
  crowdedEnough: boolean;
  comment: string | null;
  createdAt: string;
}

export interface ExploreTopic {
  id: string;
  label: string;
  keywords: string[];
}

export interface ExploreVibe {
  id: string;
  label: string;
  datingGoals: string[];
}

export interface ExploreTaxonomyResponse {
  topics: ExploreTopic[];
  vibes: ExploreVibe[];
  notice: string;
}

export interface SafetyKeywordItem {
  id: string;
  keyword: string;
  createdAt: string;
}

export interface AccountStatusSummary {
  accountStatus: string;
  restricted: boolean;
  reason: string | null;
  canAppeal: boolean;
  appeals: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
  }>;
}

export interface DatePlanReview {
  id: string;
  datePlanId: string;
  punctual: boolean;
  accuratePhotos: boolean;
  respectful: boolean;
  note: string | null;
  createdAt: string;
}

export interface BoostStatus {
  active: boolean;
  tier: 'boost' | 'super_boost' | null;
  expiresAt: string | null;
  mode: 'demo' | 'unavailable' | 'real';
}

export interface RewindResult {
  rewound: boolean;
  targetUserId: string;
}
