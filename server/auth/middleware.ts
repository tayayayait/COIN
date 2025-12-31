import { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from './jwt';

export interface AuthUser {
  userId: string;
  username: string;
  provider: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
  const token = auth.slice(7);
  try {
    const payload = verifyAccessToken(token);
    req.user = { userId: payload.sub, username: payload.username, provider: payload.provider };
    return next();
  } catch {
    return res.status(401).json({ error: 'INVALID_TOKEN' });
  }
};
