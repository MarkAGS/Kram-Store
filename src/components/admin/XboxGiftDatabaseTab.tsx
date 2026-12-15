import { useMemo, useState } from 'react';
import { CheckCircle2, Gift, Plus, Search } from 'lucide-react';
import { createGame } from '../../services/catalogService';
import { StoreSettings } from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import { calculateGamePricing, GiftGameCandidate } from '../../utils/pricingEngine';

interface XboxGiftDatabaseTabProps {
  reserveGames: GiftGameCandidate[];
  existingXboxIds: Set<string>;
  rawSettings: StoreSettings;
  effectiveSettings: StoreSettings;
}

type MaxPriceFilter = 'all' | '30' | '50' | '100' | '200' | 'deals';

export function XboxGiftDatabaseTab({
  reserveGames,
  existingXboxIds,
  rawSettings,
  effectiveSettings,
}: XboxGiftDatabaseTabProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MaxPriceFilter>('all');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [promotingId, setPromotingId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const under50 = reserveGames.filter((g) => g.priceTry <= 50).length;
    const under100 = reserveGames.filter((g) => g.priceTry <= 100).length;
    const under200 = reserveGames.filter((g) => g.priceTry <= 200).length;
    return {
      total: reserveGames.length,
      under50,
      under100,
      under200,
    };
  }, [reserveGames]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reserveGames.filter((g) => {
      if (filter === '30' && g.priceTry > 30) return false;
      if (filter === '50' && g.priceTry > 50) return false;
      if (filter === '100' && g.priceTry > 100) return false;
      if (filter === '200' && g.priceTry > 200) return false;
      if (filter === 'deals' && !(g.msrpTry > g.priceTry)) return false;
      if (q && !g.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [reserveGames, search, filter]);

  const visibleItems = filtered.slice(0, visibleLimit);

  const handlePromote = async (item: GiftGameCandidate) => {
    const id = item.xboxProductId ?? item.id;
    setPromotingId(id);
    try {
      const pricing = calculateGamePricing(
        {
          priceUsd: item.refPriceUsd > 0 ? item.refPriceUsd : 14.99,
          priceMode: 'auto-tr',
          priceTry: item.priceTry,
          msrpTry: item.msrpTry,
          refPriceUsd: item.refPriceUsd,
        },
        rawSettings.turkeyPricing
      );

      await createGame({
        name: item.name,
        priceUsd: pricing.finalPriceUsd,
        coverUrl: item.coverUrl,
        platform: 'xbox',
        deliveryMethod: rawSettings.defaultDeliveryMethod || 'Giftcard / Recarga',
        available: true,
        featured: false,
        priceMode: 'auto-tr',
        xboxProductId: item.xboxProductId ?? '',
        priceTry: item.priceTry,
        msrpTry: item.msrpTry,
        refPriceUsd: item.refPriceUsd,
      });
    } finally {
      setPromotingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-400/25 bg-[#13181F] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-amber-400" />
              <h2 className="font-display text-lg font-bold text-white">
                Base de Regalos Xbox (Series X|S, One &amp; 360) ({stats.total} títulos)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Mitad de reserva (50%) de Microsoft Store Turquía usada automáticamente para completar y redondear el sobrante de tus giftcards mientras el catálogo público muestra el Top 50% más popular, vendido y descargado. Si quieres publicar alguno aparte, pulsa &quot;Publicar en catálogo&quot;.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3">
            <div className="text-[11px] text-slate-400">Total reserva</div>
            <div className="mt-0.5 font-display text-xl font-bold text-white">{stats.total}</div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3">
            <div className="text-[11px] text-slate-400">Hasta 50 ₺</div>
            <div className="mt-0.5 font-display text-xl font-bold text-amber-300">
              {stats.under50}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3">
            <div className="text-[11px] text-slate-400">Hasta 100 ₺</div>
            <div className="mt-0.5 font-display text-xl font-bold text-emerald-400">
              {stats.under100}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0B0E11] p-3">
            <div className="text-[11px] text-slate-400">Hasta 200 ₺</div>
            <div className="mt-0.5 font-display text-xl font-bold text-sky-300">
              {stats.under200}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(40);
              }}
              placeholder="Buscar en base de regalos..."
              className="w-full rounded-xl border border-white/10 bg-[#0B0E11] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-amber-400/60 focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: '30', label: '≤ 30 ₺' },
                { id: '50', label: '≤ 50 ₺' },
                { id: '100', label: '≤ 100 ₺' },
                { id: '200', label: '≤ 200 ₺' },
                { id: 'deals', label: 'En oferta' },
              ] as { id: MaxPriceFilter; label: string }[]
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setFilter(pill.id);
                  setVisibleLimit(40);
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  filter === pill.id
                    ? 'border-amber-400/60 bg-amber-500 text-slate-950'
                    : 'border-white/10 bg-[#0B0E11] text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#13181F]">
        {visibleItems.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No hay juegos en la base de regalos con ese filtro.
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {visibleItems.map((item) => {
              const xid = (item.xboxProductId ?? '').toUpperCase();
              const alreadyPublished = Boolean(xid && existingXboxIds.has(xid));
              const discountPct =
                item.msrpTry > item.priceTry
                  ? Math.round(((item.msrpTry - item.priceTry) / item.msrpTry) * 100)
                  : 0;
              const pricing = calculateGamePricing(
                {
                  priceUsd: item.refPriceUsd > 0 ? item.refPriceUsd : 14.99,
                  priceMode: 'auto-tr',
                  priceTry: item.priceTry,
                  msrpTry: item.msrpTry,
                  refPriceUsd: item.refPriceUsd,
                },
                rawSettings.turkeyPricing
              );

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <img
                      src={item.coverUrl}
                      alt={item.name}
                      loading="lazy"
                      decoding="async"
                      className="h-16 w-12 shrink-0 rounded-lg bg-[#0B0E11] object-cover"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            item.consoleLabel === 'Xbox 360'
                              ? 'border border-emerald-400/35 bg-emerald-950/80 text-emerald-300'
                              : 'bg-[#107C10]/90 text-white'
                          }`}
                        >
                          {item.consoleLabel || 'Xbox One / Series X|S'}
                        </span>
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                          TR: {item.priceTry.toFixed(2)} ₺
                          {discountPct >= 10 ? ` (-${discountPct}%)` : ''}
                        </span>
                        {alreadyPublished && (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>En catálogo público</span>
                          </span>
                        )}
                      </div>

                      <h3 className="truncate font-display text-sm font-bold text-white">
                        {item.name}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                        <span>
                          Si se vendiera: <strong className="text-white">{formatUsd(pricing.finalPriceUsd)}</strong> ({formatLocalPrice(pricing.finalPriceUsd, effectiveSettings)})
                        </span>
                        {item.refPriceUsd > 0 && (
                          <span className="text-sky-300/90">
                            • Ref. USA: {formatUsd(item.refPriceUsd)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!alreadyPublished && (
                    <button
                      type="button"
                      disabled={promotingId === xid}
                      onClick={() => void handlePromote(item)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        {promotingId === xid ? 'Publicando...' : 'Publicar en catálogo'}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {visibleItems.length < filtered.length && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + 40)}
            className="rounded-xl border border-white/10 bg-[#13181F] px-5 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
          >
            Mostrar más ({filtered.length - visibleItems.length} restantes)
          </button>
        </div>
      )}
    </div>
  );
}
