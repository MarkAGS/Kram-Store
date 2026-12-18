import { CompatiblePlatform, Game, GameOfficialMeta } from '../types/catalog';

export const ALL_COMPATIBLE_PLATFORMS: CompatiblePlatform[] = [
  'Xbox Series X|S',
  'Xbox One',
  'Xbox 360',
  'PC',
];

export const COMPATIBLE_PLATFORM_ORDER: Record<CompatiblePlatform, number> = {
  'Xbox Series X|S': 0,
  'Xbox One': 1,
  'Xbox 360': 2,
  PC: 3,
};

export interface CompatiblePlatformStyle {
  id: CompatiblePlatform;
  label: string;
  shortLabel: string;
  pillClass: string;
  description: string;
}

export const COMPATIBLE_PLATFORM_META: Record<CompatiblePlatform, CompatiblePlatformStyle> = {
  'Xbox Series X|S': {
    id: 'Xbox Series X|S',
    label: 'Xbox Series X|S',
    shortLabel: 'Series X|S',
    pillClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
    description: 'Consolas de nueva generación',
  },
  'Xbox One': {
    id: 'Xbox One',
    label: 'Xbox One',
    shortLabel: 'One',
    pillClass: 'border-green-400/35 bg-[#107C10]/25 text-green-200',
    description: 'Xbox One / One S / One X',
  },
  'Xbox 360': {
    id: 'Xbox 360',
    label: 'Xbox 360',
    shortLabel: '360',
    pillClass: 'border-lime-400/35 bg-lime-500/15 text-lime-200',
    description: 'Clásico / Retrocompatible',
  },
  PC: {
    id: 'PC',
    label: 'PC (Windows)',
    shortLabel: 'PC',
    pillClass: 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200',
    description: 'Windows PC / Xbox Play Anywhere',
  },
};

export function normalizeCompatiblePlatforms(value: unknown): CompatiblePlatform[] {
  if (!Array.isArray(value)) return [];
  const validSet = new Set<CompatiblePlatform>(ALL_COMPATIBLE_PLATFORMS);
  const seen = new Set<CompatiblePlatform>();
  for (const item of value) {
    if (typeof item === 'string' && validSet.has(item as CompatiblePlatform)) {
      seen.add(item as CompatiblePlatform);
    }
  }
  return Array.from(seen).sort(
    (a, b) => COMPATIBLE_PLATFORM_ORDER[a] - COMPATIBLE_PLATFORM_ORDER[b]
  );
}

export function inferPlatformsFromTitle(name: string): CompatiblePlatform[] {
  const lower = name.toLowerCase();
  if (/\bxbox\s*360\b|\(360\)|retrocompatible/i.test(lower)) {
    return ['Xbox Series X|S', 'Xbox One', 'Xbox 360'];
  }
  if (/xbox\s*series\s*x\|?s/i.test(lower) && !/xbox\s*one/i.test(lower)) {
    return ['Xbox Series X|S'];
  }
  return ['Xbox Series X|S', 'Xbox One'];
}

export function resolveGameCompatiblePlatforms(
  game: Pick<Game, 'name' | 'platform' | 'compatiblePlatforms'>,
  officialMeta?: GameOfficialMeta,
  livePlatforms?: CompatiblePlatform[]
): CompatiblePlatform[] {
  const custom = normalizeCompatiblePlatforms(game.compatiblePlatforms);
  if (custom.length > 0) return custom;

  const live = normalizeCompatiblePlatforms(livePlatforms);
  if (live.length > 0) return live;

  const meta = normalizeCompatiblePlatforms(officialMeta?.compatiblePlatforms);
  if (meta.length > 0) return meta;

  if (game.platform === 'pc') return ['PC'];
  return inferPlatformsFromTitle(game.name);
}

export interface CoverPlatformBadgeInfo {
  label: string;
  compactLabel: string;
  tooltip: string;
  badgeClass: string;
}

export function getCoverPlatformBadge(
  platforms: CompatiblePlatform[]
): CoverPlatformBadgeInfo {
  const normalized = normalizeCompatiblePlatforms(platforms);
  const hasXs = normalized.includes('Xbox Series X|S');
  const hasOne = normalized.includes('Xbox One');
  const has360 = normalized.includes('Xbox 360');
  const hasPc = normalized.includes('PC');

  const tooltip =
    normalized.length > 0
      ? `Compatible con: ${normalized.join(', ')}`
      : 'Compatible con Xbox';

  if (has360) {
    return {
      label: hasPc ? '360 · One · X|S · PC' : '360 · One · X|S',
      compactLabel: hasPc ? '360 · X|S · PC' : '360 · One · X|S',
      tooltip,
      badgeClass:
        'bg-emerald-950/95 text-lime-200 border border-lime-400/45 shadow-black/60',
    };
  }

  if (hasXs && !hasOne && !hasPc) {
    return {
      label: 'Solo Series X|S',
      compactLabel: 'Series X|S',
      tooltip: 'Solo compatible con Xbox Series X|S',
      badgeClass:
        'bg-[#0B1218]/95 text-emerald-300 border border-emerald-400/60 shadow-black/60',
    };
  }

  if (hasXs && !hasOne && hasPc) {
    return {
      label: 'Series X|S · PC',
      compactLabel: 'X|S · PC',
      tooltip,
      badgeClass:
        'bg-[#0F172A]/95 text-sky-200 border border-sky-400/50 shadow-black/60',
    };
  }

  if (hasXs && hasOne && hasPc) {
    return {
      label: 'One · X|S · PC',
      compactLabel: 'One · X|S · PC',
      tooltip,
      badgeClass:
        'bg-[#107C10]/95 text-white border border-emerald-300/45 shadow-black/60',
    };
  }

  if (hasXs && hasOne) {
    return {
      label: 'One · Series X|S',
      compactLabel: 'One · X|S',
      tooltip,
      badgeClass:
        'bg-[#107C10]/95 text-white border border-emerald-400/35 shadow-black/60',
    };
  }

  if (hasPc && !hasXs && !hasOne) {
    return {
      label: 'Solo PC',
      compactLabel: 'PC',
      tooltip: 'Compatible con Windows PC',
      badgeClass:
        'bg-indigo-600/95 text-white border border-indigo-300/45 shadow-black/60',
    };
  }

  if (hasOne && !hasXs) {
    return {
      label: hasPc ? 'Xbox One · PC' : 'Xbox One',
      compactLabel: hasPc ? 'One · PC' : 'Xbox One',
      tooltip,
      badgeClass:
        'bg-[#107C10]/95 text-white border border-emerald-400/35 shadow-black/60',
    };
  }

  return {
    label: 'Xbox',
    compactLabel: 'Xbox',
    tooltip,
    badgeClass:
      'bg-[#107C10]/95 text-white border border-emerald-400/35 shadow-black/60',
  };
}
