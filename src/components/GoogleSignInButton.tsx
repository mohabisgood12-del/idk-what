import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

// Google Identity Services (GIS) is loaded on demand from Google's origin. Only the public
// OAuth "Web client ID" is needed in the browser — it is not a secret. The ID token returned by
// Google is verified server-side at POST /api/v1/auth/google before any session is issued.
const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleCredentialResponse {
  credential?: string;
  select_by?: string;
}

interface GoogleIdentityApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      width?: number;
      logo_alignment?: 'left' | 'center';
    },
  ) => void;
  cancel?: () => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentityApi } };
  }
}

let gisLoader: Promise<void> | null = null;

function loadGisScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisLoader) return gisLoader;
  gisLoader = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => {
      gisLoader = null;
      reject(new Error('Failed to load Google Identity Services'));
    }, { once: true });
    if (!existing) {
      script.src = GIS_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });
  return gisLoader;
}

export function getGoogleClientId(): string | null {
  const raw = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? '';
  return raw.endsWith('.apps.googleusercontent.com') ? raw : null;
}

export function isGoogleSignInConfigured(): boolean {
  return getGoogleClientId() !== null;
}

interface GoogleSignInButtonProps {
  isTr?: boolean;
  onError?: (message: string) => void;
  onBusyChange?: (busy: boolean) => void;
}

export function GoogleSignInButton({ isTr = false, onError, onBusyChange }: GoogleSignInButtonProps) {
  const { setSession, lang } = useApp();
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [serverEnabled, setServerEnabled] = useState(true);
  const clientId = getGoogleClientId();

  useEffect(() => {
    let alive = true;
    api
      .googleAuthStatus()
      .then((res) => {
        if (alive) setServerEnabled(res.enabled);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let alive = true;
    const handleCredential = async (response: GoogleCredentialResponse) => {
      const credential = response.credential;
      if (!credential) {
        onError?.(isTr ? 'Google oturumu açılamadı.' : 'Google sign-in did not return a credential.');
        return;
      }
      onBusyChange?.(true);
      try {
        const res = await api.googleAuth({ idToken: credential });
        setSession(res.user, res.token);
        navigate('/profile');
      } catch (err) {
        onError?.(
          err instanceof Error
            ? err.message
            : isTr
              ? 'Google ile giriş yapılamadı.'
              : 'Google sign-in failed.',
        );
      } finally {
        onBusyChange?.(false);
      }
    };
    loadGisScript()
      .then(() => {
        if (!alive) return;
        const idApi = window.google?.accounts?.id;
        const container = containerRef.current;
        if (!idApi || !container) return;
        idApi.initialize({
          client_id: clientId,
          callback: (response) => void handleCredential(response),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        container.innerHTML = '';
        idApi.renderButton(container, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          width: Math.min(360, Math.max(240, container.clientWidth || 320)),
        });
        setReady(true);
      })
      .catch(() => {
        if (alive) onError?.(isTr ? 'Google giriş servisi yüklenemedi.' : 'Could not load Google sign-in service.');
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, lang]);

  if (!clientId) return null;
  return (
    <div className="space-y-2">
      <div ref={containerRef} className="flex justify-center min-h-[44px]" aria-label="Google Sign-In" />
      {!ready && (
        <p className="text-center text-[11px] text-slate-500">
          {isTr ? 'Google giriş düğmesi yükleniyor…' : 'Loading Google sign-in…'}
        </p>
      )}
      {ready && !serverEnabled && (
        <p className="text-center text-[11px] text-amber-700">
          {isTr
            ? 'Sunucuda GOOGLE_CLIENT_ID tanımlı değil; giriş tamamlanamaz.'
            : 'Server has no GOOGLE_CLIENT_ID configured; sign-in will not complete yet.'}
        </p>
      )}
    </div>
  );
}
