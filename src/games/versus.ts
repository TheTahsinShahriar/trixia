"use client";
import type { ComponentType } from "react";
import type { BoardProps, TurnGame } from "@/lib/types";
import * as chess from "./chess";
import * as checkers from "./checkers";
import * as draughts from "./draughts";
import * as ludo from "./ludo";
import * as carrom from "./carrom";
import * as minigolf from "./minigolf";
import * as stones from "./stones";
import * as bowling from "./bowling";
import * as darts from "./darts";
import * as archery from "./archery";
import * as connect4 from "./connect4";
import * as ttt from "./tictactoe";
import * as snakes from "./snakes";
import * as lastcard from "./lastcard";
import * as reversi from "./reversi";
import * as mancala from "./mancala";
import * as dots from "./dots";
import { withColors } from "./withColors";
import * as gomoku from "./gomoku";
import * as yacht from "./yacht";
import * as morris from "./morris";
import * as chinese from "./chinesecheckers";
import * as dominoes from "./dominoes";
import * as seabattle from "./seabattle";
import * as gofish from "./gofish";
import * as crazyeights from "./crazyeights";
import * as flip from "./flip";
import * as hearts from "./hearts";
import * as spades from "./spades";
import * as ginrummy from "./ginrummy";
import * as wordtiles from "./wordtiles";
import * as backgammon from "./backgammon";
import * as hex from "./hex";
import * as wallrace from "./wallrace";
import * as borderflags from "./borderflags";
import * as cribbage from "./cribbage";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyGame = { game: TurnGame<any, any>; Board: ComponentType<BoardProps<any, any>> };

export const VERSUS: Record<string, AnyGame> = {
  chess, checkers, draughts, ludo, carrom, "mini-golf": minigolf, stones, bowling, darts, archery, "connect-four": withColors(connect4, [1, 0]), "tic-tac-toe": withColors(ttt, [3, 5]),
  "snakes-ladders": snakes, "last-card": lastcard, reversi, mancala, "dots-boxes": withColors(dots, [3, 0, 2, 1]),
  "chinese-checkers": withColors(chinese, [0, 2, 1, 3]), yacht, gomoku, morris, dominoes, "sea-battle": seabattle, "go-fish": gofish,
  flip, "crazy-eights": crazyeights, hearts, spades, "gin-rummy": ginrummy, "word-tiles": wordtiles, backgammon, hex, "wall-race": wallrace, "border-flags": borderflags, cribbage,
};
