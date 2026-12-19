import { memo } from 'react';
import {
  Gift,
  Globe,
  Loader2,
  MessageSquare,
  Minus,
  Plus,
  ShoppingCart,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  CompatiblePlatform,
  Game,
  GameOfficialMeta,
  StoreSettings,
} from '../types/catalog';
import { formatLocalPrice, formatUsd } from '../utils/formatters';
import {
  getCoverPlatformBadge,
  resolveGameCompatiblePlatforms,
} from '../utils/platformCompatibility';

interface GameCardProps {
  game: Game;
  settings: StoreSettings;
  priority?: boolean;
  discountPercent?: number;
  hasGiftGame?: boolean;
  minOrderUsd?: number;
  minOrderDiscountPct?: number;
  officialMeta?: GameOfficialMeta;
  compatiblePlatforms?: CompatiblePlatform[];
  customerReviewCount?: number;
  customerAvgRating?: number;
  isLiveResult?: boolean;
  verifyingPrice?: boolean;
  onOpenReviews?: (game: Game) => void;
  cartQuantity: number;
  onAdd: (game: Game) => void;
  onUpdateQuantity: (gameId: string, delta: number) => void;
}

function formatCompactCount(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

export const GameCard = memo(function GameCard({
  game,
  settings,
  priority = false,
  discountPercent = 0,
  hasGiftGame = false,
  minOrderUsd = 0,
  minOrderDiscountPct = 0,
  officialMeta,
  compatiblePlatforms,
  customerReviewCount = 0,
  customerAvgRating = 0,
  isLiveResult = false,
  verifyingPrice = false,
  onOpenReviews,
  cartQuantity,
  onAdd,
  onUpdateQuantity,
}: GameCardProps) {
  const resolvedPlatforms =
    compatiblePlatforms && compatiblePlatforms.length > 0
      ? compatiblePlatforms
      : resolveGameCompatiblePlatforms(game, officialMeta);
  const coverBadge = getCoverPlatformBadge(resolvedPlatforms);
  const showOffer = game.available && discountPercent >= 10;

  const displayRating =
    customerReviewCount > 0 && customerAvgRating > 0
      ? customerAvgRating
      : officialMeta?.avgRating ?? 0;

  return (
    <article className="game-card-cv group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#13181F] transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-xl hover:shadow-black/50">
      <div
        onClick={() => onOpenReviews?.(game)}
        className={`relative aspect-[3/4] w-full overflow-hidden bg-[#0B0E11] ${
          onOpenReviews ? 'cursor-pointer' : ''
        }`}
      >
        <img
          src={game.coverUrl}
          alt={game.name}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
            !game.available ? 'opacity-45 grayscale' : ''
          }`}
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#13181F] via-[#13181F]/40 to-transparent" />

        <span
          title={coverBadge.tooltip}
          className={`absolute top-2 left-2 max-w-[calc(100%-3.5rem)] truncate rounded-lg px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase shadow-md backdrop-blur-sm sm:top-2.5 sm:left-2.5 sm:px-2 sm:py-1 sm:text-[10px] ${coverBadge.badgeClass}`}
        >
          <span className="sm:hidden">{coverBadge.compactLabel}</span>
          <span className="hidden sm:inline">{coverBadge.label}</span>
        </span>

        {showOffer ? (
          <span className="absolute top-2 right-2 rounded-lg border border-emerald-300/40 bg-[#107C10] px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-white shadow-md sm:top-2.5 sm:right-2.5 sm:px-2 sm:py-1 sm:text-[10px]">
            -{discountPercent}%
          </span>
        ) : (
          game.featured &&
          game.available && (
            <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300 backdrop-blur-sm sm:top-2.5 sm:right-2.5 sm:px-2 sm:py-1 sm:text-[10px]">
              <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              <span>Top</span>
            </span>
          )
        )}

        {!game.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
            <span className="rounded-xl border border-red-400/40 bg-red-950/90 px-3 py-1 text-[11px] font-bold tracking-wide text-red-200 uppercase sm:px-3.5 sm:py-1.5 sm:text-xs">
              Agotado
            </span>
          </div>
        )}

        {game.available && hasGiftGame && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 shadow-md backdrop-blur-sm sm:bottom-2.5 sm:left-2.5 sm:px-2 sm:py-1 sm:text-[10px]">
            <Gift className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
            <span className="sm:hidden">+ Regalo</span>
            <span className="hidden sm:inline">+ Juego de regalo</span>
          </span>
        )}

        {game.available && isLiveResult && (
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-950/90 px-1.5 py-0.5 text-[9px] font-bold text-sky-200 shadow-md backdrop-blur-sm sm:right-2.5 sm:bottom-2.5 sm:px-2 sm:py-1 sm:text-[10px]">
            <Globe className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
            <span>Xbox en vivo</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 p-2.5 sm:gap-3 sm:p-4">
        <div className="space-y-1 sm:space-y-1.5">
          <h3
            onClick={() => onOpenReviews?.(game)}
            className={`font-display line-clamp-2 min-h-[2.35rem] text-[13px] font-semibold leading-tight text-white sm:min-h-[2.75rem] sm:text-base sm:leading-snug ${
              onOpenReviews ? 'cursor-pointer hover:text-emerald-300' : ''
            }`}
          >
            {game.name}
          </h3>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            {displayRating > 0 ? (
              <button
                type="button"
                onClick={() => onOpenReviews?.(game)}
                className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/15"
              >
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                <span>{displayRating.toFixed(1)}</span>
                {customerReviewCount > 0 ? (
                  <span className="text-slate-400">
                    ({customerReviewCount}{' '}
                    {customerReviewCount === 1 ? 'reseña' : 'reseñas'})
                  </span>
                ) : officialMeta && officialMeta.ratingCount > 0 ? (
                  <span className="text-slate-400">
                    ({formatCompactCount(officialMeta.ratingCount)})
                  </span>
                ) : null}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenReviews?.(game)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 transition hover:text-emerald-300"
              >
                <MessageSquare className="h-3 w-3" />
                <span>
                  {customerReviewCount > 0
                    ? `${customerReviewCount} ${customerReviewCount === 1 ? 'reseña' : 'reseñas'}`
                    : 'Ver reseñas'}
                </span>
              </button>
            )}

            {onOpenReviews && displayRating > 0 && (
              <button
                type="button"
                onClick={() => onOpenReviews(game)}
                className="hidden text-[11px] font-medium text-slate-400 underline-offset-2 hover:text-emerald-300 hover:underline sm:inline"
              >
                Reseñas
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2 sm:space-y-3">
          {game.available && minOrderUsd > 0 && game.priceUsd < minOrderUsd && (
            <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-300 sm:text-[11px]">
              <span className="sm:hidden">
                Consumo mín. {formatUsd(minOrderUsd)}
                {minOrderDiscountPct > 0 ? ` (-${minOrderDiscountPct}%)` : ''}
              </span>
              <span className="hidden sm:inline">
                Disponible bajo consumo mín. de {formatUsd(minOrderUsd)} USD
                {minOrderDiscountPct > 0 ? ` · -${minOrderDiscountPct}%` : ''}
              </span>
            </div>
          )}

          <div className="rounded-xl border border-white/5 bg-[#0B0E11]/80 px-2.5 py-1.5 sm:px-3 sm:py-2">
            <div className="flex items-baseline justify-between gap-1.5">
              <span className="font-display text-base font-bold text-white sm:text-xl">
                {formatUsd(game.priceUsd)}
              </span>
              <span className="text-[10px] font-semibold tracking-wider text-emerald-400 uppercase sm:text-[11px]">
                USD
              </span>
            </div>
            <div className="mt-0.5 text-[11px] font-semibold text-slate-300 sm:text-xs">
              {formatLocalPrice(game.priceUsd, settings)}
            </div>
          </div>

          {!game.available ? (
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-slate-500 sm:py-2.5"
            >
              No disponible
            </button>
          ) : cartQuantity > 0 ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-[#107C10]/20 p-1">
              <button
                type="button"
                onClick={() => onUpdateQuantity(game.id, -1)}
                aria-label={`Quitar una unidad de ${game.name}`}
                className="flex h-7 w-8 items-center justify-center rounded-lg bg-[#13181F] text-white transition hover:bg-red-500/20 hover:text-red-300 sm:h-8 sm:w-9"
              >
                <Minus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
              <span className="text-xs font-bold text-emerald-300">
                <span className="sm:hidden">{cartQuantity}</span>
                <span className="hidden sm:inline">{cartQuantity} en carrito</span>
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(game.id, 1)}
                aria-label={`Agregar otra unidad de ${game.name}`}
                className="flex h-7 w-8 items-center justify-center rounded-lg bg-[#107C10] text-white transition hover:bg-emerald-600 sm:h-8 sm:w-9"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={verifyingPrice}
              onClick={() => onAdd(game)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#107C10] py-2 text-xs font-semibold text-white shadow-md shadow-emerald-950/50 transition hover:bg-emerald-600 active:scale-[0.98] disabled:cursor-wait disabled:opacity-75 sm:gap-2 sm:py-2.5 sm:text-sm"
            >
              {verifyingPrice ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin sm:h-4 sm:w-4" />
                  <span>Verificando...</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span className="sm:hidden">Agregar</span>
                  <span className="hidden sm:inline">Agregar al carrito</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
