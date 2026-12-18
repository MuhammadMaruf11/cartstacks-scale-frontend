import { z } from "zod";
import { validateAddressSelection } from "@/lib/bdAddress";

export const checkoutSchema = z.object({
  // MINI PHASE 11: First / Last name are two inputs; they are joined into the one `customerName` the API takes.
  firstName: z.string().trim().min(1, "First name is required"),
  // optional: some customers have a single name; the joined name must still be at least 2 characters (below)
  lastName: z.string().trim().optional(),
  address: z.string().min(5, "Address is too short"),
  // MINI PHASE 12: Division / District / Thana-Upazila are picked from the bundled Bangladesh dataset (ids only). All
  // three are required, like City/Area was; the chain itself (district in division, thana in district) is checked by the
  // refinement below and again on the server. The full street/house address stays its own field above.
  divisionId: z.string().min(1, "Division is required"),
  districtId: z.string().min(1, "District is required"),
  thanaId: z.string().min(1, "Thana/Upazila is required"),
  phone: z.string().regex(/^01[3-9]\d{8}$/, "Invalid Bangladeshi phone number"),
  email: z.string().email().optional().or(z.literal("")),
  note: z.string().optional(),
  deliveryZoneId: z.string().min(1, "Please select a delivery area"),
  paymentMethodId: z.string().min(1, "Please select a payment method"),
});

// the joined name keeps the old rule (at least 2 characters)
export const checkoutSchemaWithName = checkoutSchema
  .refine(
    (d) => {
      // only judge the chain once all three are present (the per-field messages above cover the empty cases)
      if (!d.divisionId || !d.districtId || !d.thanaId) return true;
      return validateAddressSelection({ divisionId: d.divisionId, districtId: d.districtId, thanaId: d.thanaId }, { requireAll: true }).ok;
    },
    { message: "Please re-select this address: the district or thana does not match the division", path: ["thanaId"] },
  )
  .refine((d) => `${d.firstName} ${d.lastName ?? ""}`.trim().length >= 2, {
  message: "Name is required",
  path: ["firstName"],
});

export type CheckoutFormData = z.infer<typeof checkoutSchemaWithName>;
