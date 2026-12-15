import acBlackFlagResynced from '../assets/xbox/ac-black-flag-resynced.webp?inline';
import acEzioCollection from '../assets/xbox/ac-ezio-collection.webp?inline';
import acTriplePack from '../assets/xbox/ac-triple-pack.webp?inline';
import acValhalla from '../assets/xbox/ac-valhalla.webp?inline';
import alienIsolation from '../assets/xbox/alien-isolation.webp?inline';
import battlefield6 from '../assets/xbox/battlefield-6.webp?inline';
import codMw4 from '../assets/xbox/cod-mw4.webp?inline';
import codMwRemastered from '../assets/xbox/cod-mw-remastered.webp?inline';
import cronosTheNewDawn from '../assets/xbox/cronos-the-new-dawn.webp?inline';
import cyberpunk2077 from '../assets/xbox/cyberpunk-2077.webp?inline';
import darkSoulsRemastered from '../assets/xbox/dark-souls-remastered.webp?inline';
import deadSpace from '../assets/xbox/dead-space.webp?inline';
import farCry3 from '../assets/xbox/far-cry-3.webp?inline';
import farCry4 from '../assets/xbox/far-cry-4.webp?inline';
import farCry5 from '../assets/xbox/far-cry-5.webp?inline';
import farCry6 from '../assets/xbox/far-cry-6.webp?inline';
import farCryInsanityBundle from '../assets/xbox/far-cry-insanity-bundle.webp?inline';
import ff7Rebirth from '../assets/xbox/ff7-rebirth.webp?inline';
import forzaHorizon5 from '../assets/xbox/forza-horizon-5.webp?inline';
import gearsOfWarEDay from '../assets/xbox/gears-of-war-e-day.webp?inline';
import gtaIv from '../assets/xbox/gta-iv.webp?inline';
import gtaTrilogy from '../assets/xbox/gta-trilogy.webp?inline';
import gtaV from '../assets/xbox/gta-v.webp?inline';
import justCause3Xxl from '../assets/xbox/just-cause-3-xxl.webp?inline';
import mafiaTrilogy from '../assets/xbox/mafia-trilogy.webp?inline';
import mgsvDefinitive from '../assets/xbox/mgsv-definitive.webp?inline';
import mk11Ultimate from '../assets/xbox/mk11-ultimate.webp?inline';
import mkTrilogyBundle from '../assets/xbox/mk-trilogy-bundle.webp?inline';
import monsterHunterWorld from '../assets/xbox/monster-hunter-world.webp?inline';
import nfsHeat from '../assets/xbox/nfs-heat.webp?inline';
import nfsPayback from '../assets/xbox/nfs-payback.webp?inline';
import nierAutomata from '../assets/xbox/nier-automata.webp?inline';
import payday3 from '../assets/xbox/payday-3.webp?inline';
import rdr2 from '../assets/xbox/rdr2.webp?inline';
import reRevelationsBundle from '../assets/xbox/re-revelations-bundle.webp?inline';
import residentEvil2 from '../assets/xbox/resident-evil-2.webp?inline';
import residentEvil3 from '../assets/xbox/resident-evil-3.webp?inline';
import residentEvil7 from '../assets/xbox/resident-evil-7.webp?inline';
import sifu from '../assets/xbox/sifu.webp?inline';
import sniperElite3 from '../assets/xbox/sniper-elite-3.webp?inline';
import streetFighter6 from '../assets/xbox/street-fighter-6.webp?inline';
import tekken7Originals from '../assets/xbox/tekken-7-originals.webp?inline';
import tombRaiderDefinitive from '../assets/xbox/tomb-raider-definitive.webp?inline';
import tombRaiderTrilogy from '../assets/xbox/tomb-raider-trilogy.webp?inline';
import ultimateFighterBundle from '../assets/xbox/ultimate-fighter-bundle.webp?inline';

export const XBOX_COVERS = {
  'cod-mw4': codMw4,
  'battlefield-6': battlefield6,
  'gears-of-war-e-day': gearsOfWarEDay,
  'cronos-the-new-dawn': cronosTheNewDawn,
  'ff7-rebirth': ff7Rebirth,
  'ac-black-flag-resynced': acBlackFlagResynced,
  'gta-v': gtaV,
  rdr2,
  'forza-horizon-5': forzaHorizon5,
  'cyberpunk-2077': cyberpunk2077,
  'street-fighter-6': streetFighter6,
  'mk-trilogy-bundle': mkTrilogyBundle,
  'dead-space': deadSpace,
  'ac-valhalla': acValhalla,
  'far-cry-6': farCry6,
  'far-cry-insanity-bundle': farCryInsanityBundle,
  'far-cry-5': farCry5,
  'far-cry-4': farCry4,
  'far-cry-3': farCry3,
  'gta-trilogy': gtaTrilogy,
  'gta-iv': gtaIv,
  'mafia-trilogy': mafiaTrilogy,
  'tomb-raider-trilogy': tombRaiderTrilogy,
  'tomb-raider-definitive': tombRaiderDefinitive,
  'ac-triple-pack': acTriplePack,
  'ac-ezio-collection': acEzioCollection,
  'mk11-ultimate': mk11Ultimate,
  'ultimate-fighter-bundle': ultimateFighterBundle,
  'tekken-7-originals': tekken7Originals,
  'cod-mw-remastered': codMwRemastered,
  'resident-evil-2': residentEvil2,
  'resident-evil-3': residentEvil3,
  'resident-evil-7': residentEvil7,
  're-revelations-bundle': reRevelationsBundle,
  'dark-souls-remastered': darkSoulsRemastered,
  'nier-automata': nierAutomata,
  'mgsv-definitive': mgsvDefinitive,
  sifu,
  'payday-3': payday3,
  'monster-hunter-world': monsterHunterWorld,
  'nfs-heat': nfsHeat,
  'nfs-payback': nfsPayback,
  'just-cause-3-xxl': justCause3Xxl,
  'alien-isolation': alienIsolation,
  'sniper-elite-3': sniperElite3,
} as const;

export const DEFAULT_COVER_URL = XBOX_COVERS['forza-horizon-5'];

export function resolveCoverUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.trim()) {
    return DEFAULT_COVER_URL;
  }
  const clean = url.trim();
  if (clean.startsWith('/covers/')) {
    return DEFAULT_COVER_URL;
  }
  return clean;
}
