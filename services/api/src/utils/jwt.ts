import jwt, { SignOptions, VerifyOptions } from "jsonwebtoken";
import { config } from "../config.js";
import { logger } from "../logger.js";

export type JWTPayload = {
  userId: string;
  email: string;
  role: string;
};

export function signAccessToken(payload: JWTPayload): string {
  return jwt.sign(payload, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiresIn,
    issuer: "saathi",
    audience: "saathi-patient-caregiver",
  } as SignOptions);
}

export function signRefreshToken(payload: JWTPayload): string {
  return jwt.sign(payload, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
    issuer: "saathi",
    audience: "saathi-patient-caregiver",
  } as SignOptions);
}

export function verifyToken(
  token: string,
  secret: string
): { payload: JWTPayload } | { error: Error } {
  try {
    const payload = jwt.verify(token, secret, {
      issuer: "saathi",
      audience: "saathi-patient-caregiver",
    } as VerifyOptions) as JWTPayload;
    return { payload };
  } catch (err) {
    logger.debug({ err }, "token verification failed");
    return { error: err as Error };
  }
}
