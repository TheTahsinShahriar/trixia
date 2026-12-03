// Shared colours for every coloured-piece game, tuned to sit with the dark UI and the slate chess board:
// slightly deeper than neon primaries, with darker shades for large areas so boards don't glare.
export const PLAYER = {
  red: "#dc5350",
  green: "#3a9f6f",
  amber: "#e9a93c",
  blue: "#4b6fd6",
} as const;

/** Board tones, shared with the chess board. */
export const SLATE = { light: "#d9dee4", mid: "#c6ced7", dark: "#7d8b99", ink: "#1f2328" } as const;

/** Seat order used by Ludo and Snakes & Ladders (clockwise from top-left on the Ludo board). */
export const SEAT_COLORS = [PLAYER.red, PLAYER.green, PLAYER.amber, PLAYER.blue];
/** Deeper shades of SEAT_COLORS for large filled areas (Ludo yards, home lanes). */
export const SEAT_DEEP = ["#b5413f", "#2c7d57", "#c18526", "#3a58b0"];
export const SEAT_NAMES = ["Red", "Green", "Yellow", "Blue"];

/** Colours players can pick in games where colour is purely cosmetic (Tic-Tac-Toe, Connect Four, Dots and Boxes). */
export const PICK = [
  { name: "Red", hex: PLAYER.red },
  { name: "Amber", hex: PLAYER.amber },
  { name: "Green", hex: PLAYER.green },
  { name: "Blue", hex: PLAYER.blue },
  { name: "Pink", hex: "#d6609a" },
  { name: "White", hex: "#e6e8eb" },
];
