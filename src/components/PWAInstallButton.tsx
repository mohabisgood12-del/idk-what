import React from 'react';
import { Link } from 'react-router-dom';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
  label?: string;
  className?: string;
}

export function PWAInstallButton({ compact = false, label, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const text = label ?? (isInstalled ? 'APK' : 'APK İndir');

  if (isInstallable && !isInstalled) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          className ||
          (compact
            ? 'glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-2xl cursor-pointer whitespace-nowrap shrink-0'
            : 'glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-2xl cursor-pointer whitespace-nowrap shrink-0')
        }
      >
        <Download className="w-3.5 h-3.5" />
        {text}
      </button>
    );
  }

  return (
    <Link
      to="/app"
      className={
        className ||
        (compact
          ? 'glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0'
          : 'glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-2xl whitespace-nowrap shrink-0')
      }
    >
      <Download className="w-3.5 h-3.5" />
      {text}
    </Link>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 glass-nav text-slate-100 px-3.5 py-2 text-xs font-medium rounded-2xl">
      <WifiOff className="w-3.5 h-3.5 text-sky-400" />
      Çevrimdışı mod
    </div>
  );
}
