import {
  ArrowUpDown,
  Check,
  Flame,
  Gamepad2,
  Gift,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

export type PlatformFilter = 'all' | 'deals' | 'featured' | 'gift';
export type ConsoleCompatFilter = 'all' | 'xs-only' | 'one-xs' | 'x360' | 'pc';
export type PriceRangeFilter = 'all' | 'under-10' | '10-25' | '25-45' | 'over-45';
export type SortOption =
  | 'featured'
  | 'discount-desc'
  | 'rating-desc'
  | 'price-asc'
  | 'price-desc'
  | 'newest'
  | 'name-asc';

interface PlatformFilterBarProps {
  selectedPlatform: PlatformFilter;
  onSelectPlatform: (platform: PlatformFilter) => void;
  countsByPlatform: Record<PlatformFilter, number>;
  compatFilter: ConsoleCompatFilter;
  onCompatFilterChange: (compat: ConsoleCompatFilter) => void;
  priceRange: PriceRangeFilter;
  onPriceRangeChange: (range: PriceRangeFilter) => void;
  onlyAvailable: boolean;
  onOnlyAvailableChange: (onlyAvailable: boolean) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  onResetFilters: () => void;
  visibleCount?: number;
}

export function PlatformFilterBar({
  selectedPlatform,
  onSelectPlatform,
  countsByPlatform,
  compatFilter,
  onCompatFilterChange,
  priceRange,
  onPriceRangeChange,
  onlyAvailable,
  onOnlyAvailableChange,
  sortBy,
  onSortChange,
  onResetFilters,
  visibleCount,
}: PlatformFilterBarProps) {
  const hasActiveSecondaryFilters =
    compatFilter !== 'all' || priceRange !== 'all' || onlyAvailable;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 md:flex-wrap md:overflow-visible md:pb-0">
          <button
            type="button"
            onClick={() => onSelectPlatform('all')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border px-3 py-1.5 text-xs font-semibold transition md:gap-2 md:rounded-xl md:px-3.5 md:py-2 md:text-sm ${
              selectedPlatform === 'all'
                ? 'border-emerald-400/50 bg-[#107C10] text-white shadow-lg shadow-emerald-950/50'
                : 'border-white/10 bg-[#13181F] text-slate-300 hover:border-white/20 hover:bg-[#181F29] hover:text-white'
            }`}
          >
            <span>Todos Xbox</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                selectedPlatform === 'all'
                  ? 'bg-black/25 text-white'
                  : 'bg-white/5 text-slate-400'
              }`}
            >
              {countsByPlatform.all}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectPlatform('deals')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border px-3 py-1.5 text-xs font-semibold transition md:rounded-xl md:px-3.5 md:py-2 md:text-sm ${
              selectedPlatform === 'deals'
                ? 'border-emerald-400/60 bg-gradient-to-r from-[#107C10] to-emerald-600 text-white shadow-lg shadow-emerald-950/60'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Ofertas Xbox</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                selectedPlatform === 'deals'
                  ? 'bg-black/25 text-white'
                  : 'bg-emerald-500/20 text-emerald-200'
              }`}
            >
              {countsByPlatform.deals}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectPlatform('featured')}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border px-3 py-1.5 text-xs font-semibold transition md:rounded-xl md:px-3.5 md:py-2 md:text-sm ${
              selectedPlatform === 'featured'
                ? 'border-white/25 bg-white text-slate-950 shadow-lg'
                : 'border-white/10 bg-[#13181F] text-slate-300 hover:border-white/20 hover:bg-[#181F29] hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Destacados</span>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                selectedPlatform === 'featured'
                  ? 'bg-slate-900/15 text-slate-900'
                  : 'bg-white/5 text-slate-400'
              }`}
            >
              {countsByPlatform.featured}
            </span>
          </button>

          {countsByPlatform.gift > 0 && (
            <button
              type="button"
              onClick={() => onSelectPlatform('gift')}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border px-3 py-1.5 text-xs font-semibold transition md:rounded-xl md:px-3.5 md:py-2 md:text-sm ${
                selectedPlatform === 'gift'
                  ? 'border-amber-300/60 bg-amber-500 font-bold text-slate-950 shadow-lg shadow-amber-950/40'
                  : 'border-amber-400/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              <span>Con regalo</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                  selectedPlatform === 'gift'
                    ? 'bg-black/20 text-slate-950'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {countsByPlatform.gift}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 md:justify-end">
          <span className="text-xs font-medium text-slate-400 md:hidden">
            {typeof visibleCount === 'number' ? `${visibleCount} juegos` : ''}
          </span>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 shrink-0 text-slate-400" />
            <select
              id="catalog-sort"
              name="sort"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Ordenar juegos"
              className="rounded-xl border border-white/10 bg-[#13181F] px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-emerald-500/60 focus:outline-none sm:py-2 sm:text-sm"
            >
              <option value="featured">Destacados / Interés</option>
              <option value="discount-desc">Mayor descuento (-%)</option>
              <option value="rating-desc">Mejor valorados (★)</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
              <option value="newest">Más recientes</option>
              <option value="name-asc">Nombre A-Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Secondary Filters: Console Compatibility, Price Range & Stock */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#13181F]/80 px-3 py-2 sm:px-3.5 sm:py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase sm:inline-flex">
            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-400" />
            <span>Filtros</span>
          </span>

          <div className="relative inline-flex items-center">
            <Gamepad2 className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-emerald-400" />
            <select
              id="catalog-compat-filter"
              value={compatFilter}
              onChange={(e) => onCompatFilterChange(e.target.value as ConsoleCompatFilter)}
              aria-label="Filtrar por plataforma compatible"
              className={`rounded-xl border py-1.5 pr-2.5 pl-8 text-xs font-semibold transition focus:border-emerald-500/60 focus:outline-none ${
                compatFilter !== 'all'
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/10 bg-[#0B0E11] text-slate-200'
              }`}
            >
              <option value="all">Todas las consolas</option>
              <option value="xs-only">Solo Series X|S</option>
              <option value="one-xs">Xbox One + Series X|S</option>
              <option value="x360">Xbox 360 (Retro)</option>
              <option value="pc">Incluye PC</option>
            </select>
          </div>

          <select
            id="catalog-price-filter"
            value={priceRange}
            onChange={(e) => onPriceRangeChange(e.target.value as PriceRangeFilter)}
            aria-label="Filtrar por rango de precio"
            className={`rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition focus:border-emerald-500/60 focus:outline-none ${
              priceRange !== 'all'
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                : 'border-white/10 bg-[#0B0E11] text-slate-200'
            }`}
          >
            <option value="all">Cualquier precio</option>
            <option value="under-10">Hasta $10 USD</option>
            <option value="10-25">$10 – $25 USD</option>
            <option value="25-45">$25 – $45 USD</option>
            <option value="over-45">Más de $45 USD</option>
          </select>

          <button
            type="button"
            onClick={() => onOnlyAvailableChange(!onlyAvailable)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              onlyAvailable
                ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                : 'border-white/10 bg-[#0B0E11] text-slate-300 hover:border-white/20 hover:text-white'
            }`}
          >
            {onlyAvailable && <Check className="h-3 w-3 text-emerald-300" />}
            <span>Solo disponibles</span>
          </button>

          {hasActiveSecondaryFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Limpiar</span>
            </button>
          )}
        </div>

        <span className="hidden text-xs font-medium text-slate-400 md:inline">
          {typeof visibleCount === 'number'
            ? `${visibleCount} ${visibleCount === 1 ? 'resultado' : 'resultados'}`
            : ''}
        </span>
      </div>
    </div>
  );
}
