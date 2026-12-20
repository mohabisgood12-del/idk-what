import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import type { Language } from '../../shared/contracts.ts';
import { isSupportedLanguage } from '../lib/i18n.ts';

interface State {
  hasError: boolean;
  message: string;
}

function getSafeLang(): Language {
  try {
    const saved = window.localStorage.getItem('heritagear.lang');
    if (isSupportedLanguage(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || '' };
  }

  componentDidCatch(error: Error) {
    console.error('[HeritageAR] UI error boundary caught:', error);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  private handleHome = () => {
    this.setState({ hasError: false, message: '' });
    window.location.href = '/';
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const t = EXTRA_COPY[getSafeLang()];

    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
        <div className="glass-panel rounded-3xl p-8 max-w-md w-full text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-rose-700" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-semibold text-[#0B1020]">{t.errorTitle}</h1>
            <p className="text-sm text-slate-600 leading-relaxed">{t.errorDesc}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="glass-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.retry}
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="glass-button inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-medium cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              {t.goHome}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
