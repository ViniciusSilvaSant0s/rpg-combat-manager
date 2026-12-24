import { assignRequestId, handleRequestError } from './middlewares/requestErrors.js';
import { feedback as defaultFeedback } from './repositories/feedback.js';
import { pagination as defaultPagination } from './repositories/pagination.js';
import type { FeedbackRepository } from './models/feedback.js';
import type { Pagination } from './models/pagination.js';
import express from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import type { Identity, Profiles } from './models/profile.js';
import { profiles } from './repositories/profiles.js';
import { createRoutes } from './routes/index.js';
import { verifyFirebaseToken } from './services/firebase.js';
import { authenticate } from './middlewares/authenticate.js';
import { combatants as defaultCombatants } from './repositories/combatants.js';
import type { Combatants } from './models/combatant.js';
import { combats as defaultCombats } from './repositories/combats.js';
import type { Combats } from './models/combat.js';

export function createApp(deps: { verify: (token: string, checkRevoked?: boolean) => Promise<Identity>; profiles: Profiles; feedback?: FeedbackRepository; pagination?: Pagination; combatants?: Combatants; combats?: Combats; corsOrigin?: string; behindCaddy?: boolean }) {
  const app = express();
  if (deps.behindCaddy) app.set('trust proxy', 1);
  const rateLimitOptions = {
    windowMs: 60_000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Muitas requisições. Aguarde e tente novamente.' },
  } as const;
  const limitByIP = rateLimit({ ...rateLimitOptions, limit: 300, identifier: 'ip' });
  const limitWritesByAccount = rateLimit({
    ...rateLimitOptions,
    limit: 90,
    identifier: 'account-writes',
    skip: req => !['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method),
    keyGenerator: (_req, res) => (res.locals.identity as Identity).uid,
  });
  app.use(assignRequestId);
  if (deps.corsOrigin) {
    app.use(cors({ origin: deps.corsOrigin, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'], exposedHeaders: ['X-Request-Id', 'Retry-After'] }));
  }
  app.get('/health', (_request, response) => { response.json({ status: 'ok' }); });
  app.use(limitByIP);
  app.use(express.json());
  app.use(createRoutes([authenticate(deps.verify), limitWritesByAccount], authenticate(deps.verify, true), {
    profile: deps.profiles,
    feedback: deps.feedback ?? defaultFeedback,
    pagination: deps.pagination ?? defaultPagination,
    combatants: deps.combatants ?? defaultCombatants,
    combats: deps.combats ?? defaultCombats,
  }));
  app.use((_request, response) => { response.status(404).json({ error: 'Not found' }); });
  app.use(handleRequestError);
  return app;
}
export const app = createApp({
  verify: verifyFirebaseToken,
  profiles,
  corsOrigin: process.env.CORS_ORIGIN,
  behindCaddy: process.env.TRUST_CADDY_PROXY === 'true',
});
