import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CloudArrowUp,
  Cpu,
  Globe,
  Megaphone,
  ShieldCheck,
  Sliders,
  Sparkle,
  Users,
} from '@phosphor-icons/react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_SYSTEM_CONFIG,
  PREVIOUS_PROJECT_SYSTEM_CONFIG,
  fetchSystemConfig,
  saveSystemConfig,
  type SystemConfiguration,
} from '../services/adminConfigService';
import {
  DEFAULT_SUBSCRIPTION_CATALOG,
  saveSubscriptionCatalog,
} from '../services/subscriptionCatalogService';
import { notifyServerPolicyRefresh } from '../services/entitlementService';
import { parseBannerJson } from '../services/remoteConfigService';
import type { AppTab, ScholarModelId, ScholarThinkingLevel } from '../types/app';
import { useApp } from '../context/AppContext';
import {
  AlertBanner,
  Button,
  Input,
  PageHeader,
  SegmentedTabs,
  Select,
  SurfaceCard,
  Switch,
  Textarea,
} from './ui';
import { SubscriptionCatalogConsole } from './admin/SubscriptionCatalogConsole';
import { UserGrantsConsole } from './admin/UserGrantsConsole';

const MODEL_OPTIONS: ReadonlyArray<{ id: ScholarModelId; label: string }> = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (Fastest & Default)' },
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Balanced Reasoning)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Fast General Multimodal)' },
  { id: 'gemini-4-argon', label: 'Gemini 4 Argon (Deep Classical Analysis)' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Highest Reasoning Depth)' },
];

const THINKING_LEVEL_OPTIONS: ReadonlyArray<{ id: ScholarThinkingLevel; label: string }> = [
  { id: 'MINIMAL', label: 'Minimal (Lowest Latency)' },
  { id: 'LOW', label: 'Low (Balanced)' },
  { id: 'MEDIUM', label: 'Medium (Detailed Scholarly Analysis)' },
  { id: 'HIGH', label: 'High (Exhaustive Cross-Reference)' },
];

const BANNER_TARGET_TABS: ReadonlyArray<{ id: '' | AppTab; label: string }> = [
  { id: '', label: 'No button (info only)' },
  { id: 'read', label: 'Quran Pillar (Legacy read redirect)' },
  { id: 'quran', label: 'Quran Reader (Pillar 2)' },
  { id: 'hadith', label: 'Hadith Library (Pillar 3)' },
  { id: 'hifz', label: 'Hub · Practice · Hifz Studio (Q+H)' },
  { id: 'recitation', label: 'Hub · Practice · AI Recitation Tutor' },
  { id: 'worship', label: 'Worship & Prayer (Pillar 4)' },
  { id: 'learn', label: 'Hub · Study · Guides, Lessons & Topics' },
  { id: 'scholar', label: 'AI Scholar (Standalone Islamic Q&A)' },
  { id: 'hub', label: 'Hub Overview (Pillar 5)' },
];

interface AnnouncementDraft {
  active: boolean;
  title: string;
  body: string;
  ctaLabel: string;
  ctaTab: '' | AppTab;
}

const EMPTY_ANNOUNCEMENT: AnnouncementDraft = {
  active: false,
  title: '',
  body: '',
  ctaLabel: '',
  ctaTab: '',
};

function parseAnnouncementDraft(rawJson: string): AnnouncementDraft {
  if (!rawJson.trim()) return EMPTY_ANNOUNCEMENT;
  const parsed = parseBannerJson(rawJson, 'announcement');
  if (!parsed) return EMPTY_ANNOUNCEMENT;
  return {
    active: true,
    title: parsed.title,
    body: parsed.body,
    ctaLabel: parsed.ctaLabel || '',
    ctaTab: parsed.ctaTab || '',
  };
}

