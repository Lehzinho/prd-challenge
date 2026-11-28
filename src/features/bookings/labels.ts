// Display labels shared by client and photographer screens.
export const statusLabel = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
  COMPLETED: "Completed",
} as const;

export const depositLabel = { PAID: "paid", REFUNDED: "refunded", FORFEITED: "not refunded" } as const;
