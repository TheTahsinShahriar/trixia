"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";
import { play } from "@/lib/sound";
import { dictReady, isWord, onDict } from "../words/dict";

// Guess the five-letter word in six tries. Green: right letter, right place. Amber: in the word, elsewhere.
// Answers come from this short list of everyday words; any word in the dictionary is accepted as a guess.
const ANSWERS = (
  "about above actor adult after again agree ahead alarm album alert alike alive allow alone along alter among angle angry apple apply arena argue arise array aside asset audio avoid award aware " +
  "badge basic beach began begin being below bench birth black blade blame blank blast blend bless blind block blood board boast bonus boost booth bound brain brand brave bread break breed brick bride brief bring broad broke brown brush build built bunch burst buyer " +
  "cabin cable candy carry catch cause chain chair chalk charm chart chase cheap check cheek chess chest chief child chill choir civil claim class clean clear clerk click cliff climb clock close cloth cloud coach coast color couch could count court cover crack craft crane crash crawl cream crime crisp cross crowd crown crumb crush curve cycle " +
  "daily dance dated dealt death debut delay depth diary dirty doubt dozen draft drain drama drank drawn dream dress dried drift drill drink drive drove dusty dwarf " +
  "eager eagle early earth eight elbow elder elect empty enemy enjoy enter entry equal error essay event every exact exist extra " +
  "faint faith false fancy feast fence ferry fever field fifth fifty fight final first flame flash fleet flesh float flood floor flour fluid focus force forge forth forty forum found frame fresh front frost fruit fully funny " +
  "giant given glass globe glory glove grace grade grain grand grant grape grass grave great green greet grief grill gross group grove guard guess guest guide " +
  "habit happy harsh heart heavy hedge hello hobby honey honor horse hotel house human humor hurry " +
  "ideal image index inner input issue ivory jelly jewel joint judge juice knife knock known label large laser later laugh layer learn least leave legal lemon level light limit linen local lodge logic loose lover lower loyal lucky lunch " +
  "magic major maker maple march match mayor medal media mercy merry metal meter might minor model money month moral motor mount mouse mouth movie music " +
  "naked nerve never night noble noise north novel nurse ocean offer often olive onion opera orbit order organ other outer owner " +
  "paint panel paper party pasta patch pause peace peach pearl penny phase phone photo piano piece pilot pitch pizza place plain plane plant plate plaza point polar porch pound power press price pride prime print prize proof proud prove pupil puppy purse " +
  "queen quick quiet quilt quite quote radio raise range rapid ratio reach react ready realm relax reply ridge rifle right rival river roast robin robot rocky round route royal rural " +
  "salad sauce scale scarf scene scent scope score scout screw seven shade shake shape share shark sharp sheep sheet shelf shell shift shine shirt shock shore short shout sight silly since skill skirt sleep slice slide slope small smart smile smoke snack snake solid solve sound south space spare spark speak speed spell spend spice spine spoon sport spray squad stack staff stage stair stamp stand start state steam steel steep stick still stone stood store storm story stove straw strip study style sugar suite sunny super sweet swift sword " +
  "table taste teach tease thank theme thick thing think third three throw thumb tiger tight timer tired title toast today token tooth topic torch total touch tough tower toxic trace track trade trail train treat trend trial tribe trick truck truly trust truth tulip twice " +
  "uncle under union unity until upper upset urban usual valid value vapor vault video visit vital vivid vocal voice wagon waste watch water whale wheat wheel where while white whole woman world worry worth would wound write wrong yacht yield young youth zebra"
).split(" ");

type Mark = "hit" | "near" | "miss";
function score(guess: string, answer: string): Mark[] {
  const m: Mark[] = Array(5).fill("miss");
  const left: Record<string, number> = {};
  for (let i = 0; i < 5; i++) { if (guess[i] === answer[i]) m[i] = "hit"; else left[answer[i]] = (left[answer[i]] ?? 0) + 1; }
  for (let i = 0; i < 5; i++) if (m[i] !== "hit" && left[guess[i]]) { m[i] = "near"; left[guess[i]]--; }
  return m;
}
const COLOR: Record<Mark, string> = { hit: "#3a9f6f", near: "#c18526", miss: "#353a41" };
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

