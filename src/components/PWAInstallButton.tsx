import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import { api } from '../lib/api.ts';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'default' | 'menu';
  label?: string;
  className?: string;
}

function getEnvApkUrl(): string | null {
  const raw = (import.meta.env.VITE_APK_DOWNLOAD_URL as string | undefined)?.trim() ?? '';
  if (raw && (/^https:\/\//i.test(raw) || (raw.startsWith('/') && !raw.startsWith('//')))) {
    return raw;
  }
  return null;
}

function triggerApkDownload(url: string, fileName = 'HeritageAR.apk') {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function PWAInstallButton({
  compact = false,
  variant = 'default',
  label,
  className = '',
}: PWAInstallButtonProps) {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const extra = EXTRA_COPY[lang];
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [apkUrl, setApkUrl] = useState<string | null>(() => getEnvApkUrl());
  const [apkFileName, setApkFileName] = useState<string>('HeritageAR.apk');
  const [guideOpen, setGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (getEnvApkUrl()) return;
    let alive = true;
    api
      .apkStatus()
      .then((res) => {
        if (!alive) return;
        if (res.available && res.downloadUrl) {
          setApkUrl(res.downloadUrl);
          setApkFileName(res.fileName || 'HeritageAR.apk');
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const buttonText =
    label ??
    (apkUrl
      ? isTr
        ? 'Android APK İndir'
        : 'Download Android APK'
      : isInstalled
        ? extra.installed
        : isAndroid || variant === 'menu'
          ? extra.installAndroid
          : extra.installApp);

  const handleClick = async () => {
    if (apkUrl) {
      triggerApkDownload(apkUrl, apkFileName);
      return;
    }
    if (isInstalled) return;
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const btnClasses =
    className ||
    (variant === 'menu'
      ? `inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          !apkUrl && isInstalled
            ? 'bg-emerald-500/18 text-emerald-800 dark:text-emerald-300 border border-emerald-400/30 cursor-default'
            : 'bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] shadow-md'
        }`
      : compact
        ? 'inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-full bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] cursor-pointer whitespace-nowrap shrink-0'
        : 'inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold rounded-full bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] shadow-md cursor-pointer whitespace-nowrap shrink-0');

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={!apkUrl && isInstalled}
        className={btnClasses}
      >
        {!apkUrl && isInstalled ? (
          <Check className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{buttonText}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="glass-nav rounded-[28px] max-w-md w-full p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[#9A6324]/15 dark:bg-[#E2B46A]/18 border border-[#9A6324]/25 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#9A6324] dark:text-[#E2B46A]" />
                </div>
                <div className="min-w-0">
                  <h2 id="pwa-install-title" className="font-display text-base font-semibold text-[#111318] dark:text-[#F5F3EF]">
                    {extra.installModalTitle}
                  </h2>
                  <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 leading-relaxed">
                    {extra.installModalDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-9 h-9 rounded-full bg-stone-900/[0.06] dark:bg-white/10 hover:bg-stone-900/[0.12] text-stone-600 dark:text-stone-200 inline-flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {!apkUrl && (
                <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  {isTr
                    ? 'Bu projede henüz imzalı bir .apk dosyası ekli değil. Gerçek APK dosyasını public/downloads/HeritageAR.apk konumuna eklediğinizde veya APK_DOWNLOAD_URL tanımladığınızda bu buton otomatik olarak APK indirir.'
                    : 'No signed .apk file is attached yet. Once you place HeritageAR.apk in public/downloads/ or set APK_DOWNLOAD_URL, this button automatically downloads the APK directly.'}
                </div>
              )}

              <div className="p-4 rounded-2xl bg-stone-900/[0.05] dark:bg-white/[0.06] border border-stone-900/10 dark:border-white/12 space-y-2">
                <p className="text-xs font-semibold text-[#9A6324] dark:text-[#E2B46A]">{extra.installAndroidHeading}</p>
                <ol className="space-y-1.5 text-xs text-stone-800 dark:text-stone-200 list-decimal list-inside leading-relaxed">
                  {extra.installAndroidSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              {(isIOS || !isAndroid) && (
                <div className="p-4 rounded-2xl bg-stone-900/[0.05] dark:bg-white/[0.06] border border-stone-900/10 dark:border-white/12 space-y-2">
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-200">{extra.installIosHeading}</p>
                  <ol className="space-y-1.5 text-xs text-stone-600 dark:text-stone-300 list-decimal list-inside leading-relaxed">
                    {extra.installIosSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              <p className="text-[11px] text-stone-500 dark:text-stone-400">{extra.installDesktopHint}</p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="glass-button inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? extra.copied : extra.copyLink}</span>
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="min-h-[40px] px-5 py-2 rounded-full bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] text-xs font-semibold cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const { lang } = useApp();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-20 md:bottom-5 start-4 z-50 flex items-center gap-2 glass-nav text-[#111318] dark:text-[#F5F3EF] px-3.5 py-2 text-xs font-medium rounded-full">
      <WifiOff className="w-3.5 h-3.5 text-[#9A6324] dark:text-[#E2B46A]" />
      {EXTRA_COPY[lang].offlineMode}
    </div>
  );
}
