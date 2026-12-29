import React, { useMemo, useState } from 'react';
import { LockKey, Plus, Trash } from '@phosphor-icons/react';
import { useAppActions, useAppPreferences } from '../../context/AppContext';
import { useRemoteConfig } from '../../context/RemoteConfigContext';
import { getCityDateKey, resolveLocationTimeZone } from '../../services/prayerService';
import {
  calculateZakat,
  clearZakatVault,
  formatCurrencyAmount,
  GOLD_NISAB_GRAMS,
  loadZakatVault,
  saveZakatVault,
  SILVER_NISAB_GRAMS,
} from '../../services/zakatCalculator';
import type { ZakatAssetsInput, ZakatCharityEntry, ZakatLocalVault } from '../../types/app';
import {
  Button,
  ConfirmSheet,
  FilterChip,
  FormField,
  Input,
  NumberInput,
  Select,
  SurfaceCard,
} from '../ui';

export const ZakatCalculatorPanel: React.FC<{ now: Date }> = ({ now }) => {
  const { preferences } = useAppPreferences();
  const { showToast } = useAppActions();
  const { subscriptionCatalog } = useRemoteConfig();
  const activeTimeZone = resolveLocationTimeZone(preferences.location);
  const todayKey = getCityDateKey(now, activeTimeZone);

  const currencyCode = subscriptionCatalog.currencyCode || 'INR';
  const currencySymbol = subscriptionCatalog.currencySymbol || '₹';

  const [vault, setVault] = useState<ZakatLocalVault>(() => loadZakatVault());
  const [charityAmount, setCharityAmount] = useState('');
  const [charityKind, setCharityKind] = useState<'zakat' | 'sadaqah' | 'fitr'>('sadaqah');
  const [charityNote, setCharityNote] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const result = useMemo(() => calculateZakat(vault.assets), [vault.assets]);

  const totalCharityLogged = useMemo(
    () => vault.charityLog.reduce((sum, entry) => sum + entry.amount, 0),
    [vault.charityLog],
  );

  const updateAssets = (patch: Partial<ZakatAssetsInput>) => {
    setVault((prev) => {
      const next: ZakatLocalVault = {
        ...prev,
        assets: { ...prev.assets, ...patch },
        updatedAt: Date.now(),
      };
      saveZakatVault(next);
      return next;
    });
  };

  const handleAddCharity = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(charityAmount);
    if (!Number.isFinite(num) || num <= 0) {
      showToast('Enter a valid amount greater than 0');
      return;
    }
    const entry: ZakatCharityEntry = {
      id: `ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dateKey: todayKey,
      amount: Math.round(num * 100) / 100,
      kind: charityKind,
      note: charityNote.trim().slice(0, 120) || (charityKind === 'zakat' ? 'Annual Zakat' : 'Sadaqah'),
      createdAt: Date.now(),
    };
    setVault((prev) => {
      const next: ZakatLocalVault = {
        ...prev,
        charityLog: [entry, ...prev.charityLog].slice(0, 120),
        updatedAt: Date.now(),
      };
      saveZakatVault(next);
      return next;
    });
    setCharityAmount('');
    setCharityNote('');
    showToast('Saved locally to private charity ledger');
  };

  const handleRemoveCharity = (id: string) => {
    setVault((prev) => {
      const next: ZakatLocalVault = {
        ...prev,
        charityLog: prev.charityLog.filter((item) => item.id !== id),
        updatedAt: Date.now(),
      };
      saveZakatVault(next);
      return next;
    });
  };

  const handleConfirmClearLocal = () => {
    const cleared = clearZakatVault();
    setVault(cleared);
    setConfirmReset(false);
    showToast('Cleared local Zakat & charity records from this device');
  };

  const numInput = (
    label: string,
    value: number,
    onChange: (val: number) => void,
    options?: { prefix?: string; suffix?: string; step?: number },
  ) => (
    <FormField label={label}>
      <NumberInput
        min={0}
        step={options?.step ?? 1}
        surface="canvas"
        hideSteppers
        prefix={options?.prefix}
        suffix={options?.suffix}
        value={value}
        placeholder="0"
        onValueChange={(next) => onChange(Math.max(0, next))}
        aria-label={label}
      />
    </FormField>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Zakat Estimator Inputs */}
      <SurfaceCard padding="md" className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-accent font-medium flex items-center gap-1.5">
              <LockKey className="w-3.5 h-3.5" />
              <span>Offline Local Vault · Never synced to cloud</span>
            </p>
            <h2 className="mt-0.5 type-heading font-semibold text-ink">
              Annual Zakat Calculator (2.5%)
            </h2>
            <p className="text-xs text-ink-muted">
              Values stay strictly inside this browser&apos;s private local storage ({currencyCode}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'silver', label: `Silver Nisab (${SILVER_NISAB_GRAMS}g)` },
                { id: 'gold', label: `Gold Nisab (${GOLD_NISAB_GRAMS}g)` },
              ] as const
            ).map((opt) => (
              <FilterChip
                key={opt.id}
                active={vault.assets.nisabStandard === opt.id}
                onClick={() => updateAssets({ nisabStandard: opt.id })}
              >
                {opt.label}
              </FilterChip>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-hairline">
          {numInput('Cash, Bank & Savings', vault.assets.cashAndBank, (v) =>
            updateAssets({ cashAndBank: v }),
            { prefix: currencySymbol },
          )}
          {numInput('Investments & Shares', vault.assets.investmentsAndShares, (v) =>
            updateAssets({ investmentsAndShares: v }),
            { prefix: currencySymbol },
          )}
          {numInput('Gold Weight', vault.assets.goldGrams, (v) =>
            updateAssets({ goldGrams: v }),
            { suffix: 'g', step: 0.1 },
          )}
          {numInput('Gold Rate per gram', vault.assets.goldPricePerGram, (v) =>
            updateAssets({ goldPricePerGram: v }),
            { prefix: currencySymbol },
          )}
          {numInput('Silver Weight', vault.assets.silverGrams, (v) =>
            updateAssets({ silverGrams: v }),
            { suffix: 'g', step: 0.1 },
          )}
          {numInput('Silver Rate per gram', vault.assets.silverPricePerGram, (v) =>
            updateAssets({ silverPricePerGram: v }),
            { prefix: currencySymbol },
          )}
          {numInput('Business Inventory', vault.assets.businessInventory, (v) =>
            updateAssets({ businessInventory: v }),
            { prefix: currencySymbol },
          )}
          {numInput('Short-Term Debts Due', vault.assets.shortTermDebts, (v) =>
            updateAssets({ shortTermDebts: v }),
            { prefix: currencySymbol },
          )}
        </div>

        <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-ink-muted tabular-nums space-y-0.5">
            <p>
              Gross Assets:{' '}
              <strong className="text-ink">
                {formatCurrencyAmount(result.grossZakatableAssets, currencyCode, currencySymbol)}
              </strong>{' '}
              · Net Wealth:{' '}
              <strong className="text-ink">
                {formatCurrencyAmount(result.netZakatableWealth, currencyCode, currencySymbol)}
              </strong>
            </p>
            <p>
              Current Nisab Threshold:{' '}
              <strong className="text-ink">
                {formatCurrencyAmount(result.nisabThreshold, currencyCode, currencySymbol)}
              </strong>
            </p>
          </div>

          <Button variant="danger-subtle" size="sm" onClick={() => setConfirmReset(true)}>
            Clear Local Data
          </Button>
        </div>
      </SurfaceCard>

      {/* Zakat Due Summary + Private Local Charity Ledger */}
      <div className="lg:col-span-5 space-y-4">
        <SurfaceCard tone="accent" padding="md" className="space-y-2">
          <p className="text-xs text-accent-ink/85">
            {result.isNisabMet
              ? 'Nisab Threshold Met (2.5% Payable on Net Wealth)'
              : 'Below Nisab Threshold — No Obligatory Zakat Due'}
          </p>
          <p className="font-display text-3xl sm:text-4xl font-semibold tabular-nums">
            {formatCurrencyAmount(result.zakatDue, currencyCode, currencySymbol)}
          </p>
          <p className="type-micro text-accent-ink/85 leading-relaxed">
            Obligatory when net eligible wealth remains at or above Nisab for one lunar year (Hawl).
          </p>
        </SurfaceCard>

        <SurfaceCard padding="md" className="space-y-3.5">
          <div>
            <h3 className="type-heading font-semibold text-ink">Private Sadaqah &amp; Zakat Log</h3>
            <p className="text-xs text-ink-muted tabular-nums">
              Total recorded locally:{' '}
              <strong className="text-ink">
                {formatCurrencyAmount(totalCharityLogged, currencyCode, currencySymbol)}
              </strong>
            </p>
          </div>

          <form onSubmit={handleAddCharity} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <NumberInput
                min={0}
                step={1}
                surface="canvas"
                hideSteppers
                prefix={currencySymbol}
                value={charityAmount === '' ? '' : Number(charityAmount)}
                onValueChange={(next) => setCharityAmount(next > 0 ? String(next) : '')}
                onRawChange={(raw) => setCharityAmount(raw)}
                placeholder="Amount"
                aria-label={`Charity amount in ${currencyCode}`}
              />
              <Select
                surface="canvas"
                value={charityKind}
                onChange={(e) => setCharityKind(e.target.value as 'zakat' | 'sadaqah' | 'fitr')}
              >
                <option value="sadaqah">Sadaqah</option>
                <option value="zakat">Zakat al-Mal</option>
                <option value="fitr">Zakat al-Fitr</option>
              </Select>
            </div>
            <div className="flex gap-2">
              <Input
                type="text"
                maxLength={120}
                surface="canvas"
                value={charityNote}
                onChange={(e) => setCharityNote(e.target.value)}
                placeholder="Recipient or note (private)"
                className="flex-1"
              />
              <Button type="submit" variant="primary" size="sm">
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </Button>
            </div>
          </form>

          {vault.charityLog.length > 0 && (
            <div className="pt-2 border-t border-hairline divide-y divide-hairline max-h-[220px] overflow-y-auto">
              {vault.charityLog.map((entry) => (
                <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tabular-nums text-ink">
                      {formatCurrencyAmount(entry.amount, currencyCode, currencySymbol)} ·{' '}
                      <span className="capitalize text-accent">{entry.kind}</span>
                    </p>
                    <p className="type-micro truncate tabular-nums">
                      {entry.dateKey} · {entry.note}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveCharity(entry.id)}
                    aria-label="Remove charity entry"
                    className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[var(--ds-radius-control)] text-ink-muted hover:text-danger inline-flex items-center justify-center"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </SurfaceCard>
      </div>

      <ConfirmSheet
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={handleConfirmClearLocal}
        tone="danger"
        title="Clear Local Zakat Data?"
        description="This removes all saved asset values and charity ledger entries stored privately in this browser."
        consequence="Local vault records are never synced to the cloud and cannot be recovered once cleared."
        confirmLabel="Clear Data"
        cancelLabel="Keep Data"
      />
    </div>
  );
};
