import React from 'react';
import { CheckCircle, Lock, Pause, SpeakerHigh } from '@phosphor-icons/react';
import type {
  RecitationFeedbackResult,
  RecitationPracticeTarget,
  RecitationVoiceName,
} from '../../types/app';
import { Button, StatTile, SurfaceCard } from '../ui';

interface RecitationFeedbackReportProps {
  target: RecitationPracticeTarget;
  feedback: RecitationFeedbackResult;
  effectiveVoiceName: RecitationVoiceName;
  effectiveVoiceOn: boolean;
  voiceEnabled: boolean;
  voiceCanUse: boolean;
  isPlayingTeacherVoice: boolean;
  synthesizingVoice: boolean;
  teacherAudioBase64: string | null;
  voiceNotice: string | null;
  captionsEnabled: boolean;
  onToggleTeacherVoicePlayback: () => void;
}

export const RecitationFeedbackReport: React.FC<RecitationFeedbackReportProps> = ({
  target,
  feedback,
  effectiveVoiceName,
  effectiveVoiceOn,
  voiceEnabled,
  voiceCanUse,
  isPlayingTeacherVoice,
  synthesizingVoice,
  teacherAudioBase64,
  voiceNotice,
  captionsEnabled,
  onToggleTeacherVoicePlayback,
}) => (
  <div className="space-y-4 animate-fade-in">
    {/* Score Strip */}
    <SurfaceCard padding="none" className="overflow-hidden">
      <div className="px-5 py-3.5 border-b border-hairline flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-accent" weight="fill" />
          <span className="text-sm font-semibold text-ink">{feedback.verdict}</span>
        </div>
        <span className="text-xs text-ink-muted tabular-nums">
          Overall {feedback.overallScore}%
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-hairline">
        {[
          { label: 'Overall', value: feedback.overallScore },
          {
            label: target.kind === 'quran' ? 'Tajweed' : 'Harakat',
            value: feedback.tajweedScore,
          },
          { label: 'Makharij', value: feedback.makharijScore },
          { label: 'Fluency', value: feedback.fluencyScore },
        ].map((metric) => (
          <StatTile
            key={metric.label}
            label={metric.label}
            align="center"
            value={
              <>
                {metric.value}
                <span className="text-xs font-normal text-ink-muted">%</span>
              </>
            }
            className="px-4 py-3.5"
          />
        ))}
      </div>
    </SurfaceCard>

    {/* Spoken Teacher Voice + Captions Card */}
    <SurfaceCard padding="md" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-accent">Personal Teacher Feedback</p>
          <p className="text-xs text-ink-muted mt-0.5">
            Voice: {effectiveVoiceName} · {effectiveVoiceOn ? 'Audio enabled' : 'Audio muted'}
          </p>
        </div>

        {voiceEnabled && (
          <Button
            variant={isPlayingTeacherVoice ? 'primary' : 'secondary'}
            size="sm"
            disabled={synthesizingVoice}
            onClick={onToggleTeacherVoicePlayback}
          >
            {isPlayingTeacherVoice ? (
              <>
                <Pause className="w-3.5 h-3.5" weight="fill" />
                <span>Pause Teacher</span>
              </>
            ) : (
              <>
                {!voiceCanUse && !teacherAudioBase64 ? (
                  <Lock className="w-3.5 h-3.5 text-accent" />
                ) : (
                  <SpeakerHigh className="w-3.5 h-3.5" weight="fill" />
                )}
                <span>
                  {synthesizingVoice
                    ? 'Preparing Voice…'
                    : teacherAudioBase64
                      ? 'Play Voice Feedback'
                      : !voiceCanUse
                        ? 'Unlock Voice Feedback'
                        : 'Speak Feedback'}
                </span>
              </>
            )}
          </Button>
        )}
      </div>

      {voiceNotice && <p className="text-xs text-ink-muted">{voiceNotice}</p>}

      {captionsEnabled ? (
        <div className="space-y-3 pt-1">
          <p className="text-sm elder-body text-ink leading-relaxed">
            {feedback.spokenFeedbackScript || feedback.encouragement}
          </p>

          {feedback.heardTranscript && (
            <div className="pt-3 border-t border-hairline">
              <p className="type-micro font-semibold mb-1">
                What the Teacher Heard
              </p>
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic elder-arabic text-xl text-ink text-right leading-[1.9]"
              >
                {feedback.heardTranscript}
              </p>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-ink-muted italic">
          Written captions are hidden. Toggle &ldquo;Captions On&rdquo; above to read the
          teacher&apos;s transcript.
        </p>
      )}
    </SurfaceCard>

    {/* Specific Word Corrections */}
    {feedback.corrections.length > 0 && (
      <SurfaceCard padding="none" className="overflow-hidden">
        <div className="px-5 py-3 border-b border-hairline">
          <p className="text-xs font-semibold text-ink-muted">
            Focus Points ({feedback.corrections.length})
          </p>
        </div>
        <div className="divide-y divide-hairline">
          {feedback.corrections.map((item, idx) => (
            <div key={`${item.word}_${idx}`} className="px-5 py-4 space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span
                  dir="rtl"
                  lang="ar"
                  className="font-arabic elder-arabic text-2xl text-ink leading-relaxed"
                >
                  {item.word}
                </span>
                <span className="type-micro font-semibold text-accent">{item.category}</span>
              </div>
              <p className="text-xs sm:text-sm elder-body text-ink leading-relaxed">
                {item.issue}
              </p>
              <p className="text-xs elder-body text-ink-muted leading-relaxed">
                <strong className="text-ink font-medium">How to practice:</strong> {item.tip}
              </p>
            </div>
          ))}
        </div>
      </SurfaceCard>
    )}

    {/* Next Practice Drill */}
    {feedback.nextPracticeDrill && (
      <SurfaceCard tone="subtle" padding="sm" className="space-y-1">
        <p className="text-xs font-semibold text-ink-muted">Recommended Next Drill</p>
        <p className="text-xs sm:text-sm elder-body text-ink leading-relaxed">
          {feedback.nextPracticeDrill}
        </p>
      </SurfaceCard>
    )}
  </div>
);
