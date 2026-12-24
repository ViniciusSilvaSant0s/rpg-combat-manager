import { logRequestError } from '../middlewares/requestErrors.js';
import type { Request, Response } from 'express';
import type { Pagination } from '../models/pagination.js';
import * as service from '../services/pagination.js';
export async function sources(repository: Pagination, req: Request, res: Response) {
  try {
    const result = await service.sources(repository, res.locals.identity, req.params.id);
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
export async function page(repository: Pagination, req: Request, res: Response) {
  try {
    const result = await service.page(repository, res.locals.identity, req.params.kind, req.query);
    if (!result) {
      res.sendStatus(400);
      return;
    }
    res.json(result);
  } catch (error) {
    logRequestError(res, error, 500);
    res.status(500).json({ error: 'Não foi possível carregar a página.' });
  }
}
