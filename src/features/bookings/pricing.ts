// BR5: price of a session and its 30% deposit. Pure, integer cents (P5, P6).

export const DEPOSIT_PERCENT = 30;

export function sessionTotalCents(hourlyRateCents: number, lengthMinutes: number): number {
  // Lengths are whole hours (60/120/180/240), so this stays an integer.
  return Math.round((hourlyRateCents * lengthMinutes) / 60);
}

/** 30% of the total, rounded half up to the cent, in integer arithmetic (no float drift). */
export function depositCents(totalCents: number): number {
  return Math.floor((totalCents * DEPOSIT_PERCENT + 50) / 100);
}

export function priceFor(hourlyRateCents: number, lengthMinutes: number) {
  const totalCents = sessionTotalCents(hourlyRateCents, lengthMinutes);
  return { hourlyRateCents, totalCents, depositCents: depositCents(totalCents) };
}
