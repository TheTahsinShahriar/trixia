// One player palette for every coloured-piece game (Ludo, Snakes & Ladders, Dots and Boxes, Last Card),
// so red, green, amber and blue look the same everywhere.
export const PLAYER = {
  red: "#e5484d",
  green: "#30a46c",
  amber: "#ffb224",
  blue: "#3e63dd",
} as const;

/** Seat order used by Ludo and Snakes & Ladders (clockwise from top-left on the Ludo board). */
export const SEAT_COLORS = [PLAYER.red, PLAYER.green, PLAYER.amber, PLAYER.blue];
