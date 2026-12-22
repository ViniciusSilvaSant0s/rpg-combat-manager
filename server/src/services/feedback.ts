import { parseUuid } from '../models/uuid.js';
import type { Identity } from '../models/profile.js';
import type { FeedbackRepository, FeedbackType } from '../models/feedback.js';
export function create(repo: FeedbackRepository, identity: Identity, body: unknown) {
  if (!body || typeof body !== 'object') return null;
  const { title, description, type } = body as Record<string, unknown>;
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.trim().length > 255 ||
    typeof description !== 'string' ||
    !description.trim() ||
    description.length > 10000 ||
    (type !== 'bug' && type !== 'improvement')
  )
    return null;
  return repo.create(identity, { title: title.trim(), description: description.trim(), type });
}
export function list(repo: FeedbackRepository, query: Record<string, unknown>) {
  const page = Number(query.page ?? 1),
    size = Number(query.size ?? 30),
    type = query.type ?? 'all';
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 100000 ||
    ![10, 20, 30, 50, 100].includes(size) ||
    !['all', 'bug', 'improvement'].includes(String(type))
  )
    return null;
  return repo.list(page, size, type as FeedbackType | 'all');
}
export function get(repo: FeedbackRepository, raw: unknown) {
  const id = parseUuid(raw);
  return id ? repo.get(id) : null;
}
