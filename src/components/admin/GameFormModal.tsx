import { ChangeEvent, FormEvent, useState } from 'react';
import {
  Gamepad2,
  Gift,
  ImagePlus,
  Link as LinkIcon,
  Loader2,
  Monitor,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_COVER_URL } from '../../data/defaultSettings';
import {
  fetchXboxProductById,
  searchXboxTurkeyGames,
  XboxSearchResult,
} from '../../services/xboxLiveSyncService';
import {
  CompatiblePlatform,
  Game,
  GameInput,
  GameOfficialMeta,
  GamePriceMode,
  Platform,
  StoreSettings,
} from '../../types/catalog';
import { formatLocalPrice, formatUsd } from '../../utils/formatters';
import { compressCoverImage } from '../../utils/imageCompress';
import {
  ALL_COMPATIBLE_PLATFORMS,
  COMPATIBLE_PLATFORM_META,
  getCoverPlatformBadge,
  normalizeCompatiblePlatforms,
  resolveGameCompatiblePlatforms,
} from '../../utils/platformCompatibility';
import { calculateGamePricing, GiftGameCandidate } from '../../utils/pricingEngine';

interface GameFormModalProps {
  initialGame: Game | null;
  initialOfficialMeta?: GameOfficialMeta;
  settings: StoreSettings;
  giftPool?: GiftGameCandidate[];
  onClose: () => void;
  onSubmit: (data: GameInput) => Promise<void>;
}

