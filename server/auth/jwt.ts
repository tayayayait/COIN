import jwt from 'jsonwebtoken';

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET ?? 'dev_access_secret';
const ACCESS_TOKEN_TTL_MS = Number(process.env.ACCESS_TOKEN_TTL_MS ?? 1000 * 60 * 15);
const ACCESS_TOKEN_TTL_SEC = Math.max(1, Math.floor(ACCESS_TOKEN_TTL_MS / 1000));

export interface AccessTokenPayload {
  sub: string;
  username: string;
  provider: string;
}

export const signAccessToken = (payload: AccessTokenPayload) =>
  jwt.sign(payload, ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_TTL_SEC });

export const verifyAccessToken = (token: string): AccessTokenPayload =>
  jwt.verify(token, ACCESS_TOKEN_SECRET) as AccessTokenPayload;

export { ACCESS_TOKEN_TTL_MS };
