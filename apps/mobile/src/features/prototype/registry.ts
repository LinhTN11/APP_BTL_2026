import { accountSpecs } from '../account/data/specs';
import { aiSpecs } from '../ai/data/specs';
import type { ScreenId } from '../catalog/screenCatalog';
import { datesSpecs } from '../dates/data/specs';
import { personalizationSpecs } from '../personalization/data/specs';
import { premiumSpecs } from '../premium/data/specs';
import type { PrototypeScreenSpec } from './types';

const allSpecs: readonly PrototypeScreenSpec[] = [
  ...accountSpecs,
  ...personalizationSpecs,
  ...datesSpecs,
  ...aiSpecs,
  ...premiumSpecs,
];

const specMap = new Map<ScreenId, PrototypeScreenSpec>(
  allSpecs.map(spec => [spec.id, spec]),
);

export function findPrototypeSpec(
  id: ScreenId,
): PrototypeScreenSpec | undefined {
  return specMap.get(id);
}
