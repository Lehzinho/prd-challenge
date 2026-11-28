import { z } from "zod";

// Share tokens are 24 random bytes in base64url = 32 chars (spec 03, TRD §8). Anything else is rejected
// before touching the DB.
export const shareTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{32}$/);
