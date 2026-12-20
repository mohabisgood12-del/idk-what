import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Compass,
  Download,
  ExternalLink,
  Globe,
  Maximize2,
  Minimize2,
  Radio,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  Video,
  VideoOff,
  Wind,
} from 'lucide-react';
import type { CameraDTO } from '../../shared/contracts.ts';
import { api, type LiveWeatherDTO } from '../lib/api.ts';
import { formatStatusLabel } from '../lib/i18n.ts';

type ViewerMode = 'embed' | 'device' | 'reference';

interface BuiltInCameraViewerProps {
  cameras: CameraDTO[];
  activeCameraId?: string | null;
  onSelectCamera?: (cameraId: string) => void;
  contextTitle?: string;
  contextSubtitle?: string;
  contextCoords?: { lat: number; lng: number };
  fallbackImageUrl?: string | null;
  defaultMode?: ViewerMode;
  compact?: boolean;
}

function getSafeHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function computeLocalSolarInfo(lng: number, now: Date) {
  const offsetHours = Math.round(lng / 15);
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const localMs = utcMs + offsetHours * 3600000;
  const localDate = new Date(localMs);
  const hour = localDate.getHours() + localDate.getMinutes() / 60;
  let phase = 'Night';
  if (hour >= 5 && hour < 7) phase = 'Dawn';
  else if (hour >= 7 && hour < 17) phase = 'Daylight';
  else if (hour >= 17 && hour < 19.5) phase = 'Golden hour';
  const formatted = localDate.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const sign = offsetHours >= 0 ? '+' : '';
  return { formatted, phase, offsetLabel: `UTC${sign}${offsetHours}` };
}

