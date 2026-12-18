import { resolveAddressSelection } from "./bd-address.util";
import type { AddressSelection } from "./bd-address.util";

/** Human-readable one-line address for Order.shippingAddress: "<house/road>, <Thana>, <District>, <Division>". */
export function composeShippingAddress(sel: AddressSelection, line: string): string {
  const r = resolveAddressSelection(sel);
  return [line.trim(), r?.thana, r?.district, r?.division].filter(Boolean).join(", ");
}
