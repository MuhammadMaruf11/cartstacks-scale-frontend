"use client";

import { Avatar } from "antd";
import { customerIdentity } from "@/lib/customerOrders";

/** Customer picture, or the initials avatar when there is no usable image (or it fails to load). Shared by the list and the details page. */
export default function CustomerAvatar({ customer, size = 36 }: { customer: Parameters<typeof customerIdentity>[0]; size?: number }) {
  const id = customerIdentity(customer);
  return (
    <Avatar src={id.avatarSrc} size={size} alt={id.name} className="shrink-0 bg-slate-200! text-slate-700! font-semibold">
      {id.initials}
    </Avatar>
  );
}
