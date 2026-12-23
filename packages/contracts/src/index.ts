export type ProviderMode = "real" | "demo" | "unavailable";
export type Gender = "female" | "male" | "other";
export type DatingGoal = "relationship" | "friendship" | "casual" | "unsure";
export type LifestyleFrequency =
  | "never"
  | "sometimes"
  | "often"
  | "prefer_not_to_say";
export interface Lifestyle {
  zodiac?: string;
  smoking?: LifestyleFrequency;
  drinking?: LifestyleFrequency;
}
export interface Capability {
  name: string;
  mode: ProviderMode;
  reason?: string;
  model?: string;
  provider?: "firestore";
  databaseMode?: "cloud" | "emulator";
  projectId?: string;
  namespace?: string;
  storage?: string;
  notice?: string;
}
export interface DatabaseStatus {
  provider: "firestore";
  mode: "cloud" | "emulator";
  projectId: string;
  namespace: string;
}
export interface AdvancedProfile {
  children?: "none" | "have" | "want" | "unsure" | "prefer_not_to_say" | null;
  heightCm?: number | null;
  education?: string | null;
  religion?: string | null;
  hometown?: string | null;
}
export interface AdvancedFilters extends Omit<AdvancedProfile, "heightCm"> {
  datingGoal?: DatingGoal | null;
  minHeightCm?: number | null;
  maxHeightCm?: number | null;
}
export interface User {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
}
export interface Session {
  token: string;
  expiresAt: string;
  user: User;
}
export interface FirebaseExchange { idToken: string }
export interface FirebaseClientConfig { apiKey: string; appId: string; authDomain: string; projectId: string }
export interface AuthMethods {
  firebase: { mode: "real"; config: FirebaseClientConfig } | { mode: "unavailable"; reason: string };
  email: { mode: "real" } | { mode: "unavailable"; reason: string };
  google: { mode: "real"; webClientId: string } | { mode: "unavailable"; reason: string };
}
export interface Media {
  id: string;
  kind: "image" | "video";
  url: string;
  position: number;
}
export interface Profile {
  userId: string;
  displayName: string;
  dateOfBirth?: string;
  visibility?: "public" | "hidden";
  incognito?: boolean;
  distanceKm?: number | null;
  reputationBadges?: string[];
  age: number;
  gender: Gender;
  bio: string;
  datingGoal: DatingGoal;
  interests: string[];
  lifestyle: Lifestyle;
  media: Media[];
  verification?: { status: string; mode: ProviderMode };
  advanced?: AdvancedProfile;
  personality?: {
    type: string;
    summary: string;
    version: string;
    visible: boolean;
    answeredAt: string;
  } | null;
  mood?: {
    code: string;
    label: string;
    expiresAt: string;
    updatedAt: string;
  } | null;
  music?: {
    artists: string[];
    genres: string[];
    provider: "manual" | "demo_spotify";
    updatedAt: string;
  } | null;
  likeGate?: {
    question: string;
    updatedAt: string;
  } | null;
}
export type PublicProfile = Omit<Profile, "dateOfBirth">;
export interface Preferences {
  genders: Gender[];
  minAge: number;
  maxAge: number;
  radiusKm: number;
  advancedFilters?: AdvancedFilters;
}
export interface MatchLastMessage {
  id: string;
  kind: "text" | "gif" | "sticker" | "location" | "image";
  text?: string;
  senderId: string;
  createdAt: string;
}
export interface Match {
  id: string;
  otherUser: User;
  status: "active" | "ended";
  createdAt: string;
  lastMessage?: MatchLastMessage | null;
  hasUnread?: boolean;
}
export interface Message {
  id: string;
  matchId: string;
  senderId: string;
  clientMessageId: string;
  kind: "text" | "gif" | "sticker" | "location" | "image";
  text?: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}
