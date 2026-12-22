import React from 'react';
import { Lock } from '@phosphor-icons/react';
import {
  RECITATION_LANGUAGE_OPTIONS,
  RECITATION_VOICE_OPTIONS,
} from '../../services/recitationService';
import type { RecitationFeedbackLanguage, RecitationVoiceName } from '../../types/app';
import { FormField, Select, SurfaceCard } from '../ui';

interface RecitationVoiceSettingsPanelProps {
  effectiveVoiceName: RecitationVoiceName;
  effectiveFeedbackLanguage: RecitationFeedbackLanguage;
  voiceEnabled: boolean;
  personasCanUse: boolean;
  bilingualCanUse: boolean;
  premiumMembershipEnabled: boolean;
  onChangeVoice: (voice: RecitationVoiceName) => void;
  onChangeLanguage: (language: RecitationFeedbackLanguage) => void;
  onOpenMembership: (featureId: string) => void;
}

export const RecitationVoiceSettingsPanel: React.FC<RecitationVoiceSettingsPanelProps> = ({
  effectiveVoiceName,
  effectiveFeedbackLanguage,
  voiceEnabled,
  personasCanUse,
  bilingualCanUse,
  premiumMembershipEnabled,
  onChangeVoice,
  onChangeLanguage,
  onOpenMembership,
}) => (
  <SurfaceCard tone="subtle" padding="none" className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
    <FormField
      label="Teacher Voice Persona"
      htmlFor="recitation-voice-select"
      labelTrailing={
        !personasCanUse && premiumMembershipEnabled ? (
          <button
            type="button"
            onClick={() => onOpenMembership('ai_recitation_personas')}
            className="type-micro font-semibold text-accent hover:underline inline-flex items-center gap-1"
          >
            <Lock className="w-3 h-3" />
            <span>Unlock all 5</span>
          </button>
        ) : undefined
      }
    >
      <Select
        id="recitation-voice-select"
        value={effectiveVoiceName}
        onChange={(e) => {
          const chosen = e.target.value as RecitationVoiceName;
          if (!personasCanUse && chosen !== 'Kore') {
            if (premiumMembershipEnabled) {
              onOpenMembership('ai_recitation_personas');
            }
            return;
          }
          onChangeVoice(chosen);
        }}
        disabled={!voiceEnabled}
      >
        {RECITATION_VOICE_OPTIONS.map((opt) => {
          const locked = !personasCanUse && opt.id !== 'Kore';
          return (
            <option key={opt.id} value={opt.id}>
              {opt.label} — {opt.descriptor}
              {locked ? ' (Plus)' : ''}
            </option>
          );
        })}
      </Select>
    </FormField>

    <FormField
      label="Coaching Language"
      htmlFor="recitation-language-select"
      labelTrailing={
        !bilingualCanUse && premiumMembershipEnabled ? (
          <button
            type="button"
            onClick={() => onOpenMembership('ai_recitation_bilingual')}
            className="type-micro font-semibold text-accent hover:underline inline-flex items-center gap-1"
          >
            <Lock className="w-3 h-3" />
            <span>Arabic &amp; Bilingual · Plus</span>
          </button>
        ) : undefined
      }
    >
      <Select
        id="recitation-language-select"
        value={effectiveFeedbackLanguage}
        onChange={(e) => {
          const chosen = e.target.value as RecitationFeedbackLanguage;
          if (!bilingualCanUse && chosen !== 'english') {
            if (premiumMembershipEnabled) {
              onOpenMembership('ai_recitation_bilingual');
            }
            return;
          }
          onChangeLanguage(chosen);
        }}
      >
        {RECITATION_LANGUAGE_OPTIONS.map((opt) => {
          const locked = !bilingualCanUse && opt.id !== 'english';
          return (
            <option key={opt.id} value={opt.id}>
              {opt.label}
              {locked ? ' (Plus)' : ''}
            </option>
          );
        })}
      </Select>
    </FormField>
  </SurfaceCard>
);
