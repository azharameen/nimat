import React, { useMemo, useState } from 'react';
import {
  getTajweedCssVar,
  parseTajweedMarkup,
  TAJWEED_LEGEND,
  type TajweedToken,
} from '../../services/quranTextParser';
import { Collapsible, Tooltip } from '../ui';

export const TajweedWordTokens: React.FC<{
  tokens: TajweedToken[];
  interactiveTooltips?: boolean;
}> = ({ tokens, interactiveTooltips = false }) => (
  <>
    {tokens.map((token, idx) => {
      const color = getTajweedCssVar(token.category);
      if (!color) {
        return <React.Fragment key={idx}>{token.text}</React.Fragment>;
      }
      if (!interactiveTooltips || !token.ruleLabel) {
        return (
          <span key={idx} style={{ color }}>
            {token.text}
          </span>
        );
      }
      return (
        <Tooltip key={idx} content={token.ruleLabel} className="inline">
          <span style={{ color }}>{token.text}</span>
        </Tooltip>
      );
    })}
  </>
);

export const TajweedText: React.FC<{
  tajweedHtml?: string;
  fallbackText: string;
}> = ({ tajweedHtml, fallbackText }) => {
  const tokens = useMemo(
    () => (tajweedHtml ? parseTajweedMarkup(tajweedHtml) : []),
    [tajweedHtml],
  );

  if (!tajweedHtml || tokens.length === 0) {
    return <>{fallbackText}</>;
  }

  return (
    <>
      {tokens.map((token, idx) => {
        const color = getTajweedCssVar(token.category);
        if (!color) {
          return <React.Fragment key={idx}>{token.text}</React.Fragment>;
        }
        return (
          <Tooltip key={idx} content={token.ruleLabel} className="inline">
            <span style={{ color }}>{token.text}</span>
          </Tooltip>
        );
      })}
    </>
  );
};

export const TajweedLegendBar: React.FC = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-[var(--ds-radius-control)] bg-surface border border-hairline px-3.5 py-2.5">
      <Collapsible
        open={expanded}
        onOpenChange={setExpanded}
        triggerClassName="min-h-[44px] sm:min-h-[36px] py-0.5"
        contentClassName="mt-3 pt-3 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs"
        trigger={
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="flex items-center flex-wrap gap-x-4 gap-y-1.5 text-xs">
              <span className="font-semibold text-ink">Tajweed Color Key</span>
              {TAJWEED_LEGEND.map((item) => (
                <span
                  key={item.category}
                  className="inline-flex items-center gap-1.5 font-medium"
                  style={{ color: item.cssVar }}
                >
                  <span
                    className="w-2.5 h-[3px] rounded-xs shrink-0"
                    style={{ backgroundColor: item.cssVar }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
            <span className="text-xs text-ink-muted shrink-0">
              {expanded ? 'Hide guide' : 'Rules'}
            </span>
          </div>
        }
      >
        {TAJWEED_LEGEND.map((item) => (
          <div key={item.category} className="space-y-0.5">
            <p className="font-semibold flex items-center gap-2" style={{ color: item.cssVar }}>
              <span>{item.label}</span>
              <span dir="rtl" className="font-uthmani text-sm font-normal">
                {item.arabicLabel}
              </span>
            </p>
            <p className="text-ink-muted leading-relaxed">{item.description}</p>
          </div>
        ))}
      </Collapsible>
    </div>
  );
};
