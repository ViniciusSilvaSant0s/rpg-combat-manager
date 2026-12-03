import { Router } from 'express';
import type { RequestHandler } from 'express';
import { countCombats, list, requireProfile, create, update, remove } from '../controllers/combatants.js';
import type { Combatants } from '../models/combatant.js';

export function combatantsRouter(authenticate: RequestHandler, combatants: Combatants) {
  const router = Router();
  router.use(authenticate);
  router.get('/', (req, res) => list(combatants, req, res));
  router.use((req, res, next) => requireProfile(combatants, req, res, next));
  router.get('/:id/combats/count', (req, res) => countCombats(combatants, req, res));
  router.post('/', (req, res) => create(combatants, req, res));
  router.put('/:id', (req, res) => update(combatants, req, res));
  router.delete('/:id', (req, res) => remove(combatants, req, res));
  return router;
}
