export type CreateOrderPayload = {
  triggeredBy: string;
  riderId?: string;
  senderName: string;
  senderAddress: string;
  recipientName: string;
  recipientAddress: string;
  packageDetails?: object;
};

export type AssignOrderPayload = {
  triggeredBy: string;
  orderId: string;
  riderId: string;
};
