// C5 / TRD §7: payment is simulated. No card data is stored or logged.
// A real gateway would replace FakePaymentGateway behind the same interface.
import { randomBytes } from "node:crypto";

export type ChargeResult = { ok: true; chargeId: string } | { ok: false; reason: "declined" };

export interface PaymentGateway {
  charge(input: { amountCents: number; cardNumber: string }): Promise<ChargeResult>;
}

export const DECLINED_TEST_CARD = "4000000000000002"; // A20
export const SUCCESS_TEST_CARD = "4242424242424242";

export const fakePaymentGateway: PaymentGateway = {
  async charge({ cardNumber }) {
    if (cardNumber === DECLINED_TEST_CARD) return { ok: false, reason: "declined" };
    return { ok: true, chargeId: `fake_ch_${randomBytes(8).toString("hex")}` };
  },
};
