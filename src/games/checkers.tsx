"use client";
import { makeDraughts } from "./draughts-engine";

const c = makeDraughts({ id: "checkers", n: 8, rows: 3, flying: false, menCaptureBack: false, maxCapture: false });
export const game = c.game;
export const Board = c.Board;
