import { logRequestError } from '../middlewares/requestErrors.js';
import type { NextFunction, Request, Response } from 'express';
import type { Combatants } from '../models/combatant.js';
import { countCombatantCombats, listCombatants, hasProfile, createCombatant, updateCombatant, removeCombatant } from '../services/combatants.js';

export async function countCombats(combatants: Combatants, req: Request, res: Response) {
  try { const count = await countCombatantCombats(combatants, res.locals.identity, req.params.id); if (count === null) { res.sendStatus(404); return; } res.json({ count }); }
  catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível consultar combates.' }); }
}

export async function list(combatants: Combatants, _req: Request, res: Response) {
  try {
    const items = await listCombatants(combatants, res.locals.identity);
    if (items === null) { res.status(404).json({ error: 'Perfil não encontrado.' }); return; }
    res.json(items);
  } catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível carregar combatentes.' }); }
}

export async function requireProfile(combatants: Combatants, _req: Request, res: Response, next: NextFunction) {
  try {
    if (!await hasProfile(combatants, res.locals.identity)) { res.status(404).json({ error: 'Perfil não encontrado.' }); return; }
    next();
  } catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível carregar o perfil.' }); }
}

export async function create(combatants: Combatants, req: Request, res: Response) {
  try {
    const item = await createCombatant(combatants, res.locals.identity, req.body);
    if (item === 'invalid-input') { res.status(400).json({ error: 'Dados inválidos.' }); return; }
    res.status(201).json(item);
  } catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível salvar.' }); }
}

export async function update(combatants: Combatants, req: Request, res: Response) {
  try {
    const item = await updateCombatant(combatants, res.locals.identity, req.params.id, req.body);
    if (item === 'invalid-input') { res.status(400).json({ error: 'Dados inválidos.' }); return; }
    if (!item) { res.sendStatus(404); return; }
    res.json(item);
  } catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível salvar.' }); }
}

export async function remove(combatants: Combatants, req: Request, res: Response) {
  try {
    if (!await removeCombatant(combatants, res.locals.identity, req.params.id)) { res.sendStatus(404); return; }
    res.sendStatus(204);
  } catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível excluir.' }); }
}
