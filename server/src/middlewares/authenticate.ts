import type { RequestHandler } from 'express';
import type { Identity } from '../models/profile.js';
import { logRequestError } from './requestErrors.js';

type VerifyToken = (token: string, checkRevoked?: boolean) => Promise<Identity>;
const invalidSessions = new Set([
  'auth/id-token-revoked', 'auth/id-token-expired', 'auth/user-disabled', 'auth/user-not-found',
]);

export function authenticate(verify: VerifyToken, checkRevoked = false): RequestHandler {
  return async (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const match = /^Bearer (\S+)$/.exec(req.header('authorization') ?? '');
    if (!match) { res.status(401).json({ error: 'Não autenticado.' }); return; }
    try {
      const identity = await verify(match[1], checkRevoked);
      if (identity.firebase?.sign_in_provider === 'password' && !identity.email_verified) {
        res.status(403).json({ error: 'Confirme seu e-mail antes de continuar.' }); return;
      }
      res.locals.identity = identity;
      next();
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      if (checkRevoked && (typeof code !== 'string' || !invalidSessions.has(code))) {
        logRequestError(res, error, 503);
        res.status(503).json({ error: 'Não foi possível verificar a sessão.' });
        return;
      }
      res.status(401).json({ error: 'Sessão inválida ou expirada. Entre novamente.' });
    }
  };
}
