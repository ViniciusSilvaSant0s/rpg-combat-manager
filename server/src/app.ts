import { assignRequestId, handleRequestError } from './middlewares/requestErrors.js';
import { feedback as defaultFeedback } from './repositories/feedback.js';
import { pagination as defaultPagination } from './repositories/pagination.js';
import type { FeedbackRepository } from './models/feedback.js';
import type { Pagination } from './models/pagination.js';
import express from 'express';
import cors from 'cors';
import type { Identity, Profiles } from './models/profile.js';
import { profiles } from './repositories/profiles.js';
import { createRoutes } from './routes/index.js';
import { verifyFirebaseToken } from './services/firebase.js';
import { authenticate } from './middlewares/authenticate.js';
import { combatants as defaultCombatants } from './repositories/combatants.js';
import type { Combatants } from './models/combatant.js';
import { combats as defaultCombats } from './repositories/combats.js';
import type { Combats } from './models/combat.js';

export function createApp(deps: { verify: (token: string) => Promise<Identity>; profiles: Profiles; feedback?: FeedbackRepository; pagination?: Pagination; combatants?: Combatants; combats?: Combats; corsOrigin?: string }) {
  const app = express();
  app.use(assignRequestId);
  if (deps.corsOrigin) {
    app.use(cors({ origin: deps.corsOrigin, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'], exposedHeaders: ['X-Request-Id'] }));
  }
  app.use(express.json());
  app.get('/health', (_request, response) => { response.json({ status: 'ok' }); });
  app.use(createRoutes(authenticate(deps.verify), {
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
export const app = createApp({ verify: verifyFirebaseToken, profiles, corsOrigin: process.env.CORS_ORIGIN });
