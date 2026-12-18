// MINI PHASE 12: how the Bangladesh address selection narrows the admin's delivery zones.
// Delivery zones are unchanged (DeliveryCharge rows, priced by the server). An admin may tag a zone with a division and a
// district (free text). Those tags are compared with the customer's selection by normalised official name, with the
// common alternative spellings (Chittagong/Chattogram, Barisal/Barishal ...) folded together. This is the same rule the
// checkout used before this phase, just driven by the real dataset instead of by the tags themselves.
import { normalizeAreaName, selectionNames } from "./bd-address.util";
import type { AddressSelection } from "./bd-address.util";

export interface ZoneTags {
  division?: string | null;
  district?: string | null;
}

export interface CodZone extends ZoneTags { isDhaka: boolean }

/** Resolve only an unambiguous active-zone candidate for an already validated address category. */
export function zonesForCodCategory<T extends CodZone>(zones: readonly T[], insideDhaka: boolean): T[] {
  return zones.filter((zone) => zone.isDhaka === insideDhaka);
}

/** True when the admin has tagged at least one zone with a division (otherwise the flat zone list is used, as before). */
export function hasZoneHierarchy(zones: readonly ZoneTags[]): boolean {
  return zones.some((z) => !!z.division);
}

/**
 *  - no zone is tagged                         -> every zone (flat list, unchanged behaviour)
 *  - nothing selected yet                      -> none (a zone is never offered/auto-picked before the customer chose)
 *  - the division has district-tagged zones    -> none until a district is selected, then only that district's zones
 *  - the division has no district tags         -> the division's zones
 * A selection that matches no configured zone yields none: the caller shows an explicit "not configured" message.
 */
export function visibleZonesFor<T extends ZoneTags>(zones: readonly T[], sel: AddressSelection | null | undefined): T[] {
  if (!hasZoneHierarchy(zones)) return [...zones];
  const { division, district } = selectionNames(sel);
  if (!division) return [];
  const inDivision = zones.filter((z) => normalizeAreaName(z.division) === division);
  const divisionHasDistrictTags = inDivision.some((z) => !!z.district);
  if (divisionHasDistrictTags && !district) return [];
  return inDivision.filter((z) => !district || normalizeAreaName(z.district) === district);
}
