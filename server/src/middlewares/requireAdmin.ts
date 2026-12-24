import { logRequestError } from './requestErrors.js';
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
    } catch (error) {
      logRequestError(res, error, 500);
      res.sendStatus(500);
    }
  };
}
