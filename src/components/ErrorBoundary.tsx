import React from 'react';
import { reportWebError } from '../services/firebaseTelemetry';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = 'An unexpected issue interrupted this view. Your saved offline data is safe.';
    try {
      const parsed = JSON.parse(error.message) as { operationType?: string };
      if (parsed.operationType) {
        displayMsg =
          'Cloud sync encountered a temporary connection or permission issue. Your saved data on this device is safe — reload to continue.';
      }
    } catch {
      // Keep plain-language fallback without leaking internal stack or payload details
    }
    return { hasError: true, message: displayMsg };
  }

  componentDidCatch(error: Error) {
    console.error('[Nimat Boundary]:', error);
    void reportWebError({
      source: 'error_boundary',
      error,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh flex items-center justify-center bg-canvas p-6">
          <div className="max-w-md w-full rounded-[var(--ds-radius-card)] bg-surface border border-hairline p-8 text-center">
            <h2 className="type-heading font-semibold text-ink">
              Something paused unexpectedly
            </h2>
            <p className="mt-3 text-sm text-ink-muted leading-relaxed">
              {this.state.message}
            </p>
            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[var(--ds-radius-control)] border border-hairline-strong bg-canvas text-ink text-sm font-medium hover:border-accent/45 transition-colors"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-[var(--ds-radius-control)] bg-accent text-accent-ink text-sm font-medium hover:opacity-92 transition-opacity"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