export type ProfileRequirement = "displayName" | "dateOfBirth" | "bio" | "media";
export interface ApiSuccess<T> {
  data: T;
  meta?: {
    nextCursor: string | null;
    radiusAvailable?: boolean;
    reason?: string;
    emptyReason?: string;
    ownProfileComplete?: boolean;
    missingRequirements?: ProfileRequirement[];
  };
}
export interface ApiError {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string>;
    requestId: string;
  };
}
export interface OtpChallenge {
  challengeId: string;
  expiresAt: string;
  mode: "demo";
  demoCode?: string;
}
export type DemoAccount = "A" | "B" | "C" | "D";
export interface Block {
  targetUserId: string;
  createdAt: string;
}
export interface Verification {
  status: "not_submitted" | "pending";
  mode: "demo";
  submittedAt?: string;
}
export type LifestylePatch = { [K in keyof Lifestyle]?: Lifestyle[K] | null };
export type ProfilePatch = Partial<
  Pick<
    Profile,
    | "displayName"
    | "dateOfBirth"
    | "gender"
    | "bio"
    | "datingGoal"
    | "visibility"
    | "incognito"
    | "interests"
    | "advanced"
  >
> & { lifestyle?: LifestylePatch };
export type PreferencesPatch = Partial<Preferences>;
export interface LocationInput {
  latitude: number;
  longitude: number;
  consent: true;
}
export interface SwipeInput {
  targetUserId: string;
  action: "like" | "pass";
  gateAnswer?: string;
}
export interface SwipeResult {
  swipeId: string;
  match: Match | null;
}
export type MessageInput =
  | { clientMessageId: string; kind: "text"; text: string }
  | {
      clientMessageId: string;
      kind: "gif" | "sticker";
      payload: { catalogId: string };
    }
  | {
      clientMessageId: string;
      kind: "location";
      payload: {
        latitude: number;
        longitude: number;
        consent?: true;
        label?: string;
      };
    };
export interface ReportInput {
  targetUserId: string;
  reasonCode: string;
  detail?: string;
  matchId?: string;
}
export type SocketSubscribeAck =
  | { ok: true }
  | { ok: false; error: { code: string; message: string } };
export interface MatchEndedEvent {
  matchId: string;
  reason: "blocked" | "unmatched";
}
/** Notification only; reconcile authorized membership through GET /v1/matches. */
export interface MatchCreatedEvent {
  matchId: string;
}

export type PlanTier = "free" | "plus" | "gold";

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
  priceVnd: number;
  features: PlanFeatures;
}

export interface EntitlementSummary {
  plan: PlanTier;
  mode: "real" | "demo";
  expiresAt: string | null;
  features: PlanFeatures;
  walletBalanceVnd?: number;
  superLikesUsedToday: number;
  superLikesRemaining: number;
}

export interface CuratedPick {
  profile: PublicProfile;
  score: number;
  reasons: string[];
}

export interface SentLikeItem {
  targetProfile: PublicProfile;
  action: "like" | "super_like";
  createdAt: string;
}

export type DatePlanStatus = "proposed" | "accepted" | "declined" | "cancelled";

export interface DatePlan {
  id: string;
  matchId: string;
  proposerId: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  timezone: string;
  locationName: string | null;
  notes: string | null;
  status: DatePlanStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SafetyContentCheckResult {
  flagged: boolean;
  severity: "none" | "medium" | "high";
  categories: string[];
  reasons: string[];
  guidance: string;
  mode: "rule" | "ai" | "demo";
  aiFallback: boolean;
  autoActionTaken: false;
}

export interface ContactBlockItem {
  id: string;
  hashPrefix: string;
  label: string | null;
  createdAt: string;
}

export interface AiPracticeMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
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

export interface VenueItem {
  id: string;
  name: string;
  category: string;
  district: string;
  address: string;
  source: string;
  safetyNotes: string[];
  voucher: {
    mode: "demo";
    title: string;
    code: string;
    notice: string;
  } | null;
  reviewCount: number;
  avgRating: number | null;
}

export interface SafetyKeywordItem {
  id: string;
  keyword: string;
  createdAt: string;
}

export interface BoostStatus {
  active: boolean;
  tier: "boost" | "super_boost" | null;
  expiresAt: string | null;
  mode: "demo" | "unavailable" | "real";
}
