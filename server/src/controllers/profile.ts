import { logRequestError } from '../middlewares/requestErrors.js';
import type { Request, Response } from 'express';
import type { Profiles } from '../models/profile.js';
import { findProfile, createProfile, updateProfile } from '../services/profile.js';

function isConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'PROFILE_CONFLICT';
}

export async function find(profiles: Profiles, _req: Request, res: Response) {
  try {
    const profile = await findProfile(profiles, res.locals.identity);
    if (!profile) { res.status(404).json({ error: 'Perfil incompleto.' }); return; }
    res.json(profile);
  } catch (error) { logRequestError(res, error, 503); res.status(503).json({ error: 'Não foi possível acessar o perfil.' }); }
}

export async function create(profiles: Profiles, req: Request, res: Response) {
  try {
    const profile = await createProfile(profiles, res.locals.identity, req.body);
    if (profile === 'invalid-input') {
      res.status(400).json({ error: 'Nickname ou data de nascimento inválidos.' });
      return;
    }
    res.status(201).json(profile);
  } catch (error) {
    if (isConflict(error)) { res.status(409).json({ error: 'Nickname indisponível ou perfil já cadastrado.' }); return; }
    logRequestError(res, error, 503);
    res.status(503).json({ error: 'Não foi possível salvar o perfil.' });
  }
}

export async function update(profiles: Profiles, req: Request, res: Response) {
  try {
    const profile = await updateProfile(profiles, res.locals.identity, req.body);
    if (profile === 'invalid-input') {
      res.status(400).json({ error: 'Nickname ou data de nascimento inválidos.' });
      return;
    }
    if (!profile) { res.status(404).json({ error: 'Perfil incompleto.' }); return; }
    res.json(profile);
  } catch (error) {
    if (isConflict(error)) { res.status(409).json({ error: 'Nickname indisponível.' }); return; }
    logRequestError(res, error, 503);
    res.status(503).json({ error: 'Não foi possível salvar o perfil.' });
  }
}
