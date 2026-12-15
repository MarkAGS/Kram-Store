import acBlackFlagResynced from '../assets/xbox/ac-black-flag-resynced.webp';
import acEzioCollection from '../assets/xbox/ac-ezio-collection.webp';
import acTriplePack from '../assets/xbox/ac-triple-pack.webp';
import acValhalla from '../assets/xbox/ac-valhalla.webp';
import alienIsolation from '../assets/xbox/alien-isolation.webp';
import battlefield6 from '../assets/xbox/battlefield-6.webp';
import codMw4 from '../assets/xbox/cod-mw4.webp';
import codMwRemastered from '../assets/xbox/cod-mw-remastered.webp';
import cronosTheNewDawn from '../assets/xbox/cronos-the-new-dawn.webp';
import cyberpunk2077 from '../assets/xbox/cyberpunk-2077.webp';
import darkSoulsRemastered from '../assets/xbox/dark-souls-remastered.webp';
import deadSpace from '../assets/xbox/dead-space.webp';
import farCry3 from '../assets/xbox/far-cry-3.webp';
import farCry4 from '../assets/xbox/far-cry-4.webp';
import farCry5 from '../assets/xbox/far-cry-5.webp';
import farCry6 from '../assets/xbox/far-cry-6.webp';
import farCryInsanityBundle from '../assets/xbox/far-cry-insanity-bundle.webp';
import ff7Rebirth from '../assets/xbox/ff7-rebirth.webp';
import forzaHorizon5 from '../assets/xbox/forza-horizon-5.webp';
import gearsOfWarEDay from '../assets/xbox/gears-of-war-e-day.webp';
import gtaIv from '../assets/xbox/gta-iv.webp';
import gtaTrilogy from '../assets/xbox/gta-trilogy.webp';
import gtaV from '../assets/xbox/gta-v.webp';
import justCause3Xxl from '../assets/xbox/just-cause-3-xxl.webp';
import mafiaTrilogy from '../assets/xbox/mafia-trilogy.webp';
import mgsvDefinitive from '../assets/xbox/mgsv-definitive.webp';
import mk11Ultimate from '../assets/xbox/mk11-ultimate.webp';
import mkTrilogyBundle from '../assets/xbox/mk-trilogy-bundle.webp';
import monsterHunterWorld from '../assets/xbox/monster-hunter-world.webp';
import nfsHeat from '../assets/xbox/nfs-heat.webp';
import nfsPayback from '../assets/xbox/nfs-payback.webp';
import nierAutomata from '../assets/xbox/nier-automata.webp';
import payday3 from '../assets/xbox/payday-3.webp';
import rdr2 from '../assets/xbox/rdr2.webp';
import reRevelationsBundle from '../assets/xbox/re-revelations-bundle.webp';
import residentEvil2 from '../assets/xbox/resident-evil-2.webp';
import residentEvil3 from '../assets/xbox/resident-evil-3.webp';
import residentEvil7 from '../assets/xbox/resident-evil-7.webp';
import sifu from '../assets/xbox/sifu.webp';
import sniperElite3 from '../assets/xbox/sniper-elite-3.webp';
import streetFighter6 from '../assets/xbox/street-fighter-6.webp';
import tekken7Originals from '../assets/xbox/tekken-7-originals.webp';
import tombRaiderDefinitive from '../assets/xbox/tomb-raider-definitive.webp';
import tombRaiderTrilogy from '../assets/xbox/tomb-raider-trilogy.webp';
import ultimateFighterBundle from '../assets/xbox/ultimate-fighter-bundle.webp';

export { DEFAULT_COVER_URL, resolveCoverUrl } from './defaultSettings';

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
