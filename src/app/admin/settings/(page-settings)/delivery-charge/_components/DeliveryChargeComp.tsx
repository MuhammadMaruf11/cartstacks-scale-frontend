"use client";

import { DeliveryChargeForm } from "./DeliveryChargeForm";
import DeliveryChargeRulesForm from "./DeliveryChargeRulesForm";

export default function DeliveryChargeComp() {
  return (
    <div className="space-y-6 mx-auto">
      <div className="admin-page-header">

        <div className="min-w-0 flex-1">
<h1 className="admin-page-title">Delivery Charge Management</h1>
<p className="admin-page-desc">Delivery zones and the charges applied to each.</p>
</div>
      </div>
      <DeliveryChargeForm />
      <DeliveryChargeRulesForm />
    </div>
  );
}
