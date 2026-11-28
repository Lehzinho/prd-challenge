// Statuses that hold a slot (BR1, BR2). Must equal the WHERE of the DB constraint "Booking_no_overlap";
// overlap.db-test.ts checks that they match.
export const HOLDING_STATUSES = ["PENDING", "CONFIRMED"] as const;