export default function WordGuess({ onWin }: { onWin: () => void }) {
  const ready = useSyncExternalStore(onDict, dictReady, () => false);
  const [answer, setAnswer] = useState(() => ANSWERS[Math.floor(Math.random() * ANSWERS.length)]);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [typing, setTyping] = useState("");
  const [note, setNote] = useState<{ text: string; key: number } | null>(null);
  const won = guesses.includes(answer), lost = !won && guesses.length === 6, over = won || lost;

  const marks: Record<string, Mark> = {};
  for (const g of guesses) score(g, answer).forEach((m, i) => {
    const prev = marks[g[i]];
    if (m === "hit" || (m === "near" && prev !== "hit") || !prev) marks[g[i]] = m;
  });

  const key = useCallback((k: string) => {
    if (over) return;
    if (k === "enter") {
      if (typing.length < 5) { setNote({ text: "Five letters, please", key: Date.now() }); play("error", 0.3); return; }
      if (!ready) { setNote({ text: "Still loading the dictionary…", key: Date.now() }); return; }
      if (!isWord(typing)) { setNote({ text: "Not in the dictionary", key: Date.now() }); play("error", 0.3); return; }
      const g = [...guesses, typing];
      setGuesses(g); setTyping(""); setNote(null);
      if (typing === answer) { onWin(); play("win", 0.5); } else play("place", 0.4);
    } else if (k === "back") setTyping(typing.slice(0, -1));
    else if (/^[a-z]$/.test(k) && typing.length < 5) { setTyping(typing + k); play("click", 0.2); }
  }, [over, typing, ready, guesses, answer, onWin]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key === "Enter" ? "enter" : e.key === "Backspace" ? "back" : e.key.toLowerCase();
      if (k === "enter" || k === "back" || /^[a-z]$/.test(k)) { e.preventDefault(); key(k); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [key]);

  const restart = () => { setAnswer(ANSWERS[Math.floor(Math.random() * ANSWERS.length)]); setGuesses([]); setTyping(""); setNote(null); };

  return (
    <div className="flex flex-col items-center gap-4 w-[min(100cqw,480px)] select-none">
      <div className="grid grid-rows-6 gap-1.5 w-[min(100%,calc((100cqh-260px)*0.83),330px)]">
        {[...Array(6)].map((_, r) => {
          const g = guesses[r], cur = r === guesses.length;
          const letters = g ?? (cur ? typing.padEnd(5) : "     ");
          const m = g ? score(g, answer) : null;
          return (
            <div key={cur && note ? `r${r}-${note.key}` : r} className={`grid grid-cols-5 gap-1.5 ${cur && note ? "anim-shake" : ""}`}>
              {[...letters].map((ch, i) => (
                <div key={`${i}${ch}${!!m}`}
                  className={`aspect-square rounded-md flex items-center justify-center text-[clamp(20px,6cqw,30px)] font-semibold uppercase border ${m ? "border-transparent text-white" : ch.trim() ? "border-line-strong anim-land" : "border-line"}`}
                  style={m ? { background: COLOR[m[i]], animation: `flip 0.45s ${i * 90}ms both` } : undefined}>{ch.trim()}</div>
              ))}
            </div>
          );
        })}
      </div>

      <div className="h-6 text-sm text-center">
        {won ? <span className="text-emerald-400">Got it in {guesses.length}!</span>
          : lost ? <span className="text-muted">The word was <b className="text-fg uppercase tracking-wide">{answer}</b></span>
          : note ? <span key={note.key} className="text-muted fade-up">{note.text}</span>
          : !ready ? <span className="text-faint">Loading the dictionary…</span> : null}
      </div>

      {over ? (
        <button onClick={restart} className="btn-primary"><Icon name="refresh" size={18} />New word</button>
      ) : (
        <div className="flex flex-col gap-1.5 w-full">
          {ROWS.map((row, r) => (
            <div key={r} className="flex justify-center gap-1.5">
              {r === 2 && <button onClick={() => key("enter")} className="h-12 px-3 rounded-md bg-white/10 hover:bg-white/15 text-xs font-semibold">Enter</button>}
              {[...row].map((ch) => (
                <button key={ch} onClick={() => key(ch)} className="h-12 flex-1 max-w-11 rounded-md font-semibold uppercase text-sm transition-colors hover:brightness-125"
                  style={{ background: marks[ch] ? COLOR[marks[ch]] : "rgb(255 255 255 / 0.1)", opacity: marks[ch] === "miss" ? 0.55 : 1 }}>{ch}</button>
              ))}
              {r === 2 && <button onClick={() => key("back")} aria-label="Delete" className="h-12 px-3 rounded-md bg-white/10 hover:bg-white/15"><Icon name="backspace" size={18} /></button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
