// Registry of demonstration pieces, in presentation order. Slugs match src/content/index.ts.
import lota from "./bell-metal-lota.mjs";
import dhokraHorse from "./dhokra-horse.mjs";
import dhokraLamp from "./dhokra-lamp.mjs";
import bidriVase from "./bidri-vase.mjs";
import bluePotteryBowl from "./blue-pottery-bowl.mjs";
import longpiKettle from "./longpi-kettle.mjs";
import channapatnaTops from "./channapatna-spinning-top.mjs";
import pattachitraPanel from "./pattachitra-panel.mjs";
import kalamkariHanging from "./kalamkari-wall-hanging.mjs";
import bankuraHorse from "./bankura-horse.mjs";

export const PIECES = [
  lota, dhokraHorse, dhokraLamp, bidriVase, bluePotteryBowl, longpiKettle,
  channapatnaTops, pattachitraPanel, kalamkariHanging, bankuraHorse,
];

/** Craft hero images: craft slug → the piece rendered for it (and an optional camera override). */
export const CRAFT_HEROES = {
  dhokra: "dhokra-horse",
  "bell-metal": "bell-metal-lota",
  bidriware: "bidri-vase",
  "blue-pottery": "blue-pottery-bowl",
  longpi: "longpi-kettle",
  channapatna: "channapatna-spinning-top",
  pattachitra: "pattachitra-panel",
  kalamkari: "kalamkari-wall-hanging",
  terracotta: "bankura-horse",
};
