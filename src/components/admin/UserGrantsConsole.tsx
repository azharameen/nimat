import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowClockwise,
  Check,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  Users,
  Warning,
  X,
} from '@phosphor-icons/react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  deleteUserEntitlement,
  getUtcDateKey,
  listUserEntitlementsPage,
  revokeUserEntitlement,
  upsertUserEntitlement,
} from '../../services/entitlementService';
import { DEFAULT_SUBSCRIPTION_ADDONS } from '../../services/subscriptionCatalogService';
import type {
  AddonId,
  EntitlementBillingCycle,
  UserAddonGrant,
  UserEntitlementRecord,
} from '../../types/app';
import { AlertBanner, Button, Input, SegmentedTabs, Select, SurfaceCard } from '../ui';

type ExpiryPreset = 'never' | '30d' | '90d' | '365d' | 'custom';
type FilterMode = 'all' | 'active_plus' | 'expired' | 'revoked';

function formatExpiryDate(expiresAt?: number): string {
  if (!expiresAt || expiresAt <= 0) return 'No expiry';
  try {
    return new Date(expiresAt).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Invalid date';
  }
}

function getActiveAddons(rec: UserEntitlementRecord, nowMs = Date.now()): UserAddonGrant[] {
  if (!Array.isArray(rec.addons)) return [];
  return rec.addons.filter(
    (g) => g.status === 'active' && (!g.expiresAt || g.expiresAt <= 0 || g.expiresAt > nowMs),
  );
}

function isRecordActivePlus(rec: UserEntitlementRecord, nowMs = Date.now()): boolean {
  const hasPlus =
    rec.tier === 'plus' &&
    rec.status === 'active' &&
    (!rec.expiresAt || rec.expiresAt <= 0 || rec.expiresAt > nowMs);
  return hasPlus || getActiveAddons(rec, nowMs).length > 0;
}

function isRecordExpired(rec: UserEntitlementRecord, nowMs = Date.now()): boolean {
  return (
    rec.status === 'expired' ||
    (rec.status === 'active' && Boolean(rec.expiresAt && rec.expiresAt > 0 && rec.expiresAt <= nowMs))
  );
}

