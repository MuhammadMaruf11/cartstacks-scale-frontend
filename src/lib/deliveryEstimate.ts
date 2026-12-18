// Delivery window text for a delivery zone, or null when the admin has not configured one
// (the caller then shows nothing: no misleading default dates). Purely based on the SELECTED
// zone's configured days; never on IP location.
export function formatDeliveryEstimate(
  zone?: { minDeliveryDays?: number | null; maxDeliveryDays?: number | null } | null,
): string | null {
  const min = zone?.minDeliveryDays;
  const max = zone?.maxDeliveryDays;
  if (min === null || min === undefined || max === null || max === undefined) return null;
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < min) return null;
  const unit = (n: number) => (n === 1 ? "day" : "days");
  if (max === 0) return "Same day";
  return min === max ? `${max} ${unit(max)}` : `${min}–${max} ${unit(max)}`;
}
