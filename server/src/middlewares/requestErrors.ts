import { randomUUID } from 'node:crypto';
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { errorDetails, logger } from '../logger.js';

export const assignRequestId: RequestHandler = (_req, res, next) => {
  const requestId = randomUUID();
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};

export function logRequestError(res: Response, error: unknown, status: number) {
  const req = res.req;
  const routePath = req.route?.path;
  const route = typeof routePath === 'string' ? req.baseUrl + routePath : undefined;

  logger.error('Falha na API', {
    requestId: res.locals.requestId,
    method: req.method,
    route,
    status,
    error: errorDetails(error),
  });
}

export const handleRequestError: ErrorRequestHandler = (error, _req, res, next) => {
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599
    ? error.status : 500;
  if (status >= 500) logRequestError(res, error, status);
  if (res.headersSent) {
    next(error);
    return;
  }
  res.status(status).json({ error: status >= 500 ? 'Erro interno do servidor.' : 'Requisição inválida.' });
};
