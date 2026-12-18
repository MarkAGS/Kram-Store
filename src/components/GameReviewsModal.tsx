import { FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  Gift,
  MessageSquarePlus,
  Minus,
  Monitor,
  Plus,
  Send,
  ShoppingCart,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { addGameReview } from '../services/reviewService';
import {
  CompatiblePlatform,
  Game,
  GameOfficialMeta,
  GameReview,
  StoreSettings,
} from '../types/catalog';
import { formatLocalPrice, formatUsd } from '../utils/formatters';
import {
  COMPATIBLE_PLATFORM_META,
  getCoverPlatformBadge,
  resolveGameCompatiblePlatforms,
} from '../utils/platformCompatibility';

interface GameReviewsModalProps {
  game: Game;
  settings: StoreSettings;
  officialMeta?: GameOfficialMeta;
  compatiblePlatforms?: CompatiblePlatform[];
  optimizedXs?: boolean;
  reviews: GameReview[];
  discountPercent?: number;
  hasGiftGame?: boolean;
  minOrderUsd?: number;
  minOrderDiscountPct?: number;
  cartQuantity: number;
  onAdd: (game: Game) => void;
  onUpdateQuantity: (gameId: string, delta: number) => void;
  onClose: () => void;
}

function renderStars(score: number, sizeClass = 'h-3.5 w-3.5') {
  const filledCount = Math.round(Math.min(5, Math.max(0, score)));
  return (
    <div className="inline-flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, idx) => (
        <Star
          key={idx}
          className={`${sizeClass} ${
            idx < filledCount
              ? 'fill-amber-400 text-amber-400'
              : 'fill-transparent text-slate-600'
          }`}
        />
      ))}
    </div>
  );
}

function formatReviewDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function GameReviewsModal({
  game,
  settings,
  officialMeta,
  compatiblePlatforms,
  optimizedXs = false,
  reviews,
  discountPercent = 0,
  hasGiftGame = false,
  minOrderUsd = 0,
  minOrderDiscountPct = 0,
  cartQuantity,
  onAdd,
  onUpdateQuantity,
  onClose,
}: GameReviewsModalProps) {
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const resolvedPlatforms = useMemo(
    () =>
      compatiblePlatforms && compatiblePlatforms.length > 0
        ? compatiblePlatforms
        : resolveGameCompatiblePlatforms(game, officialMeta),
    [compatiblePlatforms, game, officialMeta]
  );
  const coverBadge = getCoverPlatformBadge(resolvedPlatforms);
  const isOptimizedXs = Boolean(optimizedXs || officialMeta?.optimizedXs);
  const showOffer = game.available && discountPercent >= 10;

  const customerAvg = useMemo(() => {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    return Number((sum / reviews.length).toFixed(1));
  }, [reviews]);

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(false);
    setSubmitting(true);

    try {
      await addGameReview({
        gameId: game.id,
        author,
        rating,
        comment,
      });
      setAuthor('');
      setRating(5);
      setComment('');
      setSubmittedNotice(true);
      setTimeout(() => setSubmittedNotice(false), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo publicar tu reseña.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-reviews-title"
        className="animate-sheet-up relative z-10 max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl rounded-b-none border border-white/10 bg-[#13181F] p-4 pb-6 shadow-2xl sm:animate-none sm:rounded-2xl sm:p-6"
      >
        <div
          className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20 sm:hidden"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalles y reseñas"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-[96px_1fr] gap-3.5 sm:grid-cols-[180px_1fr] sm:gap-5">
          <div className="relative aspect-[3/4] w-full shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0B0E11] sm:row-span-2">
            <img
              src={game.coverUrl}
              alt={game.name}
              className="h-full w-full object-cover"
            />
            <span
              title={coverBadge.tooltip}
              className={`absolute top-2.5 left-2.5 hidden max-w-[calc(100%-3.5rem)] truncate rounded-lg px-2 py-0.5 text-[10px] font-bold uppercase backdrop-blur-sm sm:inline-block ${coverBadge.badgeClass}`}
            >
              {coverBadge.compactLabel}
            </span>
            {showOffer && (
              <span className="absolute top-1.5 right-1.5 rounded-md border border-emerald-300/40 bg-[#107C10] px-1.5 py-0.5 text-[9px] font-extrabold text-white sm:top-2.5 sm:right-2.5 sm:rounded-lg sm:px-2 sm:text-[10px]">
                -{discountPercent}%
              </span>
            )}
            {game.available && hasGiftGame && (
              <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md border border-amber-300/40 bg-black/85 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 sm:bottom-2.5 sm:left-2.5 sm:rounded-lg sm:px-2 sm:py-1 sm:text-[10px]">
                <Gift className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" />
                <span className="sm:hidden">+ Regalo</span>
                <span className="hidden sm:inline">+ Juego de regalo</span>
              </span>
            )}
          </div>

          <div className="flex flex-col justify-center gap-2 pr-7 sm:justify-start sm:gap-2.5 sm:pr-8">
            <h2
              id="game-reviews-title"
              className="font-display text-lg font-bold leading-snug text-white sm:text-2xl"
            >
              {game.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 sm:text-xs">
              {officialMeta?.publisher && <span>{officialMeta.publisher}</span>}
              {officialMeta?.publisher && officialMeta?.releaseYear ? <span>•</span> : null}
              {officialMeta?.releaseYear ? <span>{officialMeta.releaseYear}</span> : null}
              {(officialMeta?.publisher || officialMeta?.releaseYear) && game.deliveryMethod ? (
                <span>•</span>
              ) : null}
              {game.deliveryMethod && <span>{game.deliveryMethod}</span>}
            </div>

            {officialMeta && officialMeta.avgRating > 0 && (
              <div className="inline-flex w-fit flex-wrap items-center gap-1.5 rounded-xl border border-amber-400/20 bg-[#0B0E11] px-2.5 py-1.5 text-[11px] sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                {renderStars(officialMeta.avgRating)}
                <span className="font-bold text-amber-300">
                  {officialMeta.avgRating.toFixed(1)} / 5
                </span>
                {officialMeta.ratingCount > 0 && (
                  <span className="text-slate-400">
                    ({officialMeta.ratingCount.toLocaleString('en-US')})
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="col-span-2 flex flex-col gap-3 sm:col-span-1 sm:col-start-2 sm:gap-4 sm:pr-8">
            <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#0B0E11]/85 p-2.5 sm:p-3">
              <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Plataformas compatibles
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {resolvedPlatforms.map((plat) => {
                  const style = COMPATIBLE_PLATFORM_META[plat];
                  const isPc = plat === 'PC';
                  return (
                    <span
                      key={plat}
                      title={style.description}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-bold ${style.pillClass}`}
                    >
                      {isPc ? (
                        <Monitor className="h-3 w-3 shrink-0" />
                      ) : (
                        <Gamepad2 className="h-3 w-3 shrink-0" />
                      )}
                      <span>{style.label}</span>
                    </span>
                  );
                })}
                {isOptimizedXs && resolvedPlatforms.includes('Xbox Series X|S') && (
                  <span
                    title="Optimizado para aprovechar Xbox Series X|S"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-950/70 px-2 py-1 text-[11px] font-semibold text-emerald-300"
                  >
                    <Sparkles className="h-3 w-3 shrink-0" />
                    <span>Optimizado X|S</span>
                  </span>
                )}
              </div>
            </div>

            {officialMeta?.summary && (
              <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                {officialMeta.summary}
              </p>
            )}

            {game.available && minOrderUsd > 0 && game.priceUsd < minOrderUsd && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
                Juego disponible bajo consumo mínimo de{' '}
                <span className="font-bold text-amber-300">{formatUsd(minOrderUsd)} USD</span>.
                {minOrderDiscountPct > 0
                  ? ` Al completarlo con otros títulos obtienes ${minOrderDiscountPct}% de descuento automático.`
                  : ' Puedes combinarlo con otros títulos del catálogo para completar tu pedido.'}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0E11] p-3 sm:p-3.5">
              <div>
                <div className="font-display text-xl font-bold text-white">
                  {formatUsd(game.priceUsd)} <span className="text-xs text-emerald-400">USD</span>
                </div>
                <div className="text-xs font-semibold text-slate-300">
                  {formatLocalPrice(game.priceUsd, settings)}
                </div>
              </div>

              {!game.available ? (
                <span className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-400">
                  No disponible
                </span>
              ) : cartQuantity > 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-[#107C10]/20 p-1">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(game.id, -1)}
                    aria-label="Disminuir cantidad"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#13181F] text-white hover:bg-red-500/20 hover:text-red-300"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="px-2 text-xs font-bold text-emerald-300">
                    {cartQuantity} en carrito
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(game.id, 1)}
                    aria-label="Aumentar cantidad"
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#107C10] text-white hover:bg-emerald-600"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onAdd(game)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#107C10] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 sm:text-sm"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>Agregar al carrito</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-5 border-t border-white/10 pt-5 md:grid-cols-[1fr_290px]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white sm:text-base">
                Reseñas de compradores ({reviews.length})
              </h3>
              {reviews.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  {renderStars(customerAvg, 'h-3 w-3')}
                  <span>{customerAvg.toFixed(1)} promedio</span>
                </div>
              )}
            </div>

            {reviews.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-5 text-center text-xs text-slate-400">
                Aún no hay reseñas de compradores para este título. ¡Deja la primera opinión!
              </div>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="space-y-1.5 rounded-xl border border-white/10 bg-[#0B0E11] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{rev.author}</span>
                      <span className="text-[11px] text-slate-500">
                        {formatReviewDate(rev.createdAt)}
                      </span>
                    </div>
                    <div>{renderStars(rev.rating, 'h-3 w-3')}</div>
                    <p className="text-xs leading-relaxed text-slate-300">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmitReview}
            className="h-fit space-y-3 rounded-xl border border-emerald-500/25 bg-[#0B0E11] p-4"
          >
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-emerald-400" />
              <h4 className="font-display text-sm font-bold text-white">Deja tu reseña</h4>
            </div>

            <div>
              <span className="mb-1 block text-[11px] font-semibold text-slate-300">
                Calificación
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRating(starVal)}
                    aria-label={`Calificar con ${starVal} estrellas`}
                    className="rounded-lg p-1 transition hover:bg-white/5"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        starVal <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'fill-transparent text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="review-author"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                Nombre o Gamertag *
              </label>
              <input
                id="review-author"
                name="author"
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Ej: CarlosX / PlayerOne"
                className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="review-comment"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                Tu opinión *
              </label>
              <textarea
                id="review-comment"
                name="comment"
                required
                minLength={5}
                maxLength={500}
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="¿Qué te pareció el juego o la atención?"
                className="w-full rounded-xl border border-white/10 bg-[#13181F] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-300">
                {error}
              </div>
            )}

            {submittedNotice && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>¡Reseña publicada!</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#107C10] py-2.5 text-xs font-bold text-white transition hover:bg-emerald-600 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{submitting ? 'Publicando...' : 'Publicar reseña'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
