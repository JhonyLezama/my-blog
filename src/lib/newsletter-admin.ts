export type SubscriberStatus = "pending" | "confirmed" | "unsubscribed";
export type SubscriberFilter = "all" | SubscriberStatus;

export interface SubscriberRow {
  id: string;
  email: string;
  locale: string;
  status: SubscriberStatus;
  created_at: string;
  confirmed_at: string | null;
  unsubscribed_at: string | null;
}

const STATUSES: SubscriberStatus[] = ["pending", "confirmed", "unsubscribed"];

export function normalizeSubscriberStatus(raw: string | undefined): SubscriberFilter {
  return STATUSES.find((status) => status === raw) ?? "all";
}
