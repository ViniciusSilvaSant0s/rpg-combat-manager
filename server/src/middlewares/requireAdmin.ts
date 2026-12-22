import type { RequestHandler } from 'express';
import type { FeedbackRepository } from '../models/feedback.js';
export function requireAdmin(repository: FeedbackRepository): RequestHandler {
  return async (_req, res, next) => {
    try {
      if (!(await repository.isAdmin(res.locals.identity))) {
        res.sendStatus(403);
        return;
      }
      next();
    } catch {
      res.sendStatus(500);
    }
  };
}
