import { logRequestError } from '../middlewares/requestErrors.js';
import { Router } from 'express';
import type { RequestHandler } from 'express';
import { countCombats, list, requireProfile, create, update, remove } from '../controllers/combatants.js';
import type { Combatants } from '../models/combatant.js';
import { parseUuid } from '../models/uuid.js';

export function combatantsRouter(authenticate: RequestHandler[], combatants: Combatants) {
  const router = Router();
  router.use(authenticate);
  router.get('/', (req, res) => list(combatants, req, res));
  router.use((req, res, next) => requireProfile(combatants, req, res, next));
  router.post('/:id/share', async (req, res) => {
    const id = parseUuid(req.params.id);
    if (!id) { res.sendStatus(404); return; }
    try { const code = await combatants.share!(res.locals.identity, id); if (!code) { res.sendStatus(404); return; } res.json({ code }); }
    catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível compartilhar.' }); }
  });
  router.delete('/:id/share', async (req, res) => {
    const id = parseUuid(req.params.id);
    if (!id) { res.sendStatus(404); return; }
    try { if (!await combatants.unshare!(res.locals.identity, id)) { res.sendStatus(404); return; } res.sendStatus(204); }
    catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível desativar.' }); }
  });
  router.post('/shared/preview', async (req, res) => {
    const code = parseUuid(req.body?.code);
    if (!code) { res.sendStatus(404); return; }
    try { const item = await combatants.preview!(code); if (!item) { res.sendStatus(404); return; } res.json(item); }
    catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível consultar.' }); }
  });
  router.post('/shared/import', async (req, res) => {
    const code = parseUuid(req.body?.code);
    if (!code) { res.sendStatus(404); return; }
    try { const item = await combatants.importShared!(res.locals.identity, code); if (!item) { res.sendStatus(404); return; } res.status(201).json(item); }
    catch (error) { logRequestError(res, error, 500); res.status(500).json({ error: 'Não foi possível importar.' }); }
  });
  router.get('/:id/combats/count', (req, res) => countCombats(combatants, req, res));
  router.post('/', (req, res) => create(combatants, req, res));
  router.put('/:id', (req, res) => update(combatants, req, res));
  router.delete('/:id', (req, res) => remove(combatants, req, res));
  return router;
}
