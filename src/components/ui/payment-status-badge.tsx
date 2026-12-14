import { Badge } from "@/components/ui/badge";
import {
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
  type PaymentStatus,
} from "@/lib/types";

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge className={PAYMENT_STATUS_COLORS[status]}>
      {PAYMENT_STATUS_LABELS[status]}
    </Badge>
  );
}
