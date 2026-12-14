import type { ScreenId } from '../catalog/screenCatalog';

export type PrototypeScreenType =
  | 'form'
  | 'permission'
  | 'camera'
  | 'status'
  | 'catalog'
  | 'settings'
  | 'quiz'
  | 'result'
  | 'integration'
  | 'game'
  | 'safety'
  | 'warning'
  | 'media'
  | 'review'
  | 'places'
  | 'date'
  | 'share'
  | 'sos'
  | 'ai'
  | 'chat'
  | 'explore'
  | 'plan'
  | 'list';

export interface PrototypeScreenSpec {
  id: ScreenId;
  title: string;
  feature: string;
  type: PrototypeScreenType;
  summary: string;
  intro: string;
  fields?: readonly string[];
  items: readonly string[];
  next?: ScreenId;
  action?: string;
  points: readonly string[];
}
