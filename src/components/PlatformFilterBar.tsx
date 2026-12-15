import { ArrowUpDown, Flame, Gift, Sparkles } from 'lucide-react';

export type PlatformFilter = 'all' | 'deals' | 'featured' | 'gift';
export type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'name-asc';

interface PlatformFilterBarProps {
  selectedPlatform: PlatformFilter;
  onSelectPlatform: (platform: PlatformFilter) => void;
  countsByPlatform: Record<PlatformFilter, number>;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
}

export function PlatformFilterBar({
  selectedPlatform,
  onSelectPlatform,
  countsByPlatform,
  sortBy,
  onSortChange,
}: PlatformFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectPlatform('all')}
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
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
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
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
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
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
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              selectedPlatform === 'gift'
                ? 'border-amber-300/60 bg-amber-500 text-slate-950 font-bold shadow-lg shadow-amber-950/40'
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

      <div className="flex items-center gap-2 self-start sm:self-auto">
        <ArrowUpDown className="h-4 w-4 text-slate-400" />
        <select
          value={sortBy}
          onChange={(e) => onSortChange(e.target.value as SortOption)}
          aria-label="Ordenar juegos"
          className="rounded-xl border border-white/10 bg-[#13181F] px-3 py-2 text-xs font-medium text-slate-200 focus:border-emerald-500/60 focus:outline-none sm:text-sm"
        >
          <option value="newest">Más recientes</option>
          <option value="price-asc">Menor precio</option>
          <option value="price-desc">Mayor precio</option>
          <option value="name-asc">Nombre A-Z</option>
        </select>
      </div>
    </div>
  );
}
