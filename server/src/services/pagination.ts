import { parseUuid } from '../models/uuid.js';
import type { Identity } from '../models/profile.js';
import type { Pagination } from '../models/pagination.js';
export function sources(repository: Pagination, identity: Identity, rawId: unknown) {
  const id = parseUuid(rawId);
  return id ? repository.sources(identity, id) : null;
}
export function page(
  repository: Pagination,
  identity: Identity,
  kind: unknown,
  query: Record<string, unknown>,
) {
  const page = Number(query.page ?? 1),
    type = query.type ?? 'all';
  if (
    (kind !== 'combatants' && kind !== 'combats') ||
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !['all', 'player', 'npc'].includes(String(type))
  )
    return null;
  const search =
    typeof query.search === 'string'
      ? query.search
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .trim()
          .slice(0, 255)
      : '';
  return repository.page(identity, kind, page, search, String(type));
}
