import { logRequestError } from '../middlewares/requestErrors.js';
import type { Request, Response } from 'express';
import type { Combats } from '../models/combat.js';
import { listCombats, getCombat, createCombat, updateCombat, removeCombat } from '../services/combats.js';

export async function list(combats: Combats, _req: Request, res: Response) {
  try {
    res.json(await listCombats(combats, res.locals.identity));
  } catch (error) {
    logRequestError(res, error, 500);
    res.status(500).json({ error: 'Não foi possível carregar combates.' });
  }
}

export async function get(combats: Combats, req: Request, res: Response) {
  try {
    const item = await getCombat(combats, res.locals.identity, req.params.id);
    if (!item) { res.sendStatus(404); return; }
    res.json(item);
  } catch (error) {
    logRequestError(res, error, 500);
    res.sendStatus(500);
  }
}

export async function create(combats: Combats, req: Request, res: Response) {
  try {
    const item = await createCombat(combats, res.locals.identity, req.body);
    if (item === 'invalid-input') { res.status(400).json({ error: 'Dados inválidos.' }); return; }
    res.status(201).json(item);
  } catch (error) {
    logRequestError(res, error, 500);
    res.status(500).json({ error: 'Não foi possível criar combate.' });
  }
}

export async function update(combats: Combats, req: Request, res: Response) {
  try {
    const result = await updateCombat(combats, res.locals.identity, req.params.id, req.body);
    if (result === 'invalid-input') { res.status(400).json({ error: 'Dados inválidos.' }); return; }
    if (result === 'not-found') { res.sendStatus(404); return; }
    if (result === 'conflict') { res.status(409).json({ error: 'Combate alterado em outra sessão.' }); return; }
    if (result === 'invalid-participant') { res.status(400).json({ error: 'Combatente inválido.' }); return; }
    res.json(result);
  } catch (error) {
    logRequestError(res, error, 500);
    res.status(500).json({ error: 'Não foi possível salvar combate.' });
  }
}

export async function remove(combats: Combats, req: Request, res: Response) {
  try {
    if (!await removeCombat(combats, res.locals.identity, req.params.id)) { res.sendStatus(404); return; }
    res.sendStatus(204);
  } catch (error) {
    logRequestError(res, error, 500);
    res.sendStatus(500);
  }
}
