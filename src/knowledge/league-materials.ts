/**
 * Crafting materials that exist only in one challenge league, kept by hand
 * because the vendored EE2 data predates them. A family is offered in
 * pickers only while its league (or a hardcore/SSF variant of it) is
 * selected, and priced only then; anything already recorded with one still
 * resolves by name in every league. When a league ends, its family stays (old
 * records need its icons); when one moves into the base game, the vendored
 * data takes it over and its family is deleted here.
 *
 * Names, trade tags and icons are the trade site's (`/api/trade2/data/static`,
 * group "Forgemarks"); the poe.ninja type is the overview that prices them.
 */
import type { CurrencyName } from "@/domain/money";

interface LeagueMaterialFamily {
  /** The league's base name, without "HC"/"SSF": "Conquerors of Wraeclast". */
  league: string;
  /** How the game and poe.ninja group them. */
  label: string;
  /** poe.ninja's economy overview type that lists their prices. */
  ninjaType: string;
  items: Array<{ name: CurrencyName; tradeTag: string; icon: string }>;
}

const CDN = "https://web.poecdn.com";

export const LEAGUE_MATERIALS: readonly LeagueMaterialFamily[] = [
  {
    league: "Conquerors of Wraeclast",
    label: "Forgemarks & Bloodmarks",
    ninjaType: "Forgemarks",
    items: [
      {
        name: "Crimson Iron",
        tradeTag: "crimson-iron",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L0NyaW1zb25Jcm9uIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/ca5aa71a65/CrimsonIron.png`,
      },
      {
        name: "Sanguine Iron",
        tradeTag: "sanguine-iron",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1JlZmluZWRDcmltc29uSXJvbiIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/a64655b8d9/RefinedCrimsonIron.png`,
      },
      {
        name: "Sovereign Iron",
        tradeTag: "sovereign-iron",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1BlcmZlY3RDcmltc29uSXJvbiIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/a552191766/PerfectCrimsonIron.png`,
      },
      {
        name: "Crimson Copper",
        tradeTag: "crimson-copper",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L0NyaW1zb25Db3BwZXIiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/20c1c74385/CrimsonCopper.png`,
      },
      {
        name: "Scarlet Hide",
        tradeTag: "scarlet-hide",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1NjYXJsZXRIaWRlIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/f101a11bb8/ScarletHide.png`,
      },
      {
        name: "Incurable Hide",
        tradeTag: "incurable-hide",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1JlZmluZWRTY2FybGV0SGlkZSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/f1448df906/RefinedScarletHide.png`,
      },
      {
        name: "Undying Hide",
        tradeTag: "undying-hide",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1BlcmZlY3RTY2FybGV0SGlkZSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/e9881fff5b/PerfectScarletHide.png`,
      },
      {
        name: "Crimson Leather",
        tradeTag: "crimson-leather",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L0NyaW1zb25MZWF0aGVyIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/f8caa0955a/CrimsonLeather.png`,
      },
      {
        name: "Vermilion Gold",
        tradeTag: "vermilion-gold",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1Zlcm1pbGlvbkdvbGQiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/8cf864d795/VermilionGold.png`,
      },
      {
        name: "Auric Gold",
        tradeTag: "auric-gold",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1JlZmluZWRWZXJtaWxpb25Hb2xkIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/09fd662c70/RefinedVermilionGold.png`,
      },
      {
        name: "Eternal Gold",
        tradeTag: "eternal-gold",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1BlcmZlY3RWZXJtaWxpb25Hb2xkIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/7d6fd59d76/PerfectVermilionGold.png`,
      },
      {
        name: "Crimson Silver",
        tradeTag: "crimson-silver",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L0NyaW1zb25TaWx2ZXIiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/1ebcd536bf/CrimsonSilver.png`,
      },
      {
        name: "Raw Bloodstone",
        tradeTag: "raw-bloodstone",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1Jhd0Jsb29kc3RvbmUiLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/95008eae0a/RawBloodstone.png`,
      },
      {
        name: "Bloodvial of Komaki",
        tradeTag: "bloodvial-of-komaki",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L0thcnVpQm9zc0Jsb29kVmlhbCIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/c806420aa9/KaruiBossBloodVial.png`,
      },
      {
        name: "Bloodvial of Eldra",
        tradeTag: "bloodvial-of-eldra",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L0V6b215dGVCb3NzQmxvb2RWaWFsIiwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/3e60aa1a98/EzomyteBossBloodVial.png`,
      },
      {
        name: "Bloodvial of Rithva",
        tradeTag: "bloodvial-of-rithva",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L01hcmFrZXRoQm9zc0Jsb29kVmlhbCIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/876a79416d/MarakethBossBloodVial.png`,
      },
      {
        name: "Bloodvial of Sevira",
        tradeTag: "bloodvial-of-sevira",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1ZhbXBpcmVCb3NzQmxvb2RWaWFsMSIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/3402112887/VampireBossBloodVial1.png`,
      },
      {
        name: "Bloodstone of Sevira",
        tradeTag: "bloodstone-of-sevira",
        icon: `${CDN}/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQ3VycmVuY3kvQ29ucXVlcm9yc29mV3JhZWNsYXN0L1ZhbXBpcmVCb3NzQmxvb2RWaWFsMiIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/74190aad3b/VampireBossBloodVial2.png`,
      },
    ],
  },
];

/** The families of the league whose base name is given ("Conquerors of Wraeclast"). */
export function leagueMaterialFamilies(leagueBase: string | undefined): LeagueMaterialFamily[] {
  return LEAGUE_MATERIALS.filter((f) => f.league === leagueBase);
}
