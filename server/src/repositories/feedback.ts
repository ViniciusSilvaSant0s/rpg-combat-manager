import { database } from '../database.js';
import type { FeedbackRepository } from '../models/feedback.js';
export const feedback: FeedbackRepository = {
  async isAdmin(identity) {
    return Boolean(
      (
        await database().appUser.findUnique({
          where: { id: identity.uid },
          select: { admin: true },
        })
      )?.admin,
    );
  },
  async create(identity, input) {
    if (
      !(await database().appUser.findUnique({ where: { id: identity.uid }, select: { id: true } }))
    )
      return false;
    await database().feedback.create({ data: { ...input, userId: identity.uid } });
    return true;
  },
  async list(page, size, type) {
    const where = type === 'all' ? {} : { type };
    const [total, items] = await database().$transaction([
      database().feedback.count({ where }),
      database().feedback.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * size,
        take: size,
        select: { id: true, title: true, type: true },
      }),
    ]);
    return {
      items: items.map(({ id, title, type }) => {
        if (type !== 'bug' && type !== 'improvement') throw new Error('Invalid stored feedback type');
        return { id, title, type };
      }),
      total,
      page,
      size,
    };
  },
  async get(id) {
    const feedback = await database().feedback.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        description: true,
        type: true,
        createdAt: true,
        user: { select: { id: true, nickname: true } },
      },
    });
    if (!feedback) return null;
    const { type } = feedback;
    if (type !== 'bug' && type !== 'improvement') throw new Error('Invalid stored feedback type');
    return { ...feedback, type };
  },
};