export function GameFormModal({
  initialGame,
  initialOfficialMeta,
  settings,
  giftPool = [],
  onClose,
  onSubmit,
}: GameFormModalProps) {
  const [name, setName] = useState(initialGame?.name ?? '');
  const [priceMode, setPriceMode] = useState<GamePriceMode>(
    initialGame?.priceMode ?? 'auto-tr'
  );
  const [priceUsd, setPriceUsd] = useState(initialGame ? String(initialGame.priceUsd) : '');
  const [priceTry, setPriceTry] = useState(
    initialGame && initialGame.priceTry > 0 ? String(initialGame.priceTry) : ''
  );
  const [msrpTry, setMsrpTry] = useState(
    initialGame && initialGame.msrpTry > 0 ? String(initialGame.msrpTry) : ''
  );
  const [refPriceUsd, setRefPriceUsd] = useState(
    initialGame && initialGame.refPriceUsd > 0 ? String(initialGame.refPriceUsd) : ''
  );
  const [xboxProductId, setXboxProductId] = useState(initialGame?.xboxProductId ?? '');
  const platform: Platform = 'xbox';
  const [compatiblePlatforms, setCompatiblePlatforms] = useState<CompatiblePlatform[]>(() =>
    initialGame
      ? resolveGameCompatiblePlatforms(initialGame, initialOfficialMeta)
      : ['Xbox Series X|S', 'Xbox One']
  );
  const [coverUrl, setCoverUrl] = useState(
    initialGame?.coverUrl ?? DEFAULT_COVER_URL
  );
  const [coverMode, setCoverMode] = useState<'url' | 'upload'>(
    initialGame?.coverUrl.startsWith('data:') ? 'upload' : 'url'
  );
  const [deliveryMethod, setDeliveryMethod] = useState(
    initialGame?.deliveryMethod ?? settings.defaultDeliveryMethod
  );
  const [available, setAvailable] = useState(initialGame?.available ?? true);
  const [featured, setFeatured] = useState(initialGame?.featured ?? false);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [xboxSearchQuery, setXboxSearchQuery] = useState(initialGame?.name ?? '');
  const [searchingXbox, setSearchingXbox] = useState(false);
  const [loadingById, setLoadingById] = useState(false);
  const [xboxResults, setXboxResults] = useState<XboxSearchResult[]>([]);
  const [xboxSearchError, setXboxSearchError] = useState<string | null>(null);

  const handleXboxSearch = async () => {
    const q = xboxSearchQuery.trim() || name.trim();
    if (q.length < 2) {
      setXboxSearchError('Escribe al menos 2 letras para buscar en Xbox Store Turquía.');
      return;
    }
    setXboxSearchError(null);
    setSearchingXbox(true);
    try {
      const results = await searchXboxTurkeyGames(q);
      setXboxResults(results);
      if (results.length === 0) {
        setXboxSearchError('No se encontraron juegos con precio activo en Xbox Turquía.');
      }
    } catch (err) {
      setXboxSearchError(
        err instanceof Error ? err.message : 'No se pudo buscar en Xbox Store Turquía.'
      );
    } finally {
      setSearchingXbox(false);
    }
  };

  const handleApplyXboxResult = (item: XboxSearchResult) => {
    if (!name.trim()) setName(item.title);
    setXboxProductId(item.xboxProductId);
    if (item.coverUrl) {
      setCoverUrl(item.coverUrl);
      setCoverMode('url');
    }
    if (item.priceTry > 0) setPriceTry(String(item.priceTry));
    if (item.msrpTry > 0) setMsrpTry(String(item.msrpTry));
    if (item.refPriceUsd > 0) setRefPriceUsd(String(item.refPriceUsd));
    if (item.compatiblePlatforms && item.compatiblePlatforms.length > 0) {
      setCompatiblePlatforms(normalizeCompatiblePlatforms(item.compatiblePlatforms));
    }
    setXboxResults([]);
    setXboxSearchError(null);
  };

  const handleToggleCompatiblePlatform = (plat: CompatiblePlatform) => {
    setCompatiblePlatforms((prev) => {
      if (prev.includes(plat)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== plat);
      }
      return normalizeCompatiblePlatforms([...prev, plat]);
    });
  };

  const handleLoadByXboxId = async () => {
    setXboxSearchError(null);
    setError(null);
    setLoadingById(true);
    try {
      const item = await fetchXboxProductById(xboxProductId);
      if (!item) {
        setError('No se encontró ningún producto con ese Xbox Store ID.');
        return;
      }
      handleApplyXboxResult(item);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar la carátula ni el precio por ID.'
      );
    } finally {
      setLoadingById(false);
    }
  };

  const numericUsd = Number.parseFloat(priceUsd);
  const numericTry = Number.parseFloat(priceTry);
  const numericMsrpTry = Number.parseFloat(msrpTry);
  const numericRefUsd = Number.parseFloat(refPriceUsd);

  const safeManualUsd = Number.isFinite(numericUsd) && numericUsd >= 0 ? numericUsd : 0;
  const safeTry = Number.isFinite(numericTry) && numericTry >= 0 ? numericTry : 0;
  const safeMsrpTry = Number.isFinite(numericMsrpTry) && numericMsrpTry >= 0 ? numericMsrpTry : 0;
  const safeRefUsd = Number.isFinite(numericRefUsd) && numericRefUsd >= 0 ? numericRefUsd : 0;

  const liveBreakdown = calculateGamePricing(
    {
      id: initialGame?.id,
      xboxProductId,
      priceUsd: safeManualUsd,
      priceMode,
      priceTry: safeTry,
      msrpTry: safeMsrpTry,
      refPriceUsd: safeRefUsd,
    },
    settings.turkeyPricing,
    giftPool
  );

  const previewUsd =
    priceMode === 'auto-tr' && safeTry > 0
      ? liveBreakdown.finalPriceUsd
      : safeManualUsd;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setCompressing(true);
    try {
      const dataUrl = await compressCoverImage(file);
      setCoverUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar la imagen.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Ingresa el nombre del juego.');
      return;
    }

    if (priceMode === 'auto-tr') {
      if (safeTry <= 0) {
        setError('Ingresa el precio en Liras Turcas (TRY) mayor a 0 para cálculo automático.');
        return;
      }
    } else if (!Number.isFinite(numericUsd) || numericUsd < 0) {
      setError('Ingresa un precio válido en USD.');
      return;
    }

    if (!coverUrl.trim()) {
      setError('Agrega la carátula mediante URL o subiendo una imagen.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        priceUsd: Number(previewUsd.toFixed(2)),
        coverUrl: coverUrl.trim(),
        platform,
        compatiblePlatforms: normalizeCompatiblePlatforms(compatiblePlatforms),
        deliveryMethod: deliveryMethod.trim(),
        available,
        featured,
        priceMode,
        xboxProductId: xboxProductId.trim(),
        priceTry: Number(safeTry.toFixed(2)),
        msrpTry: Number(safeMsrpTry.toFixed(2)),
        refPriceUsd: Number(safeRefUsd.toFixed(2)),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el juego.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-sheet-up relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl rounded-b-none border border-white/10 bg-[#13181F] p-4 pb-6 shadow-2xl sm:animate-none sm:rounded-2xl sm:p-6">
        <div
          className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20 sm:hidden"
          aria-hidden="true"
        />
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5 sm:pb-4">
          <h2 className="font-display text-lg font-bold text-white">
            {initialGame ? 'Editar juego' : 'Nuevo juego en catálogo'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 grid gap-6 md:grid-cols-[1fr_190px]">
          <div className="space-y-4">
            <div>
              <label htmlFor="game-name" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Nombre del juego *
              </label>
              <input
                id="game-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Cyberpunk 2077"
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">
                Modo de precio
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPriceMode('auto-tr')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    priceMode === 'auto-tr'
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : 'border-white/10 bg-[#0B0E11] text-slate-400 hover:text-white'
                  }`}
                >
                  Automático Xbox Turquía (TRY)
                </button>
                <button
                  type="button"
                  onClick={() => setPriceMode('manual')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    priceMode === 'manual'
                      ? 'border-emerald-500/60 bg-[#107C10]/20 text-emerald-200'
                      : 'border-white/10 bg-[#0B0E11] text-slate-400 hover:text-white'
                  }`}
                >
                  Precio Fijo Manual (USD)
                </button>
              </div>
            </div>

            {priceMode === 'auto-tr' ? (
              <div className="space-y-3 rounded-xl border border-amber-400/25 bg-amber-500/5 p-3.5">
                <div className="space-y-2 border-b border-white/10 pb-3">
                  <span className="block text-[11px] font-semibold text-sky-300">
                    Buscar en Xbox Store Turquía (autocompletar ID y precios)
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={xboxSearchQuery}
                      onChange={(e) => setXboxSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleXboxSearch();
                        }
                      }}
                      placeholder="Ej: Elden Ring, Halo Infinite..."
                      className="flex-1 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleXboxSearch()}
                      disabled={searchingXbox}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/30 disabled:opacity-60"
                    >
                      {searchingXbox ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                      <span>{searchingXbox ? 'Buscando...' : 'Buscar'}</span>
                    </button>
                  </div>

                  {xboxSearchError && (
                    <p className="text-[11px] text-amber-300">{xboxSearchError}</p>
                  )}

                  {xboxResults.length > 0 && (
                    <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-[#0B0E11] p-1.5">
                      {xboxResults.map((item) => (
                        <button
                          key={item.xboxProductId}
                          type="button"
                          onClick={() => handleApplyXboxResult(item)}
                          className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-white/10"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.coverUrl && (
                              <img
                                src={item.coverUrl}
                                alt={item.title}
                                className="h-10 w-7.5 shrink-0 rounded object-cover bg-[#13181F]"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-white">{item.title}</div>
                              <div className="font-mono text-[10px] text-slate-400">
                                ID: {item.xboxProductId}
                              </div>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="font-semibold text-amber-300">
                              {item.priceTry > 0 ? `${item.priceTry.toFixed(2)} ₺` : 'Sin precio TR'}
                            </div>
                            <div className="text-[10px] text-sky-300">
                              {item.refPriceUsd > 0 ? `USA: $${item.refPriceUsd.toFixed(2)}` : ''}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="game-try" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Precio Turquía (₺) *
                    </label>
                    <input
                      id="game-try"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={priceTry}
                      onChange={(e) => setPriceTry(e.target.value)}
                      placeholder="599.70"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="game-msrp-try" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Sin oferta (₺)
                    </label>
                    <input
                      id="game-msrp-try"
                      type="number"
                      step="0.01"
                      min="0"
                      value={msrpTry}
                      onChange={(e) => setMsrpTry(e.target.value)}
                      placeholder="1999.00"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="game-ref-usd" className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Ref. USA / GG.deals ($)
                    </label>
                    <input
                      id="game-ref-usd"
                      type="number"
                      step="0.01"
                      min="0"
                      value={refPriceUsd}
                      onChange={(e) => setRefPriceUsd(e.target.value)}
                      placeholder="17.99"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg bg-[#0B0E11] px-3 py-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-400">
                      Costo: <strong className="text-white">{formatUsd(liveBreakdown.baseCostUsd)}</strong> ({liveBreakdown.giftcardPack.summaryLabel})
                    </span>
                    <span className="font-semibold text-emerald-400">
                      Ganancia: +{formatUsd(liveBreakdown.appliedMarginUsd)} → Venta: {formatUsd(previewUsd)}
                    </span>
                  </div>
                  {(liveBreakdown.giftcardPack.leftoverTry > 0 || liveBreakdown.suggestedGiftGame) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-1 text-[11px]">
                      <span className="text-slate-400">
                        Sobrante: {liveBreakdown.giftcardPack.leftoverTry.toFixed(2)} ₺
                      </span>
                      {liveBreakdown.suggestedGiftGame && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                          <Gift className="h-3 w-3" />
                          <span>
                            Regalo: {liveBreakdown.suggestedGiftGame.name} (
                            {liveBreakdown.suggestedGiftGame.priceTry.toFixed(2)} ₺)
                          </span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="game-price" className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Precio en USD *
                  </label>
                  <input
                    id="game-price"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(e.target.value)}
                    placeholder="29.99"
                    className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] font-medium text-emerald-400">
                    Equivalente local: {formatLocalPrice(previewUsd, settings)}
                  </p>
                </div>

                <div>
                  <label htmlFor="game-ref-manual" className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Ref. USA / GG.deals (opcional)
                  </label>
                  <input
                    id="game-ref-manual"
                    type="number"
                    step="0.01"
                    min="0"
                    value={refPriceUsd}
                    onChange={(e) => setRefPriceUsd(e.target.value)}
                    placeholder="59.99"
                    className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="space-y-3 rounded-xl border border-white/10 bg-[#0B0E11]/60 p-3.5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Plataformas compatibles (etiqueta en carátula y descripción)
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    Selecciona al menos 1
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_COMPATIBLE_PLATFORMS.map((plat) => {
                    const active = compatiblePlatforms.includes(plat);
                    const meta = COMPATIBLE_PLATFORM_META[plat];
                    const isPc = plat === 'PC';
                    return (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => handleToggleCompatiblePlatform(plat)}
                        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition sm:gap-2 sm:px-3 sm:text-xs ${
                          active
                            ? meta.pillClass
                            : 'border-white/10 bg-[#0B0E11] text-slate-400 hover:border-white/20 hover:text-slate-200'
                        }`}
                      >
                        {isPc ? (
                          <Monitor className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="game-xbox-id" className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Xbox Store ID (carátula, plataformas y precio auto)
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="game-xbox-id"
                    type="text"
                    value={xboxProductId}
                    onChange={(e) => setXboxProductId(e.target.value)}
                    placeholder="Ej: BX3M8L83BBRW"
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0B0E11] px-3 py-2.5 text-xs font-mono text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleLoadByXboxId()}
                    disabled={loadingById || !xboxProductId.trim()}
                    title="Cargar carátula HD, plataformas y precios desde Microsoft Store por ID"
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-50"
                  >
                    {loadingById ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    <span>Cargar por ID</span>
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Carátula del juego *
              </label>
              <div className="mb-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setCoverMode('url')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    coverMode === 'url'
                      ? 'border-emerald-500/50 bg-[#107C10]/20 text-emerald-300'
                      : 'border-white/10 bg-[#0B0E11] text-slate-400 hover:text-white'
                  }`}
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                  <span>Pegar URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCoverMode('upload')}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    coverMode === 'upload'
                      ? 'border-emerald-500/50 bg-[#107C10]/20 text-emerald-300'
                      : 'border-white/10 bg-[#0B0E11] text-slate-400 hover:text-white'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Subir imagen</span>
                </button>
              </div>

              {coverMode === 'url' ? (
                <input
                  type="text"
                  value={coverUrl.startsWith('data:') ? '' : coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="https://... (deja vacío si usas carátula por defecto o subida)"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                />
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/20 bg-[#0B0E11] px-4 py-4 text-center transition hover:border-emerald-500/60">
                  {compressing ? (
                    <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                  ) : (
                    <ImagePlus className="h-5 w-5 text-emerald-400" />
                  )}
                  <span className="text-xs font-medium text-slate-300">
                    {compressing
                      ? 'Optimizando carátula...'
                      : 'Haz clic para subir JPG, PNG o WebP'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Se optimiza automáticamente a formato 3:4 ligero
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              <label htmlFor="game-method" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Método de entrega / recarga
              </label>
              <input
                id="game-method"
                type="text"
                value={deliveryMethod}
                onChange={(e) => setDeliveryMethod(e.target.value)}
                placeholder="Giftcard / Recarga"
                className="w-full rounded-xl border border-white/10 bg-[#0B0E11] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
                <input
                  type="checkbox"
                  checked={available}
                  onChange={(e) => setAvailable(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#107C10]"
                />
                <span>Disponible en tienda</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-500"
                />
                <span>Marcar como destacado (Top)</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-300">Vista previa 3:4</span>
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B0E11]">
              <div className="relative aspect-[3/4] w-full bg-[#0B0E11]">
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt="Vista previa de carátula"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-500">
                    Sin carátula
                  </div>
                )}
                {(() => {
                  const previewBadge = getCoverPlatformBadge(compatiblePlatforms);
                  return (
                    <span
                      title={previewBadge.tooltip}
                      className={`absolute top-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-md px-2 py-0.5 text-[10px] font-bold uppercase backdrop-blur-sm ${previewBadge.badgeClass}`}
                    >
                      {previewBadge.label}
                    </span>
                  );
                })()}
              </div>
              <div className="p-2.5">
                <div className="truncate text-xs font-semibold text-white">
                  {name || 'Nombre del juego'}
                </div>
                <div className="mt-1 font-display text-sm font-bold text-white">
                  ${previewUsd.toFixed(2)} USD
                </div>
                <div className="text-[11px] font-medium text-emerald-400">
                  {formatLocalPrice(previewUsd, settings)}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="md:col-span-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
              {error}
            </div>
          )}

          <div className="md:col-span-2 flex justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-[#181F29] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="rounded-xl bg-[#107C10] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-600 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : initialGame ? 'Guardar cambios' : 'Agregar al catálogo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
