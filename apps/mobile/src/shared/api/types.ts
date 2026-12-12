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
  age: number;
  gender: string;
  bio: string;
  datingGoal: string;
  interests: string[];
  lifestyle: { zodiac?: string; smoking?: string; drinking?: string };
  media: Media[];
  verification?: { status: string; mode: string };
  advanced?: AdvancedProfile;
}
export interface ProfilePatch {
  displayName?: string;
  dateOfBirth?: string;
  gender?: string;
  bio?: string;
  datingGoal?: string;
  interests?: string[];
  lifestyle?: {
    zodiac?: string | null;
    smoking?: string | null;
    drinking?: string | null;
  };
  advanced?: AdvancedProfile;
}
export interface Match {
  id: string;
  otherUser: { id: string; displayName: string };
  status: 'active' | 'ended';
  createdAt: string;
}
export interface Message {
  id: string;
  matchId: string;
  senderId: string;
  clientMessageId: string;
  kind: 'text' | 'gif' | 'sticker' | 'location';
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
  };
}
