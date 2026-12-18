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
        forceDark ? 'bg-[#0B0E14]' : 'bg-[#F8FAFC] dark:bg-[#0B0E14]'
      }`}
    >
      {/* Subtle atmospheric ambient tints for glass blur depth */}
      {forceDark ? (
        <>
          <div className="absolute -top-40 left-1/4 -translate-x-1/2 w-[680px] h-[380px] rounded-full bg-[#EA580C]/[0.14] blur-[140px]" />
          <div className="absolute -bottom-36 right-[-6%] w-[560px] h-[420px] rounded-full bg-[#38BDF8]/[0.09] blur-[150px]" />
        </>
      ) : (
        <>
          <div className="absolute -top-40 left-1/4 -translate-x-1/2 w-[680px] h-[380px] rounded-full bg-[#FDBA74]/[0.28] dark:bg-[#EA580C]/[0.14] blur-[140px]" />
          <div className="absolute -bottom-36 right-[-6%] w-[560px] h-[420px] rounded-full bg-[#93C5FD]/[0.26] dark:bg-[#38BDF8]/[0.09] blur-[150px]" />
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

      {/* Ultra-subtle dot pattern when no custom image is set */}
      {!hasCustomImage && (
        <div
          className={`absolute inset-0 ${
            forceDark
              ? 'opacity-[0.14] bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:28px_28px]'
              : 'opacity-[0.28] dark:opacity-[0.14] bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] dark:bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:28px_28px]'
          }`}
        />
      )}
    </div>
  );
}
