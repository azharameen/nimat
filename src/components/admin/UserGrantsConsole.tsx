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
  VALID_UID_RE,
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
import {
  AlertBanner,
  Button,
  Checkbox,
  ConfirmSheet,
  DataTable,
  type DataTableColumn,
  DatePicker,
  EmptyState,
  FormField,
  IconButton,
  Input,
  SectionHeading,
  SegmentedTabs,
  Select,
  Spinner,
  SurfaceCard,
} from '../ui';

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
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'revoke' | 'delete';
    rec: UserEntitlementRecord;
  } | null>(null);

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
    if (!cleanUid || !VALID_UID_RE.test(cleanUid)) {
      setError('Enter a valid Firebase User UID (letters, numbers, hyphens, underscores; max 128 characters). Users can copy their Account ID from Account & Settings or the Plans sheet.');
      return;
    }

    if (expiryPreset === 'custom') {
      const parsedCustom = customDateStr.trim() ? Date.parse(`${customDateStr.trim()}T23:59:59Z`) : NaN;
      if (!Number.isFinite(parsedCustom) || parsedCustom <= 0) {
        setError('Select a valid custom expiration date, or switch Expiration to No Expiry.');
        return;
      }
    }

    const resolvedExpiresAt = computeExpiresAt();
    const normalizedAddons: UserAddonGrant[] = addons.map((g) => ({
      ...g,
      expiresAt: resolvedExpiresAt ?? 0,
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
    const isPastExpiry = Boolean(rec.expiresAt && rec.expiresAt > 0 && rec.expiresAt <= Date.now());
    if (isPastExpiry) {
      handleStartEdit(rec);
      setTier('plus');
      setStatus('active');
      setExpiryPreset('30d');
      setCustomDateStr('');
      setNotice(
        `This grant for ${rec.uid} expired on ${formatExpiryDate(rec.expiresAt)}. Choose a new expiration window and click Save Entitlement to reactivate.`,
      );
      return;
    }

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
        addons: (rec.addons ?? []).map((g) => ({ ...g, status: 'active' })),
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
      <div className="space-y-1.5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: hasMore ? 'Loaded Records' : 'Total Records', value: stats.total, accent: false },
            { label: 'Active Plus / Add-On', value: stats.activePlus, accent: true },
            { label: 'Expired', value: stats.expired, accent: false },
            { label: 'Revoked', value: stats.revoked, accent: false },
          ].map((kpi) => (
            <SurfaceCard key={kpi.label} padding="none" className="p-4">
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
        {hasMore && (
          <p className="type-micro text-ink-muted px-0.5">
            Counts and search cover the {records.length} most recently updated grants loaded so far. Select “Load more grants” below to include older records.
          </p>
        )}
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
      <SurfaceCard padding="none" className="p-5 sm:p-6">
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
            <FormField label="Firebase User UID" htmlFor="grant-uid" required>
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
            </FormField>

            <FormField label="User Email (label)" htmlFor="grant-email" optional>
              <Input
                id="grant-email"
                type="email"
                placeholder="member@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </FormField>

            <FormField label="Display Name" htmlFor="grant-name" optional>
              <Input
                id="grant-name"
                type="text"
                placeholder="Member Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <FormField label="Base Tier" htmlFor="grant-tier">
              <Select
                id="grant-tier"
                value={tier}
                onChange={(e) => setTier(e.target.value as 'plus' | 'free')}
              >
                <option value="plus">Plus Core</option>
                <option value="free">Free Forever (Add-Ons Only)</option>
              </Select>
            </FormField>

            <FormField label="Status" htmlFor="grant-status">
              <Select
                id="grant-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'revoked' | 'expired')}
              >
                <option value="active">Active</option>
                <option value="revoked">Revoked</option>
                <option value="expired">Expired</option>
              </Select>
            </FormField>

            <FormField label="Billing Cycle / Source" htmlFor="grant-cycle">
              <Select
                id="grant-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as EntitlementBillingCycle)}
              >
                <option value="comped">Comped / Admin Grant</option>
                <option value="monthly">Monthly Checkout</option>
                <option value="annual">Annual Checkout</option>
              </Select>
            </FormField>

            <FormField label="Expiration" htmlFor="grant-expiry">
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
            </FormField>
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
                    <Checkbox
                      checked={checked}
                      onChange={() => toggleAddon(pack.id)}
                      label={pack.title}
                      description={pack.tagline}
                    />
                    {checked && currentGrant && (
                      <div className="mt-2 pt-2 border-t border-hairline/70 flex items-center justify-between gap-2">
                        <span className="type-micro font-medium">Cycle:</span>
                        <Select
                          size="sm"
                          align="end"
                          sheetTitle={`${pack.title} cycle`}
                          aria-label={`${pack.title} cycle`}
                          value={currentGrant.billingCycle}
                          onChange={(e) =>
                            updateAddonCycle(pack.id, e.target.value as EntitlementBillingCycle)
                          }
                          options={[
                            { value: 'comped', label: 'Comped' },
                            { value: 'monthly', label: 'Monthly' },
                            { value: 'annual', label: 'Annual' },
                          ]}
                          className="w-auto min-w-[110px]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            {expiryPreset === 'custom' && (
              <FormField label="Expires On (UTC)" htmlFor="grant-custom-date">
                <DatePicker
                  id="grant-custom-date"
                  value={customDateStr}
                  onChange={setCustomDateStr}
                  placeholder="Pick expiry date"
                  aria-label="Grant expiration date (UTC)"
                />
              </FormField>
            )}

            <FormField
              label="Internal Admin Note (e.g., Stripe invoice ID)"
              htmlFor="grant-note"
              optional
              className="md:col-span-2"
            >
              <Input
                id="grant-note"
                type="text"
                maxLength={240}
                placeholder="e.g., Stripe receipt #ch_... or community scholar grant"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </FormField>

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
      <SurfaceCard padding="none" className="overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <MagnifyingGlass className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              fieldSize="sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search UID, email, name, or note…"
              aria-label="Search subscriber grants"
              className="pl-9 pr-3"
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
              {loading ? (
                <Spinner size="xs" label="Refreshing entitlement records" />
              ) : (
                <ArrowClockwise className="w-3.5 h-3.5" />
              )}
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center type-meta">Loading member entitlement records…</div>
        ) : (
          <DataTable<UserEntitlementRecord>
            framed={false}
            caption="Member entitlement grants"
            rows={filteredRecords}
            getRowKey={(rec) => rec.uid}
            emptyState={
              <div className="p-4">
                <EmptyState
                  compact
                  title="No matching grants"
                  description={
                    records.length === 0
                      ? 'No member Plus grants yet. Paste a user Account ID above to activate a verified Plus membership.'
                      : 'No entitlement records match your current search or filter.'
                  }
                />
              </div>
            }
            columns={
              [
                {
                  key: 'member',
                  header: 'Member & UID',
                  render: (rec) => (
                    <>
                      <p className="font-semibold text-ink">
                        {rec.displayName || rec.email || 'Unnamed Member'}
                      </p>
                      {rec.displayName && rec.email && (
                        <p className="type-micro">{rec.email}</p>
                      )}
                      <p className="type-micro font-mono mt-0.5">{rec.uid}</p>
                    </>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  cellClassName: 'whitespace-nowrap',
                  render: (rec) => {
                    const activePlus = isRecordActivePlus(rec);
                    const expired = isRecordExpired(rec);
                    return (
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
                    );
                  },
                },
                {
                  key: 'cycle',
                  header: 'Plan / Cycle',
                  cellClassName: 'text-ink-muted',
                  render: (rec) => {
                    const addonNames = getActiveAddons(rec)
                      .map(
                        (g) =>
                          DEFAULT_SUBSCRIPTION_ADDONS.find((p) => p.id === g.addonId)?.title ??
                          g.addonId,
                      )
                      .join(' · ');
                    return (
                      <>
                        <p className="capitalize whitespace-nowrap">
                          {rec.tier === 'plus' ? 'Plus Core' : 'Free'} · {rec.billingCycle}
                        </p>
                        {addonNames && (
                          <p className="type-micro font-medium text-accent mt-0.5">+ {addonNames}</p>
                        )}
                      </>
                    );
                  },
                },
                {
                  key: 'expires',
                  header: 'Expires',
                  numeric: true,
                  cellClassName: 'whitespace-nowrap text-ink-muted',
                  render: (rec) => formatExpiryDate(rec.expiresAt),
                },
                {
                  key: 'note',
                  header: 'Note',
                  cellClassName: 'text-ink-muted max-w-[200px] truncate',
                  render: (rec) => rec.note || '—',
                },
                {
                  key: 'actions',
                  header: 'Actions',
                  align: 'right',
                  cellClassName: 'whitespace-nowrap',
                  render: (rec) => {
                    const activePlus = isRecordActivePlus(rec);
                    const isBusy = busyUid === rec.uid;
                    return (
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
                            onClick={() => setConfirmAction({ kind: 'revoke', rec })}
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
                        <IconButton
                          tone="danger"
                          disabled={isBusy}
                          onClick={() => setConfirmAction({ kind: 'delete', rec })}
                          aria-label={`Delete grant for ${rec.uid}`}
                          tooltip="Delete grant"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </IconButton>
                      </div>
                    );
                  },
                },
              ] satisfies ReadonlyArray<DataTableColumn<UserEntitlementRecord>>
            }
          />
        )}
        {hasMore && (
          <div className="p-3 border-t border-hairline flex justify-center">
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

      <ConfirmSheet
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          const action = confirmAction;
          setConfirmAction(null);
          if (!action) return;
          if (action.kind === 'revoke') {
            void handleRevoke(action.rec.uid);
          } else {
            void handleDelete(action.rec.uid);
          }
        }}
        tone="danger"
        title={
          confirmAction?.kind === 'revoke'
            ? 'Revoke Membership & Add-Ons?'
            : 'Delete Entitlement Record?'
        }
        description={
          confirmAction?.kind === 'revoke'
            ? `This immediately sets Plus Core and all active Add-Ons to revoked for ${confirmAction.rec.displayName || confirmAction.rec.email || confirmAction.rec.uid}.`
            : `This permanently removes the entitlement document for ${confirmAction?.rec.displayName || confirmAction?.rec.email || confirmAction?.rec.uid}.`
        }
        consequence={
          confirmAction?.kind === 'revoke'
            ? 'The member keeps full Free Forever access to Quran, Hadith, Hifz, and Worship tools.'
            : 'Internal notes and billing history on this record cannot be recovered after deletion.'
        }
        confirmLabel={confirmAction?.kind === 'revoke' ? 'Revoke Access' : 'Delete Record'}
        cancelLabel="Cancel"
      />
    </div>
  );
};
