import { Router, type RequestHandler } from 'express';
import type { FeedbackRepository } from '../models/feedback.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import * as controller from '../controllers/feedback.js';
export function feedbackRouter(authenticate: RequestHandler[], authenticateAdminSession: RequestHandler, repository: FeedbackRepository) {
  const router = Router();
  router.use(authenticate);
  router.post('/', (req, res) => controller.create(repository, req, res));
  router.use(requireAdmin(repository));
  router.use(authenticateAdminSession);
  router.get('/', (req, res) => controller.list(repository, req, res));
  router.get('/:id', (req, res) => controller.get(repository, req, res));
  return router;
}
