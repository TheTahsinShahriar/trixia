"use client";
import type { ComponentType } from "react";
import type { BoardProps, TurnGame } from "@/lib/types";
import * as chess from "./chess";
import * as checkers from "./checkers";
import * as draughts from "./draughts";
import * as ludo from "./ludo";
import * as carrom from "./carrom";
import * as connect4 from "./connect4";
import * as ttt from "./tictactoe";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyGame = { game: TurnGame<any, any>; Board: ComponentType<BoardProps<any, any>> };

export const VERSUS: Record<string, AnyGame> = {
  chess, checkers, draughts, ludo, carrom, "connect-four": connect4, "tic-tac-toe": ttt,
};
