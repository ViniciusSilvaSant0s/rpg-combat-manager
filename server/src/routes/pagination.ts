import { Router, type RequestHandler } from 'express';
import type { Pagination } from '../models/pagination.js';
import * as controller from '../controllers/pagination.js';
export function paginationRouter(authenticate: RequestHandler[], repository: Pagination) {
  const router = Router();
  router.use(authenticate);
  router.get('/combat/:id/sources', (req, res) => controller.sources(repository, req, res));
  router.get('/:kind', (req, res) => controller.page(repository, req, res));
  return router;
}
