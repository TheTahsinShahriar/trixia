"use client";
import { makeDraughts } from "./draughts-engine";

const d = makeDraughts({ id: "draughts", n: 10, rows: 4, flying: true, menCaptureBack: true, maxCapture: true });
export const game = d.game;
export const Board = d.Board;
