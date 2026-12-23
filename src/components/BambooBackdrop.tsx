import { useEffect, useState } from 'react';
import {
  BACKGROUND_UPDATED_EVENT,
  DEFAULT_LOGIN_BACKGROUND_URL,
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
  const isDefaultLoginBuilding =
    target === 'login' && layer.imageDataUrl === DEFAULT_LOGIN_BACKGROUND_URL;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden no-print transition-colors ${
        forceDark ? 'bg-[#0E1318]' : 'bg-[#EFEFEF] dark:bg-[#0E1318]'
      }`}
    >
      {/* Foto Background Kustom / Bawaan Login */}
      {hasCustomImage && (
        <img
          src={layer.imageDataUrl}
          alt=""
          className={`absolute inset-0 w-full h-full select-none ${
            layer.fitMode === 'contain' ? 'object-contain' : 'object-cover'
          } ${isDefaultLoginBuilding ? 'object-[50%_70%]' : 'object-center'}`}
          style={{
            opacity: Math.max(0, Math.min(100, layer.opacity)) / 100,
            transform: `translate(${layer.offsetX}%, ${layer.offsetY}%) scale(${layer.zoom / 100})`,
            transformOrigin: 'center center',
          }}
        />
      )}

      {/* Lapisan gradasi halus khusus layar login agar logo, kartu, dan teks tetap tajam terbaca */}
      {hasCustomImage && target === 'login' && (
        <div
          className={
            forceDark
              ? 'absolute inset-0 bg-gradient-to-b from-[#0E1318]/55 via-[#0E1318]/20 to-[#0E1318]/65'
              : 'absolute inset-0 bg-gradient-to-b from-[#EFEFEF]/50 via-[#EFEFEF]/18 to-[#EFEFEF]/55 dark:from-[#0E1318]/55 dark:via-[#0E1318]/20 dark:to-[#0E1318]/65'
          }
        />
      )}

      {/* Latar pola titik grafis bersih ala kertas catatan taktil (terang & gelap) */}
      {!hasCustomImage && (
        <div
          className={`absolute inset-0 ${
            forceDark
              ? 'opacity-[0.55] bg-[radial-gradient(#293847_1.4px,transparent_1.4px)] [background-size:20px_20px]'
              : 'opacity-[0.75] dark:opacity-[0.55] bg-[radial-gradient(#C8CBCF_1.4px,transparent_1.4px)] dark:bg-[radial-gradient(#293847_1.4px,transparent_1.4px)] [background-size:20px_20px]'
          }`}
        />
      )}
    </div>
  );
}