function serializeAnnouncementDraft(draft: AnnouncementDraft): string {
  if (!draft.active || !draft.title.trim() || !draft.body.trim()) {
    return JSON.stringify({ active: false });
  }
  const payload: Record<string, unknown> = {
    id: `admin_notice_${draft.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 28)}`,
    active: true,
    kind: 'announcement',
    title: draft.title.trim().slice(0, 120),
    body: draft.body.trim().slice(0, 280),
  };
  if (draft.ctaLabel.trim() && draft.ctaTab) {
    payload.ctaLabel = draft.ctaLabel.trim().slice(0, 40);
    payload.ctaTab = draft.ctaTab;
  }
  return JSON.stringify(payload);
}

export const SuperAdminView: React.FC = () => {
  const { user, isSuperAdmin, adminPreviewAsFree, setAdminPreviewAsFree, setActiveTab } = useApp();
  const [config, setConfig] = useState<SystemConfiguration>(DEFAULT_SYSTEM_CONFIG);
  const [announcement, setAnnouncement] = useState<AnnouncementDraft>(EMPTY_ANNOUNCEMENT);
  const [adminTab, setAdminTab] = useState<'plans' | 'grants' | 'system'>('plans');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [restoredSuccess, setRestoredSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSuperAdmin) return;
    fetchSystemConfig()
      .then((data) => {
        setConfig(data);
        setAnnouncement(parseAnnouncementDraft(data.announcementBannerJson || ''));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load config'));
  }, [isSuperAdmin]);

  // Hard access guard — never render admin controls for non-admins
  if (!isSuperAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <SurfaceCard className="p-7 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-ink-muted mx-auto" weight="duotone" />
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-semibold text-ink">
              Restricted Administrator Area
            </h1>
            <p className="text-xs text-ink-muted leading-relaxed">
              This console is restricted to the verified site administrator account. Your core
              Quran, Hadith, Hifz, and Worship tools are always available in the sanctuary.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => setActiveTab('home')}>
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Sanctuary</span>
          </Button>
        </SurfaceCard>
      </div>
    );
  }

  const handleSaveSystem = async () => {
    setSaving(true);
    setError(null);
    try {
      const announcementBannerJson = serializeAnnouncementDraft(announcement);
      await saveSystemConfig({
        ...config,
        announcementBannerJson,
      });
      await notifyServerPolicyRefresh();
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleRestorePreviousConfig = async () => {
    setRestoring(true);
    setRestoredSuccess(false);
    setError(null);
    try {
      await saveSystemConfig(PREVIOUS_PROJECT_SYSTEM_CONFIG);
      await saveSubscriptionCatalog(DEFAULT_SUBSCRIPTION_CATALOG);
      await notifyServerPolicyRefresh();
      setConfig(PREVIOUS_PROJECT_SYSTEM_CONFIG);
      setAnnouncement(
        parseAnnouncementDraft(PREVIOUS_PROJECT_SYSTEM_CONFIG.announcementBannerJson),
      );
      setRestoredSuccess(true);
      setTimeout(() => setRestoredSuccess(false), 6000);
    } catch (err) {
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const rawMessage = err instanceof Error ? err.message : 'Failed to restore configuration.';
      if (errCode === 'permission-denied' || /permission/i.test(rawMessage)) {
        setError(
          `Firestore denied write access on "${firebaseConfig.projectId}". Publish firestore.rules in Firebase Console for "${firebaseConfig.projectId}" (Firestore Database → Rules), then click Restore again.`,
        );
      } else {
        setError(rawMessage);
      }
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className={`${
        adminTab === 'plans' || adminTab === 'grants' ? 'max-w-7xl' : 'max-w-4xl'
      } mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-in`}
    >
      {/* Top Action & Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" size="sm" onClick={() => setActiveTab('home')}>
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Sanctuary</span>
        </Button>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="hidden sm:inline font-medium">Test App As:</span>
            <SegmentedTabs<'admin' | 'free'>
              ariaLabel="Test app as Admin Plus or Free Tier"
              value={adminPreviewAsFree ? 'free' : 'admin'}
              onChange={(mode) => setAdminPreviewAsFree(mode === 'free')}
              options={[
                { id: 'admin', label: 'Admin Plus' },
                { id: 'free', label: 'Free Tier' },
              ]}
            />
          </div>
        </div>
      </div>

      {adminPreviewAsFree && (
        <AlertBanner tone="warning" className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Testing as Free Tier:</strong> Both client UI and Express API endpoints are enforcing Free Tier limits and Plus locks on your account.
          </span>
          <button
            type="button"
            onClick={() => setAdminPreviewAsFree(false)}
            className="min-h-[44px] sm:min-h-[32px] font-semibold underline hover:no-underline"
          >
            Restore Admin Plus
          </button>
        </AlertBanner>
      )}

      <PageHeader
        title="Super Admin Control Console"
        subtitle={`Verified Admin: ${user?.email} · Real-time Firestore & Express Policy Sync`}
        kicker="Membership Governance, Subscriber Grants & System Operations"
      />

      {/* Primary 3-Tab Console Navigation */}
      <SegmentedTabs<'plans' | 'grants' | 'system'>
        ariaLabel="Super Admin console sections"
        value={adminTab}
        onChange={setAdminTab}
        options={[
          { id: 'plans', label: 'Plans & Pricing', icon: Sparkle },
          { id: 'grants', label: 'Subscribers & Grants', icon: Users },
          { id: 'system', label: 'System, Models & Flags', icon: Cpu },
        ]}
      />

      {adminTab === 'plans' && <SubscriptionCatalogConsole isSuperAdmin={isSuperAdmin} />}

      {adminTab === 'grants' && <UserGrantsConsole />}

      {adminTab === 'system' && (
        <div className="space-y-6">
          {error && (
            <AlertBanner tone="danger" className="rounded-[var(--ds-radius-card)] p-4">
              {error}
            </AlertBanner>
          )}

          {/* One-Click Restore to Active Firebase Project */}
          <SurfaceCard className="p-5 border border-accent/25 bg-accent/[0.04] space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <CloudArrowUp className="w-5 h-5 text-accent shrink-0 mt-0.5" weight="duotone" />
                <div className="space-y-1 min-w-0">
                  <h2 className="text-sm font-semibold text-ink">
                    Restore Previous Project Config to {firebaseConfig.projectId}
                  </h2>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Writes your backed-up <strong className="text-ink">system_config/global</strong>{' '}
                    settings (AI models, daily quota of 5, all feature flags, maintenance message,
                    and your active Ramzan announcement banner) plus the default{' '}
                    <strong className="text-ink">system_config/subscriptions</strong> catalog into{' '}
                    <strong className="text-ink">{firebaseConfig.firestoreDatabaseId}</strong>.
                  </p>
                  <p className="text-[11px] text-ink-muted/90 leading-relaxed">
                    Firestore security rules, composite indexes, custom Remote Config overrides, and
                    private user records still require Firebase Console/CLI setup.
                  </p>
                </div>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleRestorePreviousConfig()}
                disabled={restoring || saving}
              >
                <CloudArrowUp className="w-4 h-4" />
                <span>{restoring ? 'Restoring…' : `Restore to ${firebaseConfig.projectId}`}</span>
              </Button>
            </div>
            {restoredSuccess && (
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent pt-1">
                <Check className="w-4 h-4" weight="bold" />
                <span>
                  Global config and default subscription catalog restored live to{' '}
                  {firebaseConfig.projectId}.
                </span>
              </div>
            )}
          </SurfaceCard>

          {/* Cross-Link Note: AI Feature Gates live in Plans & Pricing */}
          <SurfaceCard className="p-4 flex flex-wrap items-center justify-between gap-3 bg-subtle/40">
            <div className="text-xs text-ink-muted">
              <strong className="text-ink">AI Recitation, Spoken Voice, Personas, Bilingual Coaching &amp; AI Scholar gates</strong>{' '}
              are governed from a single source of truth in <strong className="text-ink">Plans &amp; Pricing</strong>.
            </div>
            <Button variant="secondary" size="sm" onClick={() => setAdminTab('plans')}>
              <Sparkle className="w-3.5 h-3.5 text-accent" weight="fill" />
              <span>Open Plans &amp; Entitlements</span>
            </Button>
          </SurfaceCard>

          {/* Section 1: System Availability & Maintenance Mode */}
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-hairline">
              <Globe className="w-5 h-5 text-accent" />
              <h2 className="text-sm font-semibold text-ink">
                System Availability &amp; Maintenance
              </h2>
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <p className="text-sm font-semibold text-ink">Maintenance Mode</p>
                <p className="text-xs text-ink-muted">
                  Display global maintenance screen and pause server AI endpoints (offline reading remains available)
                </p>
              </div>
              <Switch
                checked={config.maintenanceMode}
                ariaLabel="Toggle Maintenance Mode"
                onChange={() => setConfig({ ...config, maintenanceMode: !config.maintenanceMode })}
              />
            </div>

            {config.maintenanceMode && (
              <div className="pt-2">
                <label
                  htmlFor="admin-maintenance-msg"
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  Maintenance Notice Message
                </label>
                <Textarea
                  id="admin-maintenance-msg"
                  rows={3}
                  value={config.maintenanceMessage}
                  onChange={(e) => setConfig({ ...config, maintenanceMessage: e.target.value })}
                  className="leading-relaxed"
                />
              </div>
            )}
          </SurfaceCard>

          {/* Section 2: Gemini Model Routing (Server-Enforced) */}
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-hairline">
              <Cpu className="w-5 h-5 text-accent" />
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Gemini AI Model Routing
                </h2>
                <p className="text-xs text-ink-muted">
                  Read directly by Express endpoints; client requests cannot override selected models
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="admin-primary-model"
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  AI Scholar Primary Model
                </label>
                <Select
                  id="admin-primary-model"
                  value={config.aiScholarPrimaryModel}
                  onChange={(e) =>
                    setConfig({ ...config, aiScholarPrimaryModel: e.target.value as ScholarModelId })
                  }
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="admin-fallback-model"
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  AI Scholar Fallback Model
                </label>
                <Select
                  id="admin-fallback-model"
                  value={config.aiScholarFallbackModel}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      aiScholarFallbackModel: e.target.value as ScholarModelId,
                    })
                  }
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="admin-recitation-model"
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  AI Recitation Audio Analysis Model
                </label>
                <Select
                  id="admin-recitation-model"
                  value={config.aiRecitationModel}
                  onChange={(e) =>
                    setConfig({ ...config, aiRecitationModel: e.target.value as ScholarModelId })
                  }
                >
                  {MODEL_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label
                  htmlFor="admin-thinking-level"
                  className="block text-xs font-medium text-ink-muted mb-1.5"
                >
                  AI Scholar Thinking Level
                </label>
                <Select
                  id="admin-thinking-level"
                  value={config.aiScholarThinkingLevel}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      aiScholarThinkingLevel: e.target.value as ScholarThinkingLevel,
                    })
                  }
                >
                  {THINKING_LEVEL_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </SurfaceCard>

          {/* Section 3: Reader & Offline Feature Flags */}
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-hairline">
              <Sliders className="w-5 h-5 text-accent" />
              <h2 className="text-sm font-semibold text-ink">
                Quran Reader &amp; Offline Feature Flags
              </h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Word-by-Word Layout Mode</p>
                  <p className="text-xs text-ink-muted">
                    Show the Word-by-Word Quran reading layout in Display Settings and Reader toolbar
                  </p>
                </div>
                <Switch
                  checked={config.featureFlagWordByWord}
                  ariaLabel="Toggle Word-by-Word Layout Mode"
                  onChange={() =>
                    setConfig({ ...config, featureFlagWordByWord: !config.featureFlagWordByWord })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-hairline">
                <div>
                  <p className="text-sm font-semibold text-ink">Word Pronunciation Audio on Tap</p>
                  <p className="text-xs text-ink-muted">
                    Allow tapping individual Quran words to hear recitation audio clips
                  </p>
                </div>
                <Switch
                  checked={config.wordAudioEnabled}
                  ariaLabel="Toggle Word Pronunciation Audio"
                  onChange={() =>
                    setConfig({ ...config, wordAudioEnabled: !config.wordAudioEnabled })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-hairline">
                <div>
                  <p className="text-sm font-semibold text-ink">Offline Surah &amp; Hadith Caching</p>
                  <p className="text-xs text-ink-muted">
                    Allow writing Surahs and Hadith collections into local IndexedDB storage for offline study
                  </p>
                </div>
                <Switch
                  checked={config.featureFlagOfflineCache}
                  ariaLabel="Toggle Offline Caching"
                  onChange={() =>
                    setConfig({
                      ...config,
                      featureFlagOfflineCache: !config.featureFlagOfflineCache,
                    })
                  }
                />
              </div>
            </div>
          </SurfaceCard>

          {/* Section 4: Live Home Announcement Banner */}
          <SurfaceCard className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-hairline">
              <div className="flex items-center gap-2.5">
                <Megaphone className="w-5 h-5 text-accent" />
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Live Home Announcement Banner
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Publish a dismissible sanctuary notice at the top of the Home Dashboard
                  </p>
                </div>
              </div>
              <Switch
                checked={announcement.active}
                ariaLabel="Enable Home Announcement Banner"
                onChange={() =>
                  setAnnouncement((prev) => ({ ...prev, active: !prev.active }))
                }
              />
            </div>

            {announcement.active && (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="admin-banner-title"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Banner Title
                  </label>
                  <Input
                    id="admin-banner-title"
                    type="text"
                    maxLength={120}
                    placeholder="e.g., Ramadan Nightly Khatam & Tajweed Sessions"
                    value={announcement.title}
                    onChange={(e) =>
                      setAnnouncement((prev) => ({ ...prev, title: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-banner-body"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Banner Message
                  </label>
                  <Textarea
                    id="admin-banner-body"
                    rows={2}
                    maxLength={280}
                    placeholder="Short, clear announcement shown on the Home Dashboard."
                    value={announcement.body}
                    onChange={(e) =>
                      setAnnouncement((prev) => ({ ...prev, body: e.target.value }))
                    }
                    className="leading-relaxed"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="admin-banner-cta-tab"
                      className="block text-xs font-medium text-ink-muted mb-1"
                    >
                      Action Destination (optional)
                    </label>
                    <Select
                      id="admin-banner-cta-tab"
                      value={announcement.ctaTab}
                      onChange={(e) =>
                        setAnnouncement((prev) => ({
                          ...prev,
                          ctaTab: e.target.value as '' | AppTab,
                        }))
                      }
                    >
                      {BANNER_TARGET_TABS.map((tab) => (
                        <option key={tab.id || 'none'} value={tab.id}>
                          {tab.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label
                      htmlFor="admin-banner-cta-label"
                      className="block text-xs font-medium text-ink-muted mb-1"
                    >
                      Button Label (optional)
                    </label>
                    <Input
                      id="admin-banner-cta-label"
                      type="text"
                      maxLength={40}
                      disabled={!announcement.ctaTab}
                      placeholder="e.g., Open Quran Reader"
                      value={announcement.ctaLabel}
                      onChange={(e) =>
                        setAnnouncement((prev) => ({ ...prev, ctaLabel: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </SurfaceCard>

          {/* Footer Save Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            {savedSuccess ? (
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
                <Check className="w-4 h-4" weight="bold" />
                <span>System configuration deployed live to Firestore &amp; Express</span>
              </span>
            ) : (
              <span className="text-xs text-ink-muted">
                Changes sync immediately to connected browsers and backend routes
              </span>
            )}
            <Button variant="primary" onClick={() => void handleSaveSystem()} disabled={saving}>
              {saving ? 'Deploying…' : 'Save & Deploy Configuration'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
