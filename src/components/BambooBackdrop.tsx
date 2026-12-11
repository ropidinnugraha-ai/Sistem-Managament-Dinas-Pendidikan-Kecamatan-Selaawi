import { useEffect, useState } from 'react';
import {
  BACKGROUND_UPDATED_EVENT,
  loadBackgroundSettings,
  type BackgroundLayerConfig,
  type BackgroundTarget,
} from '../utils/backgroundStorage';

interface BambooBackdropProps {
  forceDark?: boolean;
  target?: BackgroundTarget;
  previewOverride?: BackgroundLayerConfig;
}

/**
 * Latar belakang atmosferik bertema Bambu Elegan (mode terang "Kertas Bambu Hangat"
 * dan mode gelap "Hutan Bambu Malam"), yang juga mendukung foto background kustom
 * untuk Halaman maupun Layar Login (posisi geser, zoom, penyesuaian, dan transparansi).
 */
export function BambooBackdrop({
  forceDark = false,
  target = 'page',
  previewOverride,
}: BambooBackdropProps) {
  const [layer, setLayer] = useState<BackgroundLayerConfig>(
    () => previewOverride ?? loadBackgroundSettings()[target]
  );

  useEffect(() => {
    if (previewOverride) {
      setLayer(previewOverride);
      return;
    }

    const refresh = () => {
      setLayer(loadBackgroundSettings()[target]);
    };

    refresh();
    window.addEventListener(BACKGROUND_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(BACKGROUND_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [target, previewOverride]);

  const hasCustomImage = Boolean(layer.imageDataUrl);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden no-print transition-colors ${
        forceDark ? 'bg-[#0B0E14]' : 'bg-[#F3F5F8] dark:bg-[#0B0E14]'
      }`}
    >
      {/* Subtle ember & indigo ambient glow */}
      {forceDark ? (
        <>
          <div className="absolute -top-44 -left-32 w-[540px] h-[540px] rounded-full bg-[#E05A2B]/12 blur-[130px]" />
          <div className="absolute top-1/3 -right-40 w-[480px] h-[480px] rounded-full bg-[#F59E0B]/7 blur-[140px]" />
          <div className="absolute -bottom-44 left-1/3 w-[560px] h-[480px] rounded-full bg-[#6366F1]/8 blur-[150px]" />
        </>
      ) : (
        <>
          <div className="absolute -top-40 -left-32 w-[540px] h-[540px] rounded-full bg-[#FDBA74]/25 dark:bg-[#E05A2B]/11 blur-[130px]" />
          <div className="absolute top-1/3 -right-40 w-[480px] h-[480px] rounded-full bg-[#E2E8F0]/60 dark:bg-[#F59E0B]/6 blur-[140px]" />
          <div className="absolute -bottom-44 left-1/3 w-[560px] h-[480px] rounded-full bg-[#C7D2FE]/30 dark:bg-[#6366F1]/8 blur-[150px]" />
        </>
      )}

      {/* Foto Background Kustom jika diunggah */}
      {hasCustomImage && (
        <img
          src={layer.imageDataUrl}
          alt=""
          className={`absolute inset-0 w-full h-full select-none ${
            layer.fitMode === 'contain' ? 'object-contain' : 'object-cover'
          }`}
          style={{
            opacity: Math.max(0, Math.min(100, layer.opacity)) / 100,
            transform: `translate(${layer.offsetX}%, ${layer.offsetY}%) scale(${layer.zoom / 100})`,
            transformOrigin: 'center center',
          }}
        />
      )}

      {/* Technical dot matrix & subtle obsidian border frame */}
      {!hasCustomImage && (
        <>
          <div
            className={`absolute inset-0 ${
              forceDark
                ? 'opacity-[0.22] bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px]'
                : 'opacity-[0.35] dark:opacity-[0.2] bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px]'
            }`}
          />
          <div
            className={`absolute inset-3 sm:inset-4 rounded-2xl border ${
              forceDark
                ? 'border-[#E05A2B]/25'
                : 'border-slate-300/60 dark:border-[#E05A2B]/20'
            }`}
          />
        </>
      )}
    </div>
  );
}
