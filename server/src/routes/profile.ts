import { Router } from 'express';
import type { RequestHandler } from 'express';
import { find, create, update } from '../controllers/profile.js';
import type { Profiles } from '../models/profile.js';

export function profileRouter(authenticate: RequestHandler[], profile: Profiles) {
  const router = Router();
  router.use(authenticate);
  router.get('/', (req, res) => find(profile, req, res));
  router.post('/', (req, res) => create(profile, req, res));
  router.patch('/', (req, res) => update(profile, req, res));
  return router;
}
