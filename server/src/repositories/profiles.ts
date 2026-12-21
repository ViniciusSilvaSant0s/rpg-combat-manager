import { database, isDatabaseError } from '../database.js';
import type { AppUser } from '../generated/prisma/client.js';
import type { Identity, Profile, Profiles } from '../models/profile.js';

function profile(row: AppUser): Profile {
  const { id, email, displayName, nickname, birthDate } = row;
  return { id, email, displayName, nickname, birthDate: birthDate.toISOString().slice(0, 10) };
}

function claims(identity: Identity) {
  return { email: identity.email ?? null, displayName: identity.name ?? null };
}

function conflict(error: unknown): never {
  if (isDatabaseError(error, 'P2002')) {
    throw Object.assign(new Error('Profile conflict'), { code: 'PROFILE_CONFLICT' });
  }
  throw error;
}

export const profiles: Profiles = {
  async find(identity) {
    try {
      return profile(await database().appUser.update({ where: { id: identity.uid }, data: claims(identity) }));
    } catch (error) {
      if (isDatabaseError(error, 'P2025')) return null;
      throw error;
    }
  },
  async create(identity, input) {
    try {
      return profile(await database().appUser.create({
        data: { id: identity.uid, ...claims(identity), nickname: input.nickname, birthDate: new Date(input.birthDate) },
      }));
    } catch (error) {
      return conflict(error);
    }
  },
  async update(identity, input) {
    try {
      return profile(await database().appUser.update({
        where: { id: identity.uid },
        data: { nickname: input.nickname, birthDate: input.birthDate === undefined ? undefined : new Date(input.birthDate) },
      }));
    } catch (error) {
      if (isDatabaseError(error, 'P2025')) return null;
      return conflict(error);
    }
  },
};
