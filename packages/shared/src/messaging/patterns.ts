export const DELIVERY_TRACKING_PATTERNS = {
  PING: 'delivery-tracking.ping',
} as const;

export const INGESTION_PATTERNS = {
  PING: 'ingestion.ping',
  CREATE_ORDER: 'ingestion.orders.create',
  ASSIGN_ORDER: 'ingestion.orders.assign',
  LIST_RIDERS: 'ingestion.riders.list',
} as const;

export const NOTIFICATION_PATTERNS = {
  PING: 'notification.ping',
} as const;

export const PUBLIC_TRACKING_PATTERNS = {
  PING: 'public-tracking.ping',
} as const;
