import type { Identity, ProfileInput, ProfilePatch, Profiles } from '../models/profile.js';

export function validProfile(input: unknown): input is ProfileInput {
  if (!input || typeof input !== 'object') return false;
  const { nickname, birthDate } = input as Record<string, unknown>;
  if (typeof nickname !== 'string' || !/^[A-Za-z0-9_]{3,20}$/.test(nickname)) return false;
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate.startsWith('0000')) return false;
  const date = new Date(`${birthDate}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === birthDate && birthDate <= new Date().toISOString().slice(0, 10);
}
function validPatch(input: unknown): input is ProfilePatch {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  const patch = input as Record<string, unknown>;
  const keys = Object.keys(patch);
  if (!keys.length || keys.some(key => key !== 'nickname' && key !== 'birthDate')) return false;
  return validProfile({ nickname: 'nickname' in patch ? patch.nickname : 'Valid_1', birthDate: 'birthDate' in patch ? patch.birthDate : '2000-01-01' });
}

export function findProfile(profiles: Profiles, identity: Identity) {
  return profiles.find(identity);
}

export async function createProfile(profiles: Profiles, identity: Identity, input: unknown) {
  if (!validProfile(input)) return 'invalid-input' as const;
  return profiles.create(identity, { nickname: input.nickname, birthDate: input.birthDate });
}

export async function updateProfile(profiles: Profiles, identity: Identity, input: unknown) {
  if (!validPatch(input)) return 'invalid-input' as const;
  return profiles.update(identity, input);
}