export function BuiltInCameraViewer({
  cameras,
  activeCameraId,
  onSelectCamera,
  contextTitle,
  contextSubtitle,
  contextCoords,
  fallbackImageUrl,
  defaultMode,
  compact = false,
}: BuiltInCameraViewerProps) {
  const activeIndex = useMemo(() => {
    if (!cameras.length) return -1;
    const idx = activeCameraId ? cameras.findIndex((c) => c.id === activeCameraId) : 0;
    return idx >= 0 ? idx : 0;
  }, [cameras, activeCameraId]);

  const activeCamera = activeIndex >= 0 ? cameras[activeIndex] : null;
  const safeEmbedUrl = useMemo(() => {
    if (!activeCamera || !activeCamera.embeddable) return null;
    return getSafeHttpsUrl(activeCamera.streamUrl ?? activeCamera.viewerPageUrl);
  }, [activeCamera]);

  const initialMode: ViewerMode =
    defaultMode ?? (activeCamera ? 'reference' : 'device');
  const [mode, setMode] = useState<ViewerMode>(initialMode);
  const [expanded, setExpanded] = useState(false);
  const [embedKey, setEmbedKey] = useState(0);
  const [clock, setClock] = useState(() => new Date());
  const [weather, setWeather] = useState<LiveWeatherDTO | null>(null);
  const [livePhoto, setLivePhoto] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [deviceActive, setDeviceActive] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [showHud, setShowHud] = useState(true);
  const [snapshotNotice, setSnapshotNotice] = useState<string | null>(null);

  const coords = activeCamera
    ? { lat: activeCamera.latitude, lng: activeCamera.longitude }
    : contextCoords ?? { lat: 41.0086, lng: 28.98 };
  const displayTitle = activeCamera?.name ?? contextTitle ?? 'HeritageAR Camera Console';
  const displaySubtitle =
    activeCamera?.coverage ??
    contextSubtitle ??
    'Built-in live AR camera viewfinder, public portal frame, and real-time Open-Meteo telemetry.';
  const solar = computeLocalSolarInfo(coords.lng, clock);

  // Pull real live weather & high-res photo from our backend whenever active camera changes
  useEffect(() => {
    let alive = true;
    setWeather(null);
    setLivePhoto(null);
    api
      .worldWeather(coords.lat, coords.lng)
      .then((res) => {
        if (alive) setWeather(res.weather);
      })
      .catch(() => undefined);

    if (!fallbackImageUrl && activeCamera?.locationName) {
      api
        .worldEnrich(activeCamera.locationName, coords.lat, coords.lng, 'en')
        .then((res) => {
          if (alive && res.thumbnailUrl) setLivePhoto(res.thumbnailUrl);
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [coords.lat, coords.lng, activeCamera?.locationName, fallbackImageUrl]);

  useEffect(() => {
    if (mode === 'embed' && !safeEmbedUrl) setMode('reference');
  }, [safeEmbedUrl, mode]);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const stopDeviceCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setDeviceActive(false);
  };

  const startDeviceCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    setDeviceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setDeviceError('Camera access is not available in this browser.');
      return;
    }
    stopDeviceCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: requestedFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setDeviceActive(true);
    } catch (err) {
      setDeviceError(
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access in your browser bar and retry.'
          : 'Unable to start device camera.',
      );
      setDeviceActive(false);
    }
  };

  useEffect(() => {
    if (mode !== 'device') stopDeviceCamera();
    return () => stopDeviceCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !deviceActive || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const barH = Math.max(48, Math.round(canvas.height * 0.09));
    ctx.fillStyle = 'rgba(12, 13, 16, 0.85)';
    ctx.fillRect(0, canvas.height - barH, canvas.width, barH);
    ctx.fillStyle = '#E5E0D5';
    ctx.font = `600 ${Math.max(14, Math.round(barH * 0.34))}px sans-serif`;
    ctx.fillText(displayTitle, 20, canvas.height - Math.round(barH * 0.36));
    ctx.fillStyle = '#F5F2EA';
    ctx.font = `500 ${Math.max(11, Math.round(barH * 0.24))}px monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}${weather ? ` · ${weather.temperatureC}°C` : ''}`,
      canvas.width - 20,
      canvas.height - Math.round(barH * 0.38),
    );
    const link = document.createElement('a');
    link.download = `heritagear-ar-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setSnapshotNotice('Saved locally');
    window.setTimeout(() => setSnapshotNotice(null), 2200);
  };

  const handleStep = (delta: number) => {
    if (!cameras.length || !onSelectCamera) return;
    onSelectCamera(cameras[(activeIndex + delta + cameras.length) % cameras.length].id);
  };

  const officialUrl = getSafeHttpsUrl(activeCamera?.viewerPageUrl);
  const displayPhoto = fallbackImageUrl ?? livePhoto;

  return (
    <section
      className={`rounded-[2rem] border border-slate-200/85 bg-white/[0.06] backdrop-blur-xl overflow-hidden ${
        expanded ? 'fixed inset-3 z-50 flex flex-col shadow-2xl' : ''
      }`}
      aria-label="Built-in camera viewer"
    >
      {/* Header strip */}
      <div className="px-5 py-3.5 border-b border-slate-200/85 bg-white/[0.06] backdrop-blur-xl flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="text-[#1D4ED8] font-medium">
              {mode === 'device' && deviceActive
                ? 'Live AR Camera'
                : mode === 'embed' && safeEmbedUrl
                  ? 'Embedded Portal'
                  : 'Live Telemetry'}
            </span>
            <span>·</span>
            <span className="font-mono tabular-nums">{solar.formatted} ({solar.offsetLabel}) · {solar.phase}</span>
            {weather && (
              <>
                <span>·</span>
                <span className="text-[#0B1020] font-mono tabular-nums inline-flex items-center gap-1">
                  <Thermometer className="w-3 h-3 text-[#1D4ED8]" />
                  {weather.temperatureC}°C · {weather.conditionLabel}
                </span>
              </>
            )}
          </div>
          <h2 className="font-display text-2xl font-medium text-[#0B1020] truncate mt-0.5">
            {displayTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-white/[0.05] rounded-xl">
            <button
              type="button"
              onClick={() => setMode('reference')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-xl cursor-pointer ${
                mode === 'reference' ? 'bg-white/[0.08] text-[#0B1020] shadow-xs' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Live View
            </button>
            <button
              type="button"
              onClick={() => setMode('device')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-xl cursor-pointer ${
                mode === 'device' ? 'bg-white/[0.08] text-[#0B1020] shadow-xs' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              AR Cam
            </button>
            {activeCamera && (
              <button
                type="button"
                onClick={() => setMode('embed')}
                disabled={!safeEmbedUrl}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-xl cursor-pointer disabled:opacity-40 ${
                  mode === 'embed' ? 'bg-white/[0.08] text-[#0B1020] shadow-xs' : 'text-slate-600 hover:text-[#0B1020]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Embed
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-2 border border-slate-200/85 bg-white/[0.08] rounded-xl text-[#0B1020] hover:border-sky-400/60 cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Viewport + Playlist */}
      <div className={`grid grid-cols-1 ${cameras.length > 1 && !compact ? 'lg:grid-cols-12' : ''} ${expanded ? 'flex-1 min-h-0' : ''}`}>
        <div
          className={`${
            cameras.length > 1 && !compact ? 'lg:col-span-9' : ''
          } relative bg-white/85 ${expanded ? 'min-h-[360px] h-full' : 'aspect-[16/9] min-h-[340px] max-h-[540px] w-full'}`}
        >
          {/* MODE: Live Telemetry + High-Res Photo (Always works cleanly with zero broken iframe screens!) */}
          {mode === 'reference' && (
            <div className="relative w-full h-full overflow-hidden">
              {displayPhoto ? (
                <img
                  src={displayPhoto}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,_#1E222E_0%,_#0A0B0E_100%)] text-center p-8 space-y-2">
                  <Compass className="w-12 h-12 text-[#0B1020]/70" />
                  <p className="font-display text-3xl text-[#0B1020]">{displayTitle}</p>
                  <p className="font-mono text-xs text-[#A1A1AA] tabular-nums">
                    {coords.lat.toFixed(4)}°, {coords.lng.toFixed(4)}°
                  </p>
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/95 via-transparent to-[#0B1220]/65 p-5 flex flex-col justify-between">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="px-2.5 py-1 rounded-xl bg-white/85 backdrop-blur-md border border-slate-200/85 text-[#0B1020]">
                    Live Site Weather &amp; Reference Plate
                  </span>
                  {weather && (
                    <div className="flex items-center gap-3 px-3 py-1 rounded-xl bg-white/85 backdrop-blur-md border border-slate-200/85 text-[#0B1020] tabular-nums">
                      <span className="inline-flex items-center gap-1"><Thermometer className="w-3.5 h-3.5 text-[#1D4ED8]" />{weather.temperatureC}°C</span>
                      <span className="inline-flex items-center gap-1"><Wind className="w-3.5 h-3.5 text-sky-400" />{weather.windKmh} km/h</span>
                      <span className="inline-flex items-center gap-1"><Cloud className="w-3.5 h-3.5 text-slate-600" />{weather.cloudCoverPct}%</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="max-w-lg space-y-1">
                    <p className="text-xs text-[#0B1020] font-medium">
                      {activeCamera ? `${activeCamera.publisher} · ${formatStatusLabel(activeCamera.lastKnownStatus)}` : 'HeritageAR Field Console'}
                    </p>
                    <p className="text-sm text-[#E4E4E7] leading-relaxed">{displaySubtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMode('device')}
                      className="glass-button-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Open AR Camera
                    </button>
                    {safeEmbedUrl && (
                      <button
                        type="button"
                        onClick={() => setMode('embed')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900/[0.05] border border-slate-200/85 text-[#0B1020] text-xs font-semibold hover:bg-slate-900/[0.08] cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5" /> Try Inline Stream
                      </button>
                    )}
                    {officialUrl && (
                      <a
                        href={officialUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 backdrop-blur-md border border-slate-200/85 text-[#0B1020] text-xs font-semibold hover:border-white/60"
                      >
                        Live Portal <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: Real Built-in Device Camera AR HUD */}
          {mode === 'device' && (
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${deviceActive ? 'block' : 'hidden'}`}
              />

              {deviceActive && showHud && (
                <div className="pointer-events-none absolute inset-0 p-4 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div className="bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl px-3.5 py-2">
                      <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#1D4ED8]">
                        AR Viewfinder · Local Browser Only
                      </p>
                      <p className="font-display text-xl font-semibold text-[#0B1020]">{displayTitle}</p>
                      <p className="text-[11px] font-mono text-slate-600 tabular-nums">
                        {coords.lat.toFixed(4)}°, {coords.lng.toFixed(4)}°{weather ? ` · ${weather.temperatureC}°C` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="self-center w-28 h-28 border border-white/60 rounded-full flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-sky-300" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-xl px-3 py-1 text-[11px] text-slate-800">
                      {displaySubtitle}
                    </span>
                    {snapshotNotice && (
                      <span className="bg-emerald-400 text-slate-950 text-xs font-semibold px-2.5 py-1 rounded-xl">
                        {snapshotNotice}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {!deviceActive && (
                <div className="p-8 text-center max-w-md space-y-4">
                  <div className="w-14 h-14 rounded-full bg-slate-900/[0.05] border border-slate-200/85 mx-auto flex items-center justify-center">
                    <Video className="w-6 h-6 text-[#0B1020]" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-2xl font-semibold text-[#0B1020]">Live AR Field Camera</h3>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      Activates your phone or laptop camera directly inside HeritageAR with an cobalt landmark HUD and local PNG capture. Video never leaves your device.
                    </p>
                  </div>
                  {deviceError && (
                    <p className="text-xs text-red-300 bg-red-500/15 border border-red-500/30 rounded-xl px-3 py-2">
                      {deviceError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void startDeviceCamera()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-white/[0.06] backdrop-blur-xl hover:bg-white/[0.08] text-[#0B1020] text-sm font-semibold rounded-xl cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Start camera
                  </button>
                </div>
              )}

              {deviceActive && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/85 backdrop-blur-md border border-slate-200/85 px-3 py-1.5 rounded-2xl">
                  <button type="button" onClick={handleCapture} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0B1020] hover:bg-slate-900/[0.05] rounded-xl cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Capture
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = facingMode === 'environment' ? 'user' : 'environment';
                      setFacingMode(next);
                      void startDeviceCamera(next);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-[#0B1020] hover:bg-slate-900/[0.05] rounded cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Flip
                  </button>
                  <button type="button" onClick={() => setShowHud((v) => !v)} className="px-2.5 py-1 text-xs text-[#0B1020] hover:bg-slate-900/[0.05] rounded cursor-pointer">
                    {showHud ? 'Hide HUD' : 'HUD'}
                  </button>
                  <button type="button" onClick={stopDeviceCamera} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs text-red-400 hover:bg-slate-900/[0.05] rounded cursor-pointer">
                    <VideoOff className="w-3.5 h-3.5" /> Stop
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODE: Inline Sandboxed External Stream Frame */}
          {mode === 'embed' && safeEmbedUrl && (
            <div className="relative w-full h-full">
              <iframe
                key={`${activeCamera?.id}-${embedKey}`}
                src={safeEmbedUrl}
                title={displayTitle}
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                referrerPolicy="no-referrer"
                allow="autoplay; fullscreen; picture-in-picture"
                className="w-full h-full border-0 bg-white/85"
              />
              <div className="absolute top-3 left-3 max-w-sm bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl px-3 py-2 text-[11px] text-slate-800">
                Bazı yayın portalları güvenlik (X-Frame-Options) nedeniyle çerçeve içi oynatmayı engelleyebilir. Açılmazsa sağ alttan doğrudan açın veya Canlı Görünüm’e geçin.
              </div>
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEmbedKey((k) => k + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/85 backdrop-blur-md text-[#0B1020] text-xs rounded-xl border border-slate-200/85 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Reload
                </button>
                {officialUrl && (
                  <a
                    href={officialUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="glass-button-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl"
                  >
                    Direct Portal <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Camera Rail */}
        {cameras.length > 1 && !compact && (
          <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-200/85 bg-white/[0.06] backdrop-blur-xl flex flex-col max-h-[540px]">
            <div className="px-4 py-3 border-b border-slate-200/85 flex items-center justify-between text-xs font-medium text-[#0B1020]">
              <span>Cameras ({cameras.length})</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => handleStep(-1)} className="p-1 border border-slate-200/85 rounded-xl hover:bg-white/[0.05] cursor-pointer">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => handleStep(1)} className="p-1 border border-slate-200/85 rounded-xl hover:bg-white/[0.05] cursor-pointer">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-200/80 flex-1">
              {cameras.map((cam) => {
                const isSelected = activeCamera?.id === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onSelectCamera?.(cam.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected ? 'bg-white/[0.10]' : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <p className={`text-xs leading-snug ${isSelected ? 'font-semibold text-[#1D4ED8]' : 'font-medium text-[#0B1020]'}`}>
                      {cam.name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{cam.publisher}</p>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
