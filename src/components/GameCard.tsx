import { Gift, MessageSquare, Minus, Plus, ShoppingCart, Sparkles, Star } from 'lucide-react';
import { Game, GameOfficialMeta, PLATFORM_META, StoreSettings } from '../types/catalog';
import { formatLocalPrice, formatUsd } from '../utils/formatters';

interface GameCardProps {
  game: Game;
  settings: StoreSettings;
  discountPercent?: number;
  hasGiftGame?: boolean;
  officialMeta?: GameOfficialMeta;
  customerReviewCount?: number;
  customerAvgRating?: number;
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

export function GameCard({
  game,
  settings,
  discountPercent = 0,
  hasGiftGame = false,
  officialMeta,
  customerReviewCount = 0,
  customerAvgRating = 0,
  onOpenReviews,
  cartQuantity,
  onAdd,
  onUpdateQuantity,
}: GameCardProps) {
  const platformMeta = PLATFORM_META[game.platform];
  const showOffer = game.available && discountPercent >= 10;

  const displayRating =
    customerReviewCount > 0 && customerAvgRating > 0
      ? customerAvgRating
      : officialMeta?.avgRating ?? 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#13181F] transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-xl hover:shadow-black/50">
      <div
        onClick={() => onOpenReviews?.(game)}
        className={`relative aspect-[3/4] w-full overflow-hidden bg-[#0B0E11] ${
          onOpenReviews ? 'cursor-pointer' : ''
        }`}
      >
        <img
          src={game.coverUrl}
          alt={game.name}
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
            !game.available ? 'opacity-45 grayscale' : ''
          }`}
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#13181F] via-[#13181F]/40 to-transparent" />

        <span
          className={`absolute top-2.5 left-2.5 rounded-lg px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase shadow-md ${platformMeta.badgeClass}`}
        >
          {platformMeta.shortLabel}
        </span>

        {showOffer ? (
          <span className="absolute top-2.5 right-2.5 rounded-lg border border-emerald-300/40 bg-[#107C10] px-2 py-1 text-[10px] font-extrabold tracking-wide text-white shadow-md">
            -{discountPercent}%
          </span>
        ) : (
          game.featured &&
          game.available && (
            <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg border border-amber-300/30 bg-black/70 px-2 py-1 text-[10px] font-semibold text-amber-300 backdrop-blur-sm">
              <Sparkles className="h-3 w-3" />
              <span>Top</span>
            </span>
          )
        )}

        {!game.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
            <span className="rounded-xl border border-red-400/40 bg-red-950/90 px-3.5 py-1.5 text-xs font-bold tracking-wide text-red-200 uppercase">
              Agotado
            </span>
          </div>
        )}

        {game.available && hasGiftGame && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-black/80 px-2 py-1 text-[10px] font-bold text-amber-300 shadow-md backdrop-blur-sm">
            <Gift className="h-3 w-3 shrink-0" />
            <span>+ Juego de regalo</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
        <div className="space-y-1.5">
          <h3
            onClick={() => onOpenReviews?.(game)}
            className={`font-display line-clamp-2 min-h-[2.75rem] text-sm font-semibold leading-snug text-white sm:text-base ${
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
                className="text-[11px] font-medium text-slate-400 underline-offset-2 hover:text-emerald-300 hover:underline"
              >
                Reseñas
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-white/5 bg-[#0B0E11]/80 px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-lg font-bold text-white sm:text-xl">
                {formatUsd(game.priceUsd)}
              </span>
              <span className="text-[11px] font-semibold tracking-wider text-emerald-400 uppercase">
                USD
              </span>
            </div>
            <div className="mt-0.5 text-xs font-semibold text-slate-300">
              {formatLocalPrice(game.priceUsd, settings)}
            </div>
          </div>

          {!game.available ? (
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-slate-500"
            >
              No disponible
            </button>
          ) : cartQuantity > 0 ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-[#107C10]/20 p-1">
              <button
                type="button"
                onClick={() => onUpdateQuantity(game.id, -1)}
                aria-label={`Quitar una unidad de ${game.name}`}
                className="flex h-8 w-9 items-center justify-center rounded-lg bg-[#13181F] text-white transition hover:bg-red-500/20 hover:text-red-300"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-emerald-300">
                {cartQuantity} en carrito
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(game.id, 1)}
                aria-label={`Agregar otra unidad de ${game.name}`}
                className="flex h-8 w-9 items-center justify-center rounded-lg bg-[#107C10] text-white transition hover:bg-emerald-600"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(game)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#107C10] py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-950/50 transition hover:bg-emerald-600 active:scale-[0.98] sm:text-sm"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Agregar al carrito</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
