import { logRequestError } from '../middlewares/requestErrors.js';
import type { Request, Response } from 'express';
import type { FeedbackRepository } from '../models/feedback.js';
import * as service from '../services/feedback.js';
export async function create(repo: FeedbackRepository, req: Request, res: Response) {
  try {
    const operation = service.create(repo, res.locals.identity, req.body);
    if (!operation) {
      res.status(400).json({ error: 'Dados inválidos.' });
      return;
    }
    if (!(await operation)) {
      res.sendStatus(404);
      return;
    }
    res.sendStatus(201);
  } catch (error) {
    logRequestError(res, error, 500);
    res.status(500).json({ error: 'Não foi possível enviar o feedback.' });
  }
}
export async function list(repo: FeedbackRepository, req: Request, res: Response) {
  try {
    const operation = service.list(repo, req.query);
    if (!operation) {
      res.sendStatus(400);
      return;
    }
    res.json(await operation);
  } catch (error) {
    logRequestError(res, error, 500);
    res.status(500).json({ error: 'Não foi possível carregar feedbacks.' });
  }
}
export async function get(repo: FeedbackRepository, req: Request, res: Response) {
  try {
    const result = await service.get(repo, req.params.id);
    if (!result) {
      res.sendStatus(404);
      return;
    }
    res.json(result);
  } catch (error) {
    logRequestError(res, error, 500);
    res.sendStatus(500);
  }
}
