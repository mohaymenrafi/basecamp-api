import crypto from "crypto";

export function sha256(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
