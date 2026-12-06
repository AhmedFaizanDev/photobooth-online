export type TierId = "lovers" | "bestie" | "family";

export interface Tier {
  id: TierId;
  name: string;
  line: string;
  plate: number; // stamp artwork index in /stamps
  ink: string; // seal + accent ink
  song: "silent" | "jingle" | "wewish";
  songTitle: string;
  arrangement: string;
  lyrics: [string, string, string, string];
  prompts: [a: string, b: string][];
}

export const TIERS: Tier[] = [
  {
    id: "lovers",
    name: "Lovers’ Express",
    line: "First class, for two hearts in two time zones.",
    plate: 0,
    ink: "#8e1f24",
    song: "silent",
    songTitle: "Silent Night",
    arrangement: "Music box waltz",
    lyrics: ["Silent night", "Holy night", "All is calm", "All is bright"],
    prompts: [
      ["Make half a heart, fingertips to the seam.", "Close the heart. Fingertips to theirs."],
      ["Blow a kiss across the fold.", "Catch it. Keep it."],
      ["Lean your head toward the seam.", "Lean in. Temple to temple."],
      ["Press a palm flat to the glass.", "Meet their hand."],
    ],
  },
  {
    id: "bestie",
    name: "Bestie Parcel",
    line: "Handle with no care whatsoever.",
    plate: 1,
    ink: "#263a5e",
    song: "jingle",
    songTitle: "Jingle Bells",
    arrangement: "Celesta & sleigh bells",
    lyrics: ["Jingle bells", "Jingle all the way", "Oh what fun it is to ride", "In a one-horse open sleigh"],
    prompts: [
      ["Hand over a very heavy present.", "Take it. It’s heavier than it looks."],
      ["Point at something outrageous beside you.", "Gasp at whatever they found."],
      ["Stony face. Absolutely no smiling.", "Lose it laughing at them."],
      ["Your worst face. Commit.", "Beat it."],
    ],
  },
  {
    id: "family",
    name: "Holiday Family Mail",
    line: "One strip, every household, the whole table.",
    plate: 2,
    ink: "#2d4a36",
    song: "wewish",
    songTitle: "We Wish You a Merry Christmas",
    arrangement: "Felt piano & bells",
    lyrics: ["We wish you a merry Christmas", "We wish you a merry Christmas", "We wish you a merry Christmas", "And a happy New Year"],
    prompts: [
      ["Raise your mugs to the middle.", "Clink across the fold."],
      ["Everyone squeeze into the frame.", "Squeeze in tighter than they did."],
      ["Start a group hug toward the seam.", "Join the hug from your side."],
      ["Wave hello, all at once.", "Wave back, all at once."],
    ],
  },
];

export const tierById = (id: string) => TIERS.find((t) => t.id === id) ?? TIERS[0];
