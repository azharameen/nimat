import type { Express } from 'express';
import {
  invalidateServerConfigCache,
  verifyFirebaseIdToken,
} from '../entitlementGuard.ts';
import { adminApiRateLimiter } from '../middleware/security.ts';

export function registerHealthAndAdminRoutes(app: Express): void {
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'nimat' });
  });

  app.post('/api/admin/refresh-policy', adminApiRateLimiter, async (req, res) => {
    const verified = await verifyFirebaseIdToken(req.headers.authorization);
    if (!verified) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!verified.isSuperAdmin) {
      res.status(403).json({ error: 'Super Admin verification required.' });
      return;
    }
    invalidateServerConfigCache();
    res.json({ ok: true });
  });
}
