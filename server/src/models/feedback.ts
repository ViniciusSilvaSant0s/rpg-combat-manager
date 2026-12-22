import type { Identity } from './profile.js';
export type FeedbackType = 'bug' | 'improvement';
export interface FeedbackInput {
  title: string;
  description: string;
  type: FeedbackType;
}
export interface FeedbackSummary { id: string; title: string; type: FeedbackType }
export interface FeedbackDetail extends FeedbackSummary {
  description: string;
  createdAt: Date;
  user: { id: string; nickname: string };
}
export interface FeedbackPage { items: FeedbackSummary[]; total: number; page: number; size: number }
export interface FeedbackRepository {
  isAdmin(identity: Identity): Promise<boolean>;
  create(identity: Identity, input: FeedbackInput): Promise<boolean>;
  list(page: number, size: number, type: FeedbackType | 'all'): Promise<FeedbackPage>;
  get(id: string): Promise<FeedbackDetail | null>;
}
