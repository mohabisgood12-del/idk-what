import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { LANGUAGES, type Language, type UserDTO } from '../../shared/contracts.ts';
import { api, setAuthToken } from '../lib/api.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface AppContextValue {
  user: UserDTO | null;
  loadingAuth: boolean;
  adminClaimed: boolean;
  lang: Language;
  setLang: (l: Language) => void;
  setSession: (user: UserDTO, token: string) => void;
  refreshUser: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  logout: () => Promise<void>;
  bookmarkedIds: Set<string>;
  toggleBookmark: (locationId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function isValidLang(value: string | null): value is Language {
  return Boolean(value && (LANGUAGES as readonly string[]).includes(value));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('heritagear_lang');
      if (isValidLang(saved)) return saved;
      const browserLang = navigator.language?.slice(0, 2).toLowerCase();
      if (isValidLang(browserLang)) return browserLang;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());

  const setLang = useCallback((next: Language) => {
    if (!isValidLang(next)) return;
    setLangState(next);
    try {
      localStorage.setItem('heritagear_lang', next);
    } catch {
      // ignore storage errors
    }
    document.documentElement.lang = next;
    document.documentElement.dir = UI_COPY[next].dir;
    document.title = `HeritageAR — ${UI_COPY[next].brandSubtitle}`;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = UI_COPY[lang].dir;
    document.title = `HeritageAR — ${UI_COPY[lang].brandSubtitle}`;
  }, [lang]);

  const loadBookmarks = useCallback(async () => {
    try {
      const res = await api.listBookmarks(lang);
      setBookmarkedIds(new Set(res.bookmarks.map((b) => b.location.id)));
    } catch {
      setBookmarkedIds(new Set());
    }
  }, [lang]);

  const refreshBootstrap = useCallback(async () => {
    try {
      const bs = await api.bootstrapStatus();
      setAdminClaimed(bs.adminClaimed);
    } catch {
      // ignore transient
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      await loadBookmarks();
    } catch {
      setUser(null);
      setBookmarkedIds(new Set());
    }
  }, [loadBookmarks]);

  useEffect(() => {
    (async () => {
      await refreshBootstrap();
      await refreshUser();
      setLoadingAuth(false);
    })();
  }, [refreshBootstrap, refreshUser]);

  const setSession = useCallback(
    (nextUser: UserDTO, token: string) => {
      setAuthToken(token);
      setUser(nextUser);
      loadBookmarks();
      refreshBootstrap();
    },
    [loadBookmarks, refreshBootstrap],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuthToken(null);
      setUser(null);
      setBookmarkedIds(new Set());
    }
  }, []);

  const toggleBookmark = useCallback(
    async (locationId: string) => {
      if (!user) throw new Error('Sign in required');
      if (bookmarkedIds.has(locationId)) {
        await api.removeBookmark(locationId);
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.delete(locationId);
          return next;
        });
      } else {
        await api.addBookmark(locationId);
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.add(locationId);
          return next;
        });
      }
    },
    [user, bookmarkedIds],
  );

  return (
    <AppContext.Provider
      value={{
        user,
        loadingAuth,
        adminClaimed,
        lang,
        setLang,
        setSession,
        refreshUser,
        refreshBootstrap,
        logout,
        bookmarkedIds,
        toggleBookmark,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
