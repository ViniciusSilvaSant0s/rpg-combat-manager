import { Router, type RequestHandler } from 'express';
import { list, get, create, update, remove } from '../controllers/combats.js';
import type { Combats } from '../models/combat.js';

export function combatsRouter(authenticate: RequestHandler[], combats: Combats) {
  const router = Router();
  router.use(authenticate);
  router.get('/', (req, res) => list(combats, req, res));
  router.post('/', (req, res) => create(combats, req, res));
  router.get('/:id', (req, res) => get(combats, req, res));
  router.put('/:id', (req, res) => update(combats, req, res));
  router.delete('/:id', (req, res) => remove(combats, req, res));
  return router;
}
