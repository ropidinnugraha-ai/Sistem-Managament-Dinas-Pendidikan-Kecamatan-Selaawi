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
        forceDark ? 'bg-[#0B1410]' : 'bg-[#F5F7F0] dark:bg-[#0B1410]'
      }`}
    >
      {/* Aura cahaya alami bambu */}
      {forceDark ? (
        <>
          <div className="absolute -top-40 -left-32 w-[560px] h-[560px] rounded-full bg-[#1B4332]/35 blur-[120px]" />
          <div className="absolute top-1/4 -right-40 w-[520px] h-[520px] rounded-full bg-[#2D6A4F]/25 blur-[130px]" />
          <div className="absolute -bottom-44 left-1/3 w-[600px] h-[520px] rounded-full bg-[#40916C]/15 blur-[140px]" />
        </>
      ) : (
        <>
          <div className="absolute -top-36 -left-32 w-[560px] h-[560px] rounded-full bg-[#D8F3DC]/55 dark:bg-[#1B4332]/32 blur-[115px]" />
          <div className="absolute top-1/4 -right-40 w-[520px] h-[520px] rounded-full bg-[#E9EDC9]/60 dark:bg-[#2D6A4F]/22 blur-[125px]" />
          <div className="absolute -bottom-40 left-1/3 w-[600px] h-[520px] rounded-full bg-[#B7E4C7]/40 dark:bg-[#40916C]/14 blur-[135px]" />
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

      {/* Siluet Rumpun Bambu Kanan Atas (tampil saat menggunakan tema bawaan) */}
      {!hasCustomImage && (
        <>
          <svg
            viewBox="0 0 420 720"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`absolute -top-6 right-0 h-[86vh] w-auto select-none ${
              forceDark
                ? 'text-emerald-300 opacity-[0.075]'
                : 'text-[#1B4332] dark:text-emerald-300 opacity-[0.055] dark:opacity-[0.075]'
            }`}
          >
            <path
              d="M328 720C325 585 332 455 344 318C354 202 365 98 378 -10"
              stroke="currentColor"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M319 572C326 575 333 575 339 572M324 446C332 449 339 449 346 446M336 318C343 321 350 321 357 318M349 194C356 197 363 197 370 194M362 82C369 85 375 85 381 82"
              stroke="currentColor"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M276 720C273 598 268 478 261 356C255 248 249 148 241 34"
              stroke="currentColor"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M266 588C272 590 278 590 284 588M261 464C267 466 273 466 279 464M254 342C260 344 266 344 272 342M247 218C253 220 259 220 264 218M240 106C245 108 251 108 256 106"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M385 720C388 612 394 504 402 392C408 302 414 218 422 128"
              stroke="currentColor"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M381 550C386 552 392 552 397 550M390 426C395 428 401 428 406 426M398 302C403 304 409 304 414 302"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M342 318C304 286 264 266 218 258"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M272 276C244 252 208 246 172 258C204 266 238 274 272 276Z"
              fill="currentColor"
            />
            <path
              d="M242 266C214 238 178 228 142 238C176 248 210 258 242 266Z"
              fill="currentColor"
            />
            <path
              d="M294 288C262 290 226 304 196 326C230 318 264 304 294 288Z"
              fill="currentColor"
            />
            <path
              d="M356 194C316 158 276 138 232 132"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M286 152C258 124 222 114 186 122C220 134 254 144 286 152Z"
              fill="currentColor"
            />
            <path
              d="M254 138C226 108 192 94 156 100C188 114 222 128 254 138Z"
              fill="currentColor"
            />
            <path
              d="M308 164C276 168 242 184 214 206C246 196 278 182 308 164Z"
              fill="currentColor"
            />
            <path
              d="M252 220C214 192 176 178 138 176"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M196 190C166 166 132 158 96 168C130 176 164 184 196 190Z"
              fill="currentColor"
            />
            <path
              d="M214 202C182 208 150 224 126 246C156 234 186 220 214 202Z"
              fill="currentColor"
            />
          </svg>

          <svg
            viewBox="0 0 320 340"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`absolute bottom-0 left-0 h-[44vh] w-auto select-none ${
              forceDark
                ? 'text-emerald-300 opacity-[0.06]'
                : 'text-[#1B4332] dark:text-emerald-300 opacity-[0.045] dark:opacity-[0.06]'
            }`}
          >
            <path
              d="M36 340C44 252 58 172 78 96"
              stroke="currentColor"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M40 244C47 247 54 247 60 244M54 166C61 169 68 169 74 166"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M58 168C94 146 134 134 176 134"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M112 144C144 120 182 112 220 122C186 132 148 140 112 144Z"
              fill="currentColor"
            />
            <path
              d="M138 140C172 146 206 162 234 184C200 174 166 158 138 140Z"
              fill="currentColor"
            />
            <path
              d="M74 106C106 80 142 68 182 68"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M126 78C156 54 190 46 226 56C194 66 160 74 126 78Z"
              fill="currentColor"
            />
          </svg>
        </>
      )}
    </div>
  );
}