export const UserGrantsConsole: React.FC = () => {
  const [records, setRecords] = useState<UserEntitlementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  // Grant / Edit Form State
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [tier, setTier] = useState<'plus' | 'free'>('plus');
  const [status, setStatus] = useState<'active' | 'revoked' | 'expired'>('active');
  const [billingCycle, setBillingCycle] = useState<EntitlementBillingCycle>('comped');
  const [expiryPreset, setExpiryPreset] = useState<ExpiryPreset>('never');
  const [customDateStr, setCustomDateStr] = useState('');
  const [addons, setAddons] = useState<UserAddonGrant[]>([]);
  const [note, setNote] = useState('');
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await listUserEntitlementsPage({ pageSize: 25 });
      setRecords(page.items);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscriber grants.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMoreRecords = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await listUserEntitlementsPage({ pageSize: 25, cursor: nextCursor });
      setRecords((prev) => {
        const map = new Map(prev.map((r) => [r.uid, r]));
        for (const item of page.items) {
          map.set(item.uid, item);
        }
        return Array.from(map.values());
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load additional grants.');
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, nextCursor]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const resetForm = () => {
    setUid('');
    setEmail('');
    setDisplayName('');
    setTier('plus');
    setStatus('active');
    setBillingCycle('comped');
    setExpiryPreset('never');
    setCustomDateStr('');
    setAddons([]);
    setNote('');
    setEditingUid(null);
  };

  const computeExpiresAt = (): number | undefined => {
    const now = Date.now();
    if (expiryPreset === 'never') return undefined;
    if (expiryPreset === '30d') return now + 30 * 24 * 60 * 60 * 1000;
    if (expiryPreset === '90d') return now + 90 * 24 * 60 * 60 * 1000;
    if (expiryPreset === '365d') return now + 365 * 24 * 60 * 60 * 1000;
    if (expiryPreset === 'custom' && customDateStr) {
      const parsed = Date.parse(`${customDateStr}T23:59:59Z`);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    }
    return undefined;
  };

  const toggleAddon = (addonId: AddonId) => {
    setAddons((prev) => {
      const exists = prev.some((g) => g.addonId === addonId && g.status === 'active');
      if (exists) {
        return prev.filter((g) => g.addonId !== addonId);
      }
      const nextGrant: UserAddonGrant = {
        addonId,
        status: 'active',
        billingCycle,
        expiresAt: 0,
      };
      return [...prev.filter((g) => g.addonId !== addonId), nextGrant];
    });
  };

  const updateAddonCycle = (addonId: AddonId, cycle: EntitlementBillingCycle) => {
    setAddons((prev) =>
      prev.map((g) => (g.addonId === addonId ? { ...g, billingCycle: cycle } : g)),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = uid.trim();
    if (!cleanUid) {
      setError('Firebase User UID is required. Users can copy their Account ID from Account & Settings or the Plans sheet.');
      return;
    }

    const resolvedExpiresAt = computeExpiresAt();
    const normalizedAddons: UserAddonGrant[] = addons.map((g) => ({
      ...g,
      expiresAt: resolvedExpiresAt ?? g.expiresAt ?? 0,
    }));

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await upsertUserEntitlement({
        uid: cleanUid,
        email: email.trim() || undefined,
        displayName: displayName.trim() || undefined,
        tier,
        status,
        billingCycle,
        expiresAt: resolvedExpiresAt,
        addons: normalizedAddons,
        note: note.trim() || undefined,
        knownExists: Boolean(editingUid) || records.some((r) => r.uid === cleanUid),
      });
      setNotice(
        editingUid
          ? `Updated membership & add-on grant for ${cleanUid} (${getUtcDateKey()}).`
          : `Activated ${tier === 'plus' ? 'Plus Core' : 'Free'}${normalizedAddons.length > 0 ? ` + ${normalizedAddons.length} Add-On(s)` : ''} for ${cleanUid}.`,
      );
      resetForm();
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save user entitlement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (rec: UserEntitlementRecord) => {
    setEditingUid(rec.uid);
    setUid(rec.uid);
    setEmail(rec.email || '');
    setDisplayName(rec.displayName || '');
    setTier(rec.tier);
    setStatus(rec.status);
    setBillingCycle(rec.billingCycle);
    setAddons(rec.addons ?? []);
    setNote(rec.note || '');
    if (rec.expiresAt && rec.expiresAt > 0) {
      setExpiryPreset('custom');
      const d = new Date(rec.expiresAt);
      setCustomDateStr(d.toISOString().slice(0, 10));
    } else {
      setExpiryPreset('never');
      setCustomDateStr('');
    }
    setError(null);
    setNotice(null);
  };

  const handleRevoke = async (targetUid: string) => {
    setBusyUid(targetUid);
    setError(null);
    setNotice(null);
    try {
      await revokeUserEntitlement(targetUid);
      setNotice(`Revoked Plus access for ${targetUid}.`);
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke entitlement.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRestorePlus = async (rec: UserEntitlementRecord) => {
    setBusyUid(rec.uid);
    setError(null);
    setNotice(null);
    try {
      await upsertUserEntitlement({
        uid: rec.uid,
        email: rec.email,
        displayName: rec.displayName,
        tier: 'plus',
        status: 'active',
        billingCycle: rec.billingCycle,
        expiresAt: rec.expiresAt && rec.expiresAt > Date.now() ? rec.expiresAt : undefined,
        addons: rec.addons ?? [],
        note: rec.note,
        knownExists: true,
      });
      setNotice(`Restored active Plus grant for ${rec.uid}.`);
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore entitlement.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDelete = async (targetUid: string) => {
    setBusyUid(targetUid);
    setError(null);
    setNotice(null);
    try {
      await deleteUserEntitlement(targetUid);
      setNotice(`Deleted entitlement record for ${targetUid}.`);
      if (editingUid === targetUid) resetForm();
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete entitlement.');
    } finally {
      setBusyUid(null);
    }
  };

  const stats = useMemo(() => {
    const now = Date.now();
    let activePlus = 0;
    let expired = 0;
    let revoked = 0;
    for (const rec of records) {
      if (isRecordActivePlus(rec, now)) activePlus++;
      else if (isRecordExpired(rec, now)) expired++;
      else if (rec.status === 'revoked') revoked++;
    }
    return { total: records.length, activePlus, expired, revoked };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (filterMode === 'active_plus' && !isRecordActivePlus(rec, now)) return false;
      if (filterMode === 'expired' && !isRecordExpired(rec, now)) return false;
      if (filterMode === 'revoked' && rec.status !== 'revoked') return false;
      if (!q) return true;
      return (
        rec.uid.toLowerCase().includes(q) ||
        (rec.email || '').toLowerCase().includes(q) ||
        (rec.displayName || '').toLowerCase().includes(q) ||
        (rec.note || '').toLowerCase().includes(q)
      );
    });
  }, [records, filterMode, searchQuery]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Records', value: stats.total, accent: false },
          { label: 'Active Plus / Add-On', value: stats.activePlus, accent: true },
          { label: 'Expired', value: stats.expired, accent: false },
          { label: 'Revoked', value: stats.revoked, accent: false },
        ].map((kpi) => (
          <SurfaceCard key={kpi.label} className="p-4">
            <p className="text-xs font-medium text-ink-muted">
              {kpi.label}
            </p>
            <p
              className={`mt-1 font-display text-2xl font-semibold tabular-nums ${
                kpi.accent ? 'text-accent' : 'text-ink'
              }`}
            >
              {kpi.value}
            </p>
          </SurfaceCard>
        ))}
      </div>

      {error && (
        <AlertBanner tone="danger" className="rounded-[var(--ds-radius-card)] p-4 flex items-start gap-2.5">
          <Warning className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </AlertBanner>
      )}

      {notice && (
        <AlertBanner tone="success" className="rounded-[var(--ds-radius-card)] p-3.5 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" weight="bold" />
          <span>{notice}</span>
        </AlertBanner>
      )}

      {/* Grant / Edit Entitlement Form */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-accent" />
            <div>
              <h2 className="text-sm font-semibold text-ink">
                {editingUid ? `Edit Entitlement · ${editingUid}` : 'Grant or Update Plus Membership'}
              </h2>
              <p className="text-xs text-ink-muted">
                Writes directly to <code className="font-mono">/user_entitlements/&#123;uid&#125;</code> and takes effect immediately on both client UI and Express API endpoints
              </p>
            </div>
          </div>
          {editingUid && (
            <Button variant="ghost" size="sm" onClick={resetForm}>
              <X className="w-3.5 h-3.5" />
              <span>Cancel Edit</span>
            </Button>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="pt-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="grant-uid" className="block text-[11px] font-medium text-ink-muted mb-1">
                Firebase User UID *
              </label>
              <Input
                id="grant-uid"
                type="text"
                required
                disabled={Boolean(editingUid)}
                placeholder="Paste user's Account ID"
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                className="font-mono"
              />
            </div>

            <div>
              <label htmlFor="grant-email" className="block text-[11px] font-medium text-ink-muted mb-1">
                User Email (label, optional)
              </label>
              <Input
                id="grant-email"
                type="email"
                placeholder="member@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="grant-name" className="block text-[11px] font-medium text-ink-muted mb-1">
                Display Name (optional)
              </label>
              <Input
                id="grant-name"
                type="text"
                placeholder="Member Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label htmlFor="grant-tier" className="block text-[11px] font-medium text-ink-muted mb-1">
                Base Tier
              </label>
              <Select
                id="grant-tier"
                value={tier}
                onChange={(e) => setTier(e.target.value as 'plus' | 'free')}
              >
                <option value="plus">Plus Core</option>
                <option value="free">Free Forever (Add-Ons Only)</option>
              </Select>
            </div>

            <div>
              <label htmlFor="grant-status" className="block text-[11px] font-medium text-ink-muted mb-1">
                Status
              </label>
              <Select
                id="grant-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'revoked' | 'expired')}
              >
                <option value="active">Active</option>
                <option value="revoked">Revoked</option>
                <option value="expired">Expired</option>
              </Select>
            </div>

            <div>
              <label htmlFor="grant-cycle" className="block text-[11px] font-medium text-ink-muted mb-1">
                Billing Cycle / Source
              </label>
              <Select
                id="grant-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as EntitlementBillingCycle)}
              >
                <option value="comped">Comped / Admin Grant</option>
                <option value="monthly">Monthly Checkout</option>
                <option value="annual">Annual Checkout</option>
              </Select>
            </div>

            <div>
              <label htmlFor="grant-expiry" className="block text-[11px] font-medium text-ink-muted mb-1">
                Expiration
              </label>
              <Select
                id="grant-expiry"
                value={expiryPreset}
                onChange={(e) => setExpiryPreset(e.target.value as ExpiryPreset)}
              >
                <option value="never">No Expiry</option>
                <option value="30d">30 Days</option>
                <option value="90d">90 Days</option>
                <option value="365d">1 Year</option>
                <option value="custom">Custom Date</option>
              </Select>
            </div>
          </div>

          <div className="p-3.5 rounded-[var(--ds-radius-control)] border border-hairline bg-subtle/20 space-y-2.5">
            <p className="text-xs font-semibold text-ink-muted">
              Modular Add-On Packs (Stack onto Free Forever or Plus Core)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {DEFAULT_SUBSCRIPTION_ADDONS.map((pack) => {
                const currentGrant = addons.find(
                  (g) => g.addonId === pack.id && g.status === 'active',
                );
                const checked = Boolean(currentGrant);
                return (
                  <div
                    key={pack.id}
                    className={`p-2.5 rounded-[var(--ds-radius-control)] border transition-colors ${
                      checked
                        ? 'border-accent bg-accent-soft/50'
                        : 'border-hairline bg-surface'
                    }`}
                  >
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddon(pack.id)}
                        className="mt-0.5 accent-[var(--ds-accent)]"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-ink">
                          {pack.title}
                        </span>
                        <span className="block text-[11px] text-ink-muted">
                          {pack.tagline}
                        </span>
                      </span>
                    </label>
                    {checked && currentGrant && (
                      <div className="mt-2 pt-2 border-t border-hairline/70 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-ink-muted">Cycle:</span>
                        <select
                          aria-label={`${pack.title} cycle`}
                          value={currentGrant.billingCycle}
                          onChange={(e) =>
                            updateAddonCycle(pack.id, e.target.value as EntitlementBillingCycle)
                          }
                          className="min-h-[36px] sm:min-h-[28px] rounded-[var(--ds-radius-control)] border border-hairline-strong bg-surface px-2 py-0.5 text-[11px] text-ink"
                        >
                          <option value="comped">Comped</option>
                          <option value="monthly">Monthly</option>
                          <option value="annual">Annual</option>
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            {expiryPreset === 'custom' && (
              <div>
                <label htmlFor="grant-custom-date" className="block text-[11px] font-medium text-ink-muted mb-1">
                  Expires On (UTC)
                </label>
                <Input
                  id="grant-custom-date"
                  type="date"
                  value={customDateStr}
                  onChange={(e) => setCustomDateStr(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            )}

            <div className={expiryPreset === 'custom' ? 'md:col-span-2' : 'md:col-span-2'}>
              <label htmlFor="grant-note" className="block text-[11px] font-medium text-ink-muted mb-1">
                Internal Admin Note (optional, e.g., Stripe invoice ID)
              </label>
              <Input
                id="grant-note"
                type="text"
                maxLength={240}
                placeholder="e.g., Stripe receipt #ch_... or community scholar grant"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? 'Saving…'
                    : editingUid
                      ? 'Save Entitlement'
                      : 'Grant Membership'}
                </span>
              </Button>
            </div>
          </div>
        </form>
      </SurfaceCard>

      {/* Entitlements Table */}
      <SurfaceCard className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <MagnifyingGlass className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search UID, email, name, or note…"
              aria-label="Search subscriber grants"
              className="pl-9 pr-3 sm:min-h-[38px]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentedTabs<FilterMode>
              ariaLabel="Filter entitlements"
              value={filterMode}
              onChange={setFilterMode}
              options={[
                { id: 'all', label: `All (${stats.total})` },
                { id: 'active_plus', label: `Active (${stats.activePlus})` },
                { id: 'expired', label: `Expired (${stats.expired})` },
                { id: 'revoked', label: `Revoked (${stats.revoked})` },
              ]}
            />
            <Button variant="secondary" size="sm" onClick={() => void loadRecords()} disabled={loading}>
              <ArrowClockwise className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              Loading member entitlement records…
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="p-8 text-center text-xs text-ink-muted">
              {records.length === 0
                ? 'No member Plus grants yet. Paste a user Account ID above to activate a verified Plus membership.'
                : 'No entitlement records match your current search or filter.'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline text-xs font-semibold text-ink-muted bg-subtle/30">
                  <th className="py-2.5 px-4">Member &amp; UID</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Plan / Cycle</th>
                  <th className="py-2.5 px-3">Expires</th>
                  <th className="py-2.5 px-3">Note</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-xs">
                {filteredRecords.map((rec) => {
                  const activePlus = isRecordActivePlus(rec);
                  const activeAddonList = getActiveAddons(rec);
                  const addonNames = activeAddonList
                    .map(
                      (g) =>
                        DEFAULT_SUBSCRIPTION_ADDONS.find((p) => p.id === g.addonId)?.title ??
                        g.addonId,
                    )
                    .join(' · ');
                  const expired = isRecordExpired(rec);
                  const isBusy = busyUid === rec.uid;
                  return (
                    <tr key={rec.uid} className="hover:bg-subtle/25">
                      <td className="py-3 px-4 align-top">
                        <p className="font-semibold text-ink">
                          {rec.displayName || rec.email || 'Unnamed Member'}
                        </p>
                        {rec.displayName && rec.email && (
                          <p className="text-[11px] text-ink-muted">{rec.email}</p>
                        )}
                        <p className="text-[11px] font-mono text-ink-muted mt-0.5">{rec.uid}</p>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            activePlus
                              ? 'text-accent'
                              : expired
                                ? 'text-warning'
                                : 'text-ink-muted'
                          }`}
                        >
                          {rec.tier === 'plus' && rec.status === 'active' && !expired
                            ? 'Active Plus'
                            : activePlus
                              ? 'Active Add-On'
                              : expired
                                ? 'Expired'
                                : 'Revoked'}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top text-ink-muted">
                        <p className="capitalize whitespace-nowrap">
                          {rec.tier === 'plus' ? 'Plus Core' : 'Free'} · {rec.billingCycle}
                        </p>
                        {addonNames && (
                          <p className="text-[11px] font-medium text-accent mt-0.5">
                            + {addonNames}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap tabular-nums text-ink-muted">
                        {formatExpiryDate(rec.expiresAt)}
                      </td>
                      <td className="py-3 px-3 align-top text-ink-muted max-w-[200px] truncate">
                        {rec.note || '—'}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleStartEdit(rec)}
                          >
                            <PencilSimple className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </Button>
                          {activePlus ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleRevoke(rec.uid)}
                            >
                              Revoke
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void handleRestorePlus(rec)}
                            >
                              Restore Plus
                            </Button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(rec.uid)}
                            aria-label={`Delete grant for ${rec.uid}`}
                            className="min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] p-2 rounded-[var(--ds-radius-control)] text-ink-muted hover:text-danger hover:bg-danger/10 inline-flex items-center justify-center transition-colors"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {hasMore && (
          <div className="p-3.5 border-t border-hairline flex justify-center">
            <Button
              variant="secondary"
              size="sm"
              disabled={loadingMore}
              onClick={() => void loadMoreRecords()}
            >
              <span>{loadingMore ? 'Loading more grants…' : 'Load more grants'}</span>
            </Button>
          </div>
        )}
      </SurfaceCard>
    </div>
  );
};
