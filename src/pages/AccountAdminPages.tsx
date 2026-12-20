import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, ExternalLink, LogOut, Shield, Trash2 } from 'lucide-react';
import {
  ADMIN_ROLES,
  CAMERA_CATEGORIES,
  CAMERA_STREAM_TYPES,
  LOCATION_CATEGORIES,
  ROLES,
  SUBMISSION_TYPES,
  type AchievementDTO,
  type ArExperienceDTO,
  type ArModelDTO,
  type AuditLogDTO,
  type CameraDTO,
  type LocationSummaryDTO,
  type NotificationDTO,
  type Role,
  type SubmissionDTO,
  type UserDTO,
} from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { GoogleSignInButton, isGoogleSignInConfigured } from '../components/GoogleSignInButton.tsx';
import { useApp } from '../context/AuthContext.tsx';
import { formatStatusLabel } from '../lib/i18n.ts';

// ===== AUTH PAGE (Sign in / Register / First-Run Admin Claim / Forgot & Reset Password) =====
export function AuthPage() {
  const { setSession, adminClaimed, user, lang } = useApp();
  const isTr = lang === 'tr';
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register' | 'bootstrap' | 'forgot' | 'reset'>(
    'login',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [devMails, setDevMails] = useState<{ id: string; to: string; resetToken: string; createdAt: string }[]>([]);

  useEffect(() => {
    if (user) navigate('/profile');
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        setSession(res.user, res.token);
        navigate('/profile');
      } else if (mode === 'register') {
        const res = await api.register({ email, password, displayName: displayName || undefined });
        setSession(res.user, res.token);
        navigate('/profile');
      } else if (mode === 'bootstrap') {
        const res = await api.adminBootstrap({ email, password, displayName: displayName || 'Lead Curator' });
        setSession(res.user, res.token);
        navigate('/admin');
      } else if (mode === 'forgot') {
        const res = await api.forgotPassword(email);
        setMessage(res.message);
        try {
          const inbox = await api.devInbox(email);
          setDevMails(inbox.messages);
        } catch {
          // hidden in production
        }
      } else if (mode === 'reset') {
        await api.resetPassword({ token: resetToken, newPassword: password });
        setMessage(isTr ? 'Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.' : 'Password updated. Please sign in with your new password.');
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : (isTr ? 'İşlem başarısız oldu.' : 'Request failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="glass-panel rounded-[2rem] p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#1D4ED8]">
            HeritageAR · {isTr ? 'Araştırmacı Hesabı' : 'Researcher Account'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020]">
            {mode === 'login' && (isTr ? 'Giriş Yap' : 'Sign in to HeritageAR')}
            {mode === 'register' && (isTr ? 'Yeni Hesap Oluştur' : 'Create a researcher account')}
            {mode === 'bootstrap' && (isTr ? 'İlk Yönetici Kurulumu' : 'Claim initial administrator')}
            {mode === 'forgot' && (isTr ? 'Şifre Kurtarma' : 'Password recovery')}
            {mode === 'reset' && (isTr ? 'Yeni Şifre Belirle' : 'Set a new password')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {isTr
              ? 'Oturumlar sunucuda doğrulanır ve güvenlik için yalnızca açık sekme belleğinde tutulur.'
              : 'Sessions are verified server-side and held only in memory for this browser tab.'}
          </p>
        </div>

      {!adminClaimed && mode !== 'bootstrap' && (
        <div className="border border-sky-400/40 bg-sky-500/10 rounded-2xl p-4 text-xs text-[#0B1020] flex items-center justify-between gap-4">
          <span>{isTr ? 'Henüz yönetici hesabı kurulmadı. Tek seferlik ilk kurulumu tamamlayabilirsiniz.' : 'No administrator account is configured yet. Claim the one-time Super Admin setup.'}</span>
          <button
            type="button"
            onClick={() => setMode('bootstrap')}
            className="font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isTr ? 'Kurulum' : 'Setup admin'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900/[0.05] border border-slate-200/85 rounded-2xl">
        {(
          [
            ['login', isTr ? 'Giriş Yap' : 'Sign in'],
            ['register', isTr ? 'Kayıt Ol' : 'Register'],
            ['forgot', isTr ? 'Sıfırla' : 'Reset'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setMode(k);
              setError(null);
              setMessage(null);
            }}
            className={`px-3 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
              mode === k || (k === 'forgot' && mode === 'reset')
                ? 'bg-white text-[#0B1220] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1020]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {(mode === 'register' || mode === 'bootstrap') && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              {isTr ? 'Görünen ad' : 'Display name'}
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={isTr ? 'örn. Leyla Demir' : 'e.g. Leyla Demir'}
              className="w-full h-11 px-3.5 text-sm rounded-2xl glass-input placeholder:text-slate-500"
            />
          </div>
        )}

        {mode !== 'reset' && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              {isTr ? 'E-posta adresi' : 'Email address'}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ornek@eposta.com"
              className="w-full h-11 px-3.5 text-sm rounded-2xl glass-input placeholder:text-slate-500"
            />
          </div>
        )}

        {mode === 'reset' && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              {isTr ? 'Sıfırlama kodu' : 'Reset token'}
            </label>
            <input
              type="text"
              required
              value={resetToken}
              onChange={(e) => setResetToken(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono rounded-2xl glass-input placeholder:text-slate-500"
            />
          </div>
        )}

        {mode !== 'forgot' && (
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              {isTr ? 'Şifre' : 'Password'} {mode !== 'login' ? (isTr ? '(en az 10 karakter)' : '(min 10 characters)') : ''}
            </label>
            <input
              type="password"
              required
              minLength={mode === 'login' ? 1 : 10}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 px-3.5 text-sm rounded-2xl glass-input placeholder:text-slate-500"
            />
          </div>
        )}

        {error && <p className="text-xs text-rose-700 bg-rose-500/10 border border-rose-400/25 rounded-2xl px-3.5 py-2.5">{error}</p>}
        {message && <p className="text-xs text-emerald-700 bg-emerald-500/10 border border-emerald-400/25 rounded-2xl px-3.5 py-2.5">{message}</p>}

        <button
          type="submit"
          disabled={busy || googleBusy}
          className="w-full h-11 text-sm font-semibold glass-button-primary rounded-2xl disabled:opacity-50 cursor-pointer"
        >
          {busy
            ? (isTr ? 'İşleniyor…' : 'Working…')
            : mode === 'login'
              ? (isTr ? 'Giriş Yap' : 'Sign in')
              : mode === 'register'
                ? (isTr ? 'Hesap Oluştur' : 'Create account')
                : mode === 'bootstrap'
                  ? (isTr ? 'Yönetici Kurulumunu Tamamla' : 'Claim Super Admin')
                  : mode === 'forgot'
                    ? (isTr ? 'Sıfırlama Kodu Oluştur' : 'Queue reset token')
                    : (isTr ? 'Şifreyi Güncelle' : 'Update password')}
        </button>
      </form>

      {(mode === 'login' || mode === 'register') && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-300/70" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              {isTr ? 'veya' : 'or'}
            </span>
            <span className="h-px flex-1 bg-slate-300/70" />
          </div>
          {googleBusy && (
            <p className="text-xs text-sky-700 bg-sky-500/10 border border-sky-400/25 rounded-2xl px-3.5 py-2.5">
              {isTr ? 'Google hesabı doğrulanıyor…' : 'Verifying your Google account…'}
            </p>
          )}
          <GoogleSignInButton isTr={isTr} onError={setError} onBusyChange={setGoogleBusy} />
          {!isGoogleSignInConfigured() && (
            <p className="text-center text-[11px] text-slate-500 leading-relaxed">
              {isTr
                ? 'Google ile giriş, VITE_GOOGLE_CLIENT_ID ayarlandığında burada görünür.'
                : 'Google Sign-In appears here once VITE_GOOGLE_CLIENT_ID is configured.'}
            </p>
          )}
        </div>
      )}
      </div>

      {devMails.length > 0 && (
        <div className="glass-card rounded-3xl p-4 space-y-2 text-xs">
          <p className="font-semibold text-[#0B1020]">
            {isTr ? 'Yerel önizleme sıfırlama kutusu (yalnızca geliştirme ortamı)' : 'Local preview capture inbox (non-production only)'}
          </p>
          {devMails.map((m) => (
            <div key={m.id} className="pt-2 border-t border-slate-200/85 flex items-center justify-between gap-2">
              <span className="font-mono truncate text-slate-600">{m.resetToken}</span>
              <button
                type="button"
                onClick={() => {
                  setResetToken(m.resetToken);
                  setMode('reset');
                }}
                className="text-[#1D4ED8] font-semibold hover:underline shrink-0 cursor-pointer"
              >
                {isTr ? 'Kodu kullan' : 'Use token'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ===== PROFILE PAGE (Bookmarks, Achievements, Notifications read-all, Export JSON, Audited Delete) =====
export function ProfilePage() {
  const { user, logout, lang } = useApp();
  const navigate = useNavigate();
  const [bookmarks, setBookmarks] = useState<{ id: string; location: LocationSummaryDTO }[]>([]);
  const [achievements, setAchievements] = useState<AchievementDTO[]>([]);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionDTO[]>([]);
  const [delPassword, setDelPassword] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      navigate('/auth');
      return;
    }
    Promise.all([
      api.listBookmarks(lang),
      api.listAchievements(),
      api.listNotifications(),
      api.mySubmissions(),
    ]).then(([b, a, n, s]) => {
      setBookmarks(b.bookmarks);
      setAchievements(a.achievements);
      setNotifications(n.notifications);
      setSubmissions(s.submissions);
    });
  }, [user, lang, navigate]);

  if (!user) return null;

  const isAdmin = (ADMIN_ROLES as readonly string[]).includes(user.role);

  const handleExport = async () => {
    const data = await api.exportMyData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'heritage-ar-data-export.json';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Exported personal dossier JSON.');
  };

  const handleReadAll = async () => {
    await api.readAllNotifications();
    const res = await api.listNotifications();
    setNotifications(res.notifications);
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.deleteAccount(delPassword);
      await logout();
      navigate('/');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Deletion failed.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/85 pb-6">
        <div>
          <p className="text-xs font-mono text-slate-500">{formatStatusLabel(user.role)} · {user.email}</p>
          <h1 className="font-display text-4xl font-semibold text-[#0B1020] mt-1">{user.displayName}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900/[0.05] text-[#FFFFFF] rounded-xl hover:bg-sky-500/80"
            >
              <Shield className="w-3.5 h-3.5" /> Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold glass-button rounded-2xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {lang === 'tr' ? 'Verilerimi indir' : 'Export my data'}
          </button>
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold glass-button rounded-2xl cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> {lang === 'tr' ? 'Çıkış Yap' : 'Sign out'}
          </button>
        </div>
      </div>

      {feedback && <p className="text-xs text-[#1D4ED8]">{feedback}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0B1020]">Saved Dossiers ({bookmarks.length})</h2>
          {bookmarks.length === 0 ? (
            <p className="text-sm text-slate-600">No monuments bookmarked yet.</p>
          ) : (
            <div className="divide-y divide-slate-200/80">
              {bookmarks.map((b) => (
                <Link
                  key={b.id}
                  to={`/locations/${b.location.slug}`}
                  className="py-2.5 flex justify-between items-baseline text-sm hover:text-[#1D4ED8]"
                >
                  <span className="font-medium">{b.location.localizedName}</span>
                  <span className="text-xs text-slate-500">{b.location.city}</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#0B1020]">Notifications</h2>
            {notifications.some((n) => !n.readAt) && (
              <button
                type="button"
                onClick={handleReadAll}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-600">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-slate-200/80 max-h-60 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="py-2.5 space-y-0.5">
                  <p className={`text-sm ${n.readAt ? 'text-slate-600' : 'font-semibold text-[#0B1020]'}`}>
                    {n.title}
                  </p>
                  <p className="text-xs text-slate-500">{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0B1020]">Achievements</h2>
          <div className="divide-y divide-slate-200/80">
            {achievements.map((a) => (
              <div key={a.id} className="py-2.5 flex justify-between gap-4">
                <div>
                  <p className={`text-sm font-medium ${a.earned ? 'text-[#0B1020]' : 'text-slate-500'}`}>{a.title}</p>
                  <p className="text-xs text-slate-500">{a.criteria}</p>
                </div>
                <span className="text-xs font-semibold shrink-0 text-slate-600">
                  {a.earned ? 'Earned' : 'Locked'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#0B1020]">My Submissions ({submissions.length})</h2>
            <Link to="/submit" className="text-xs font-semibold text-[#1D4ED8] hover:underline">New entry</Link>
          </div>
          {submissions.length === 0 ? (
            <p className="text-sm text-slate-600">No community submissions yet.</p>
          ) : (
            <div className="divide-y divide-slate-200/80">
              {submissions.map((s) => (
                <div key={s.id} className="py-2.5 space-y-0.5">
                  <div className="flex justify-between gap-3">
                    <p className="text-sm font-medium text-[#0B1020]">{s.title}</p>
                    <span className="text-xs text-slate-600">{formatStatusLabel(s.status)}</span>
                  </div>
                  {s.reviewNotes && <p className="text-xs text-slate-500">{s.reviewNotes}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="bg-white/[0.06] backdrop-blur-xl border border-[#991B1B]/30 rounded-xl p-6 space-y-3 max-w-xl">
        <h2 className="font-display text-2xl font-semibold text-red-200">Delete Account</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Account deletion is permanent, hard-deletes your personal records, and records an anonymized audit log entry.
        </p>
        <form onSubmit={handleDeleteAccount} className="flex gap-2">
          <input
            type="password"
            required
            placeholder="Confirm current password"
            value={delPassword}
            onChange={(e) => setDelPassword(e.target.value)}
            className="flex-1 h-10 px-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 h-10 bg-[#991B1B] text-[#0B1020] text-xs font-semibold rounded-xl hover:bg-[#7F1D1D] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </form>
      </section>
    </div>
  );
}

// ===== COMMUNITY SUBMISSION PAGE =====
export function SubmitPage() {
  const { user, lang } = useApp();
  const navigate = useNavigate();
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [locationId, setLocationId] = useState('');
  const [type, setType] = useState<string>(SUBMISSION_TYPES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listLocations({ lang }).then((r) => setLocations(r.items));
  }, [lang]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-4">
        <h1 className="font-display text-4xl font-semibold text-[#0B1020]">Contribute a sourced note</h1>
        <p className="text-sm text-slate-600">Please sign in before submitting historical corrections or source references.</p>
        <button
          type="button"
          onClick={() => navigate('/auth')}
          className="px-5 py-2.5 bg-slate-900/[0.05] text-[#FFFFFF] text-sm font-semibold rounded-xl cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    try {
      await api.createSubmission({
        locationId: locationId || null,
        type,
        title,
        description,
        sourceName,
        sourceUrl,
        rightsConfirmed: true,
      });
      setStatus('Submitted successfully. Your contribution is held as PENDING for moderator review.');
      setTitle('');
      setDescription('');
      setSourceName('');
      setSourceUrl('');
      setRightsConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 space-y-6">
      <div className="border-b border-slate-200/85 pb-4 space-y-1">
        <h1 className="font-display text-4xl font-semibold text-[#0B1020]">Submit Historical Contribution</h1>
        <p className="text-sm text-slate-600">
          Submissions are never published automatically. Approved entries may be promoted to draft claims or timeline events by editors.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Related monument</label>
            <select
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.06] backdrop-blur-xl text-[#0B1020] placeholder:text-slate-500"
            >
              <option value="">General / unlinked</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.localizedName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Submission type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.06] backdrop-blur-xl text-[#0B1020] placeholder:text-slate-500"
            >
              {SUBMISSION_TYPES.map((t) => (
                <option key={t} value={t}>{formatStatusLabel(t)}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
          <input
            type="text"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full h-10 px-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
          <textarea
            required
            minLength={10}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full p-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Source title / publisher</label>
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Source URL (optional)</label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-10 px-3 text-sm border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-slate-800">
          <input
            type="checkbox"
            required
            checked={rightsConfirmed}
            onChange={(e) => setRightsConfirmed(e.target.checked)}
            className="mt-0.5"
          />
          I confirm that I hold the rights to share this text and that any referenced external sources are cited accurately.
        </label>

        {error && <p className="text-xs text-rose-700">{error}</p>}
        {status && <p className="text-xs text-emerald-700">{status}</p>}

        <button
          type="submit"
          className="px-5 py-2.5 bg-slate-900/[0.05] text-[#FFFFFF] text-sm font-semibold rounded-xl hover:bg-sky-500/80 cursor-pointer"
        >
          Submit for review
        </button>
      </form>
    </div>
  );
}

// ===== PRIVACY PAGE =====
export function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-6">
      <h1 className="font-display text-4xl font-semibold text-[#0B1020]">Privacy &amp; Data Handling</h1>
      <div className="space-y-4 text-sm text-slate-800 leading-relaxed">
        <p>
          HeritageAR stores only the minimum data needed for authentication, reading lists, route progress, quiz scores, and moderated contributions. No advertising identifiers, analytics trackers, or third-party session replays are integrated.
        </p>
        <p>
          <strong>Location coordinates:</strong> Browser geolocation is requested only when you click “Near me” on the map and is never stored on the server.
        </p>
        <p>
          <strong>Passwords &amp; sessions:</strong> Passwords are hashed with scrypt using unique salts. Session tokens are hashed with SHA-256 on the server and held in browser memory inside the app.
        </p>
        <p>
          <strong>Self-service controls:</strong> Signed-in users can download a complete JSON copy of their account data or permanently delete their account (recording an anonymized audit event) from the Profile page.
        </p>
      </div>
    </div>
  );
}

// ===== FULL ADMIN CONSOLE (Cameras, AR Models/Experiences, Locations, Submissions + Promote, Audits, Users) =====
export function AdminPage() {
  const { user } = useApp();
  const [tab, setTab] = useState<'overview' | 'cameras' | 'locations' | 'ar' | 'submissions' | 'audits' | 'users'>('overview');
  const [stats, setStats] = useState<Record<string, number>>({});
  const [cameras, setCameras] = useState<(CameraDTO & { active: boolean; verificationNotes: string; verifiedBy: string | null })[]>([]);
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [models, setModels] = useState<ArModelDTO[]>([]);
  const [experiences, setExperiences] = useState<ArExperienceDTO[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionDTO[]>([]);
  const [audits, setAudits] = useState<AuditLogDTO[]>([]);
  const [auditFilter, setAuditFilter] = useState('');
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Camera create form
  const [camName, setCamName] = useState('');
  const [camPublisher, setCamPublisher] = useState('');
  const [camUrl, setCamUrl] = useState('');
  const [camLat, setCamLat] = useState('41.01');
  const [camLng, setCamLng] = useState('28.97');
  const [camCat, setCamCat] = useState<string>(CAMERA_CATEGORIES[0]);

  // Location create form
  const [locSlug, setLocSlug] = useState('');
  const [locName, setLocName] = useState('');
  const [locCity, setLocCity] = useState('Istanbul');
  const [locCat, setLocCat] = useState<string>(LOCATION_CATEGORIES[0]);
  const [locDesc, setLocDesc] = useState('');

  // AR create form
  const [arTitle, setArTitle] = useState('');
  const [arCreator, setArCreator] = useState('');
  const [arPeriod, setArPeriod] = useState('Ottoman');
  const [arLicense, setArLicense] = useState('CC BY 4.0');
  const [arLocId, setArLocId] = useState('loc-hagia-sophia');

  const isAllowed = user && (ADMIN_ROLES as readonly string[]).includes(user.role);

  const loadAll = async () => {
    if (!isAllowed) return;
    const [st, cams, locs, ar, subs, aud] = await Promise.all([
      api.adminStats(),
      api.adminCameras(),
      api.adminLocations(),
      api.adminAr(),
      api.adminSubmissions(),
      api.adminAuditLogs({ limit: 60, action: auditFilter || undefined }),
    ]);
    setStats(st);
    setCameras(cams.cameras);
    setLocations(locs.items);
    setModels(ar.models);
    setExperiences(ar.experiences);
    setSubmissions(subs.submissions);
    setAudits(aud.logs);
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      const u = await api.adminUsers();
      setUsers(u.users);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user, auditFilter]);

  if (!isAllowed) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-4xl font-semibold text-[#0B1020]">Restricted Admin Area</h1>
        <p className="text-sm text-slate-600">Sign in with an editorial, moderation, camera-management, or administrator account.</p>
        <Link to="/auth" className="inline-block px-5 py-2.5 bg-slate-900/[0.05] text-[#FFFFFF] text-sm font-semibold rounded-xl">
          Go to sign in
        </Link>
      </div>
    );
  }

  const runAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    try {
      await fn();
      setNotice(okMsg);
      await loadAll();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/85 pb-4">
        <div>
          <p className="text-xs font-mono text-slate-500">{user.email} · {user.role}</p>
          <h1 className="font-display text-4xl font-semibold text-[#0B1020]">Governance &amp; Editorial Console</h1>
        </div>
        {notice && <p className="text-xs font-medium text-[#1D4ED8]">{notice}</p>}
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl w-fit">
        {(['overview', 'cameras', 'locations', 'ar', 'submissions', 'audits', 'users'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl capitalize cursor-pointer ${
              tab === k ? 'bg-slate-900/[0.05] text-[#FFFFFF] shadow-sm' : 'text-slate-600 hover:text-[#0B1020]'
            }`}
          >
            {k === 'ar' ? '3D / AR' : k}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {Object.entries(stats).map(([key, value]) => (
            <div key={key} className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-4">
              <p className="text-xs text-slate-500">{formatStatusLabel(key)}</p>
              <p className="font-mono text-2xl font-medium text-[#0B1020] tabular-nums mt-1">{value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'cameras' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  api.adminCreateCamera({
                    name: camName,
                    publisher: camPublisher,
                    publisherWebsite: camUrl,
                    viewerPageUrl: camUrl,
                    category: camCat,
                    latitude: Number(camLat),
                    longitude: Number(camLng),
                    streamType: CAMERA_STREAM_TYPES[4],
                    embeddable: false,
                    accessConditions: 'Public municipal viewing page; pending review.',
                    authorizationState: 'PENDING_REVIEW',
                  }),
                'Camera registered as PENDING_REVIEW (independent authorization required).',
              ).then(() => {
                setCamName('');
                setCamPublisher('');
                setCamUrl('');
              });
            }}
            className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3"
          >
            <input required placeholder="Camera name" value={camName} onChange={(e) => setCamName(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl md:col-span-2 bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <input required placeholder="Publisher" value={camPublisher} onChange={(e) => setCamPublisher(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <input required type="url" placeholder="https://official-page" value={camUrl} onChange={(e) => setCamUrl(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <select value={camCat} onChange={(e) => setCamCat(e.target.value)} className="h-9 px-2 text-xs border border-slate-200/85 rounded-xl bg-white/[0.06] backdrop-blur-xl text-[#0B1020] placeholder:text-slate-500">
              {CAMERA_CATEGORIES.map((c) => <option key={c} value={c}>{formatStatusLabel(c)}</option>)}
            </select>
            <button type="submit" className="h-9 px-3 bg-slate-900/[0.05] text-[#FFFFFF] text-xs font-semibold rounded-xl cursor-pointer">
              Add Pending
            </button>
          </form>

          <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/85 bg-slate-900/[0.05] text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">Camera</th>
                  <th className="py-3 px-4 font-semibold">Auth State</th>
                  <th className="py-3 px-4 font-semibold">Last Status</th>
                  <th className="py-3 px-4 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {cameras.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0B1020]">{c.name}</p>
                      <a href={c.viewerPageUrl} target="_blank" rel="noreferrer noopener" className="text-[#1D4ED8] inline-flex items-center gap-1 hover:underline">
                        {c.publisher} <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="py-3 px-4 font-mono">{c.authorizationState}</td>
                    <td className="py-3 px-4 font-mono">{c.lastKnownStatus}</td>
                    <td className="py-3 px-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => runAction(() => api.adminCheckCamera(c.id), `Checked reachability for ${c.name}`)}
                        className="px-2.5 py-1 border border-slate-200/85 rounded-xl hover:bg-slate-900/[0.05] cursor-pointer text-[#0B1020]"
                      >
                        Check
                      </button>
                      {c.authorizationState !== 'AUTHORIZED' && (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () => api.adminAuthorizeCamera(c.id, 'AUTHORIZED', 'Terms checked via Admin Console.'),
                              `Authorized ${c.name}`,
                            )
                          }
                          className="px-2.5 py-1 bg-[#14532D] text-[#0B1020] rounded-xl cursor-pointer"
                        >
                          Authorize
                        </button>
                      )}
                      {c.active && (
                        <button
                          type="button"
                          onClick={() => runAction(() => api.adminRetireCamera(c.id), `Retired ${c.name}`)}
                          className="px-2.5 py-1 text-red-200 border border-[#991B1B]/30 rounded-xl cursor-pointer"
                        >
                          Retire
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'locations' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                () =>
                  api.adminCreateLocation({
                    slug: locSlug,
                    officialName: locName,
                    city: locCity,
                    category: locCat,
                    description: locDesc,
                    latitude: 41.01,
                    longitude: 28.97,
                  }),
                `Created monument ${locName}`,
              ).then(() => {
                setLocSlug('');
                setLocName('');
                setLocDesc('');
              });
            }}
            className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3"
          >
            <input required placeholder="slug-name" value={locSlug} onChange={(e) => setLocSlug(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <input required placeholder="Official name" value={locName} onChange={(e) => setLocName(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <input required placeholder="City" value={locCity} onChange={(e) => setLocCity(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <select value={locCat} onChange={(e) => setLocCat(e.target.value)} className="h-9 px-2 text-xs border border-slate-200/85 rounded-xl bg-white/[0.06] backdrop-blur-xl text-[#0B1020] placeholder:text-slate-500">
              {LOCATION_CATEGORIES.map((c) => <option key={c} value={c}>{formatStatusLabel(c)}</option>)}
            </select>
            <input required minLength={10} placeholder="Short historical description" value={locDesc} onChange={(e) => setLocDesc(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <button type="submit" className="h-9 px-3 bg-slate-900/[0.05] text-[#FFFFFF] text-xs font-semibold rounded-xl cursor-pointer">
              Add Site
            </button>
          </form>

          <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl divide-y divide-slate-200/80">
            {locations.map((l) => (
              <div key={l.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                <div>
                  <span className="font-mono text-slate-500 mr-2">{l.accessionCode}</span>
                  <span className="font-semibold text-[#0B1020]">{l.officialName}</span>
                  <span className="text-slate-500 ml-2">{l.city} · {l.quarantine ? 'QUARANTINED' : 'PUBLIC'}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      () => (l.quarantine ? api.adminRestoreLocation(l.id) : api.adminQuarantineLocation(l.id)),
                      l.quarantine ? `Restored ${l.officialName}` : `Quarantined ${l.officialName}`,
                    )
                  }
                  className="px-3 py-1 border border-slate-200/85 rounded-xl hover:bg-slate-900/[0.05] cursor-pointer text-[#0B1020]"
                >
                  {l.quarantine ? 'Restore' : 'Quarantine'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'ar' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                const { model } = await api.adminCreateModel({
                  title: arTitle,
                  format: 'PROCEDURAL',
                  creator: arCreator,
                  reconstructionMethod: 'Schematic procedural massing study registered via Admin Console.',
                  periodLabel: arPeriod,
                  license: arLicense,
                  verificationStatus: 'PARTIALLY_VERIFIED',
                });
                await api.adminCreateArExperience(arLocId, {
                  title: arTitle,
                  periodLabel: arPeriod,
                  modelId: model.id,
                  preset: 'domed-basilica',
                });
              }, `Registered & linked AR study "${arTitle}"`).then(() => {
                setArTitle('');
                setArCreator('');
              });
            }}
            className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3"
          >
            <input required placeholder="Study title" value={arTitle} onChange={(e) => setArTitle(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <input required placeholder="Creator / lab" value={arCreator} onChange={(e) => setArCreator(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <input required placeholder="Period label" value={arPeriod} onChange={(e) => setArPeriod(e.target.value)} className="h-9 px-3 text-xs border border-slate-200/85 rounded-xl bg-white/[0.05] text-[#0B1020] placeholder:text-slate-500" />
            <select value={arLocId} onChange={(e) => setArLocId(e.target.value)} className="h-9 px-2 text-xs border border-slate-200/85 rounded-xl bg-white/[0.06] backdrop-blur-xl text-[#0B1020] placeholder:text-slate-500">
              {locations.map((l) => <option key={l.id} value={l.id}>{l.officialName}</option>)}
            </select>
            <button type="submit" className="h-9 px-3 bg-slate-900/[0.05] text-[#FFFFFF] text-xs font-semibold rounded-xl cursor-pointer">
              Register Study
            </button>
          </form>

          <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl divide-y divide-slate-200/80">
            {experiences.map((exp) => (
              <div key={exp.id} className="p-4 flex justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#0B1020]">{exp.title}</p>
                  <p className="text-slate-500">{exp.model.creator} · {exp.model.license} · {exp.periodLabel}</p>
                </div>
                <span className="font-mono text-slate-600">{exp.model.format} · {models.find((m) => m.id === exp.model.id)?.verificationStatus}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'submissions' && (
        <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl divide-y divide-slate-200/80">
          {submissions.length === 0 ? (
            <p className="p-6 text-sm text-slate-600">No community submissions in the queue.</p>
          ) : (
            submissions.map((s) => (
              <div key={s.id} className="p-5 flex flex-wrap justify-between gap-4 text-xs">
                <div className="space-y-1 max-w-2xl">
                  <p className="font-semibold text-sm text-[#0B1020]">{s.title}</p>
                  <p className="text-slate-800">{s.description}</p>
                  <p className="text-slate-500">
                    By {s.userEmail} · {s.status} {s.promotedTo ? `· Promoted → ${s.promotedTo}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 items-start">
                  {s.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        onClick={() => runAction(() => api.adminModerateSubmission(s.id, 'APPROVED', 'Verified source.'), 'Approved submission')}
                        className="px-3 py-1.5 bg-[#14532D] text-[#0B1020] rounded-xl cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction(() => api.adminModerateSubmission(s.id, 'REJECTED', 'Insufficient citation.'), 'Rejected submission')}
                        className="px-3 py-1.5 border border-[#991B1B]/40 text-red-200 rounded-xl cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {s.status === 'APPROVED' && !s.promotedTo && s.locationId && (
                    <button
                      type="button"
                      onClick={() => runAction(() => api.adminPromoteSubmission(s.id, 'claim'), 'Promoted to draft claim on location dossier')}
                      className="px-3 py-1.5 bg-slate-900/[0.05] text-[#FFFFFF] rounded-xl cursor-pointer"
                    >
                      Promote to claim
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'audits' && (
        <div className="space-y-4">
          <input
            type="text"
            placeholder="Filter by action (e.g. camera, auth, location)…"
            value={auditFilter}
            onChange={(e) => setAuditFilter(e.target.value)}
            className="w-full max-w-sm h-9 px-3 text-xs bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl text-[#0B1020] placeholder:text-slate-500"
          />
          <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl divide-y divide-slate-200/80">
            {audits.map((a) => (
              <div key={a.id} className="px-4 py-2.5 flex flex-wrap justify-between gap-2 text-xs font-mono">
                <span className="text-[#0B1020]">{a.action}</span>
                <span className="text-slate-600">{a.entityType}:{a.entityId}</span>
                <span className="text-slate-500">{a.actorEmail ?? 'anonymized'} · {new Date(a.createdAt).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl divide-y divide-slate-200/80">
          {users.map((u) => (
            <div key={u.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-semibold text-[#0B1020]">{u.displayName}</p>
                <p className="text-slate-500">{u.email}</p>
              </div>
              <select
                value={u.role}
                disabled={user.role !== 'SUPER_ADMIN'}
                onChange={(e) =>
                  runAction(() => api.adminSetUserRole(u.id, e.target.value as Role), `Updated ${u.email} role`)
                }
                className="h-8 px-2 border border-slate-200/85 rounded-xl bg-white/[0.06] backdrop-blur-xl text-[#0B1020] placeholder:text-slate-500"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
