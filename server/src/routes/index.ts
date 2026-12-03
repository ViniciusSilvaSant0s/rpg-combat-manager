import { Router, type RequestHandler } from 'express';
import type { Combatants } from '../models/combatant.js';
import type { Combats } from '../models/combat.js';
import type { Profiles } from '../models/profile.js';
import { combatantsRouter } from './combatants.js';
import { combatsRouter } from './combats.js';
import { profileRouter } from './profile.js';

export function createRoutes(authenticate: RequestHandler, repositories: {
  profile: Profiles;
  combatants: Combatants;
  combats: Combats;
}) {
  const router = Router();
  router.use('/profile', profileRouter(authenticate, repositories.profile));
  router.use('/combatants', combatantsRouter(authenticate, repositories.combatants));
  router.use('/combats', combatsRouter(authenticate, repositories.combats));
  return router;
}
