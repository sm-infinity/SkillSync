import { clerkClient, getAuth } from '@clerk/express';
import type { Request, RequestHandler } from 'express';
import { HttpError } from '../../lib/http.js';
import { provisionUser } from '../../modules/profiles/service.js';

const emailCache = new Map<string, { email: string; fullName: string | null; expiresAt: number }>();

export function forgetAuthenticatedUser(clerkUserId: string): void {
  emailCache.delete(clerkUserId);
}

export const requireUser: RequestHandler = (req, res, next) => {
  const auth = getAuth(req);
  if (!auth.isAuthenticated || !auth.userId) {
    res.status(401).json({ success: false, error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue' } });
    return;
  }
  next();
};

export async function syncAuthenticatedUser(req: Request) {
  const auth = getAuth(req);
  if (!auth.isAuthenticated || !auth.userId) throw new HttpError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  const cached = emailCache.get(auth.userId);
  if (cached && cached.expiresAt > Date.now()) return provisionUser(auth.userId, cached.email, cached.fullName);
  let clerkUser;
  try {
    clerkUser = await clerkClient.users.getUser(auth.userId);
  } catch {
    throw new HttpError(502, 'IDENTITY_PROVIDER_UNAVAILABLE', 'Could not retrieve the signed-in account profile');
  }
  const email = clerkUser.primaryEmailAddress?.emailAddress;
  if (!email) throw new HttpError(422, 'EMAIL_REQUIRED', 'Add a primary email address to your account before continuing');
  const normalized = email.toLowerCase();
  const fullName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') || null;
  emailCache.set(auth.userId, { email: normalized, fullName, expiresAt: Date.now() + 5 * 60_000 });
  if (emailCache.size > 10_000) {
    for (const [userId, entry] of emailCache) if (entry.expiresAt <= Date.now()) emailCache.delete(userId);
  }
  return provisionUser(clerkUser.id, normalized, fullName);
}
