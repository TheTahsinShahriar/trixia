import { GiChessKnight, GiChessPawn, GiChessQueen } from "react-icons/gi";
// Minimal line-art thumbnails, one per game. Monochrome with a single accent per piece of art.
const S = "rgb(255 255 255 / 0.55)";
const F = "rgb(255 255 255 / 0.08)";

function Checker({ n, accent, pieces }: { n: number; accent: string; pieces: [number, number, boolean][] }) {
  const c = 64 / n;
  return (
    <g transform="translate(48 18)">
      {[...Array(n * n)].map((_, i) => ((i % n) + Math.floor(i / n)) % 2 ? <rect key={i} x={(i % n) * c} y={Math.floor(i / n) * c} width={c} height={c} fill={F} /> : null)}
      <rect width="64" height="64" fill="none" stroke={S} strokeWidth="0.75" />
      {pieces.map(([x, y, a], i) => <circle key={i} cx={x * c + c / 2} cy={y * c + c / 2} r={c * 0.34} fill={a ? accent : "none"} stroke={a ? accent : S} strokeWidth="1" />)}
    </g>
  );
}

const ART: Record<string, React.ReactNode> = {
  chess: (
    <g>
      <g transform="translate(48 18)">
        {[...Array(64)].map((_, i) => ((i % 8) + Math.floor(i / 8)) % 2 ? <rect key={i} x={(i % 8) * 8} y={Math.floor(i / 8) * 8} width="8" height="8" fill={F} /> : null)}
        <rect width="64" height="64" fill="none" stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.75" />
      </g>
      {/* Nested icon SVGs: x/y/width/height place them on the mini board. */}
      <GiChessKnight x="66" y="34" width="30" height="30" color="rgb(255 255 255 / 0.85)" />
      <GiChessQueen x="51" y="20" width="16" height="16" color="rgb(255 255 255 / 0.35)" />
      <GiChessPawn x="91" y="58" width="16" height="16" color="#3b82f6" />
    </g>
  ),
  checkers: <Checker n={6} accent="#ef4444" pieces={[[1, 0, true], [3, 0, true], [0, 1, true], [2, 3, false], [4, 5, false], [1, 4, false]]} />,
  draughts: <Checker n={8} accent="#f59e0b" pieces={[[1, 0, true], [3, 0, true], [5, 0, true], [2, 1, true], [0, 7, false], [2, 7, false], [4, 5, false], [6, 7, false]]} />,
  ludo: (
    // Mini version of the flat Ludo board: coloured yards, a light cross track and the centre triangles.
    <g transform="translate(50 20)">
      <rect width="60" height="60" rx="3" fill="#16191d" />
      <path d="M24 0h12v60H24zM0 24h60v12H0z" fill="#2b3036" />
      {[["#b5413f", 0, 0], ["#2c7d57", 36, 0], ["#c18526", 36, 36], ["#3a58b0", 0, 36]].map(([c, x, y]) => (
        <g key={c as string}>
          <rect x={x as number} y={y as number} width="24" height="24" rx={3} fill={c as string} />
          <rect x={(x as number) + 4} y={(y as number) + 4} width="16" height="16" rx="1.5" fill="#1c1f24" />
          <circle cx={(x as number) + 12} cy={(y as number) + 12} r="3.6" fill={c as string} stroke="white" strokeWidth="1" />
        </g>
      ))}
      <path d="M4 28h20v4H4z" fill="#b5413f" /><path d="M28 4h4v20h-4z" fill="#2c7d57" />
      <path d="M36 28h20v4H36z" fill="#c18526" /><path d="M28 36h4v20h-4z" fill="#3a58b0" />
      <path d="M24 24 30 30 24 36z" fill="#b5413f" /><path d="M24 24 30 30 36 24z" fill="#2c7d57" />
      <path d="M36 24 30 30 36 36z" fill="#c18526" /><path d="M24 36 30 30 36 36z" fill="#3a58b0" />
      <circle cx="14" cy="30" r="2.6" fill="#b5413f" stroke="white" strokeWidth="0.9" />
      <circle cx="30" cy="46" r="2.6" fill="#3a58b0" stroke="white" strokeWidth="0.9" />
    </g>
  ),
  carrom: (
    <g transform="translate(48 18)" fill="none" strokeWidth="0.9">
      <rect width="64" height="64" stroke={S} />
      {[[5, 5], [59, 5], [5, 59], [59, 59]].map(([x, y]) => <circle key={x * 100 + y} cx={x} cy={y} r="3.5" fill="rgb(255 255 255 / 0.3)" />)}
      <circle cx="32" cy="32" r="12" stroke="rgb(255 255 255 / 0.25)" />
      {[[32, 32, "#ef4444"], [27, 28, S], [37, 28, S], [27, 36, S], [37, 36, S], [32, 24, S], [32, 40, S]].map(([x, y, c], i) => <circle key={i} cx={x as number} cy={y as number} r="2.6" stroke={c as string} fill={i === 0 ? (c as string) : "none"} />)}
      <circle cx="40" cy="54" r="4" stroke="#3b82f6" />
      <path d="M40 50 35 42" stroke="#3b82f6" strokeDasharray="2 2" />
    </g>
  ),
  "mini-golf": (
    <g transform="translate(36 22)">
      <rect width="88" height="56" rx="8" fill="#2f8a57" />
      <rect x="40" y="10" width="5" height="34" rx="2" fill="#6b4a2f" />
      <circle cx="64" cy="18" r="5" fill="#e5484d" />
      <ellipse cx="12" cy="40" rx="9" ry="6" fill="#2f6fa8" />
      <circle cx="74" cy="40" r="3.4" fill="#0d1a12" />
      <path d="M74 40V18" stroke="#f4f5f7" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M74.5 18 84 21 74.5 24Z" fill="#ffb224" />
      <path d="M20 22Q34 6 50 50T70 40" fill="none" stroke="white" strokeWidth="0.9" strokeDasharray="1.5 2.5" opacity="0.8" />
      <circle cx="20" cy="22" r="2.6" fill="#f8f9fa" />
    </g>
  ),
  bowling: (
    <g transform="translate(22 34)">
      <rect width="116" height="32" rx="3" fill="#c99a5b" />
      <path d="M0 8H116M0 16H116M0 24H116" stroke="#b4874c" strokeWidth="0.5" />
      {[[94, 16], [100, 12.5], [100, 19.5], [106, 9], [106, 16], [106, 23], [112, 5.5], [112, 12.5], [112, 19.5], [112, 26.5]].map(([x, y], i) => (
        <g key={i}><circle cx={x} cy={y} r="2.4" fill="#f7f7f5" /><circle cx={x} cy={y} r="1.2" fill="none" stroke="#e5484d" strokeWidth="0.6" /></g>
      ))}
      <path d="M18 18Q50 22 86 15" fill="none" stroke="white" strokeWidth="0.8" strokeDasharray="1.5 2.5" opacity="0.8" />
      <circle cx="16" cy="18" r="4.2" fill="#4b6fd6" />
    </g>
  ),
  darts: (
    <g transform="translate(80 50)">
      <circle r="34" fill="#16181b" />
      {[...Array(20)].map((_, i) => {
        const a0 = ((i * 18 - 9) * Math.PI) / 180, a1 = a0 + Math.PI / 10, p = (r: number, a: number) => `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
        return <path key={i} d={`M0 0L${p(28, a0)}A28 28 0 0 1 ${p(28, a1)}Z`} fill={i % 2 ? "#ece4cf" : "#1b1d20"} stroke={i % 2 ? "#2f9e63" : "#d8483f"} strokeWidth="0.6" />;
      })}
      <circle r="28" fill="none" stroke="#d8483f" strokeWidth="2.4" strokeDasharray="4.4 4.4" />
      <circle r="17" fill="none" stroke="#2f9e63" strokeWidth="2" strokeDasharray="2.7 2.7" />
      <circle r="3" fill="#2f9e63" /><circle r="1.4" fill="#d8483f" />
      <g transform="translate(2 -16)"><path d="M0 0 10 -14" stroke="#c9ced4" strokeWidth="1.2" /><path d="M9 -13 16 -18 12 -21Z" fill="#3e63dd" /></g>
    </g>
  ),
  archery: (
    <g transform="translate(80 50)">
      {["#f4f4f2", "#2b2b2b", "#3d86d6", "#e5484d", "#f5c518"].map((c, i) => <circle key={i} r={32 - i * 6.4} fill={c} />)}
      <path d="M-6 -3 26 -22" stroke="#c9b48a" strokeWidth="1.2" /><path d="M24 -21 30 -27M24 -21 31 -22" stroke="#e5484d" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="-6" cy="-3" r="1.2" fill="#111" />
    </g>
  ),
  stones: (
    <g transform="translate(26 30)">
      <rect width="108" height="40" rx="8" fill="#dfe8ef" />
      <circle cx="86" cy="20" r="17" fill="#4b6fd6" opacity="0.85" /><circle cx="86" cy="20" r="11" fill="#f4f7fa" /><circle cx="86" cy="20" r="5.5" fill="#dc5350" opacity="0.85" />
      <path d="M48 0v40" stroke="#dc5350" strokeWidth="1.2" opacity="0.6" />
      <path d="M14 20Q50 18 74 22" fill="none" stroke="#1f2328" strokeWidth="0.8" strokeDasharray="1.5 3" opacity="0.5" />
      {[[80, 14, "#dc5350"], [92, 27, "#4b6fd6"], [14, 20, "#dc5350"]].map(([x, y, c], i) => (
        <g key={i} transform={`translate(${x} ${y})`}><circle r="4.6" fill="#9aa3ad" /><circle r="3" fill={c as string} /><rect x="-2" y="-0.7" width="4" height="1.4" rx="0.7" fill="white" /></g>
      ))}
    </g>
  ),
  "connect-four": (
    <g transform="translate(46 22)">
      <rect width="68" height="58" rx="4" fill="none" stroke={S} strokeWidth="0.75" />
      {[...Array(42)].map((_, i) => {
        const x = i % 7, y = Math.floor(i / 7);
        const on = { 38: "#eab308", 39: "#ef4444", 31: "#eab308", 37: "#ef4444", 24: "#eab308", 32: "#ef4444", 17: "#eab308" }[i];
        return <circle key={i} cx={6 + x * 9.3} cy={6 + y * 9.2} r="3.2" fill={on ?? "none"} stroke={on ?? "rgb(255 255 255 / 0.2)"} strokeWidth="0.75" />;
      })}
    </g>
  ),
  "tic-tac-toe": (
    <g transform="translate(52 22)" fill="none" strokeWidth="1.2" strokeLinecap="round">
      <path d="M19 0v56M37 0v56M0 19h56M0 37h56" stroke="rgb(255 255 255 / 0.3)" />
      <path d="M4 4l11 11M15 4 4 15M23 23l10 10M33 23 23 33M41 41l11 11M52 41 41 52" stroke="#3b82f6" />
      <circle cx="46.5" cy="9.5" r="5.5" stroke={S} />
      <circle cx="9.5" cy="46.5" r="5.5" stroke={S} />
    </g>
  ),
  "snakes-ladders": (
    <g transform="translate(50 20)">
      {[...Array(36)].map((_, i) => <rect key={i} x={(i % 6) * 10} y={Math.floor(i / 6) * 10} width="10" height="10" fill={(i % 6 + Math.floor(i / 6)) % 2 ? F : "none"} />)}
      <rect width="60" height="60" fill="none" stroke={S} strokeWidth="0.75" />
      <g stroke="#c08a54" strokeWidth="1.1" strokeLinecap="round"><path d="M12 52 30 12M18 54 36 14" />{[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M${14.5 + k * 3} ${46 - k * 6.5}h6`} />)}</g>
      <path d="M48 10c-10 6 6 12-4 18s8 12-2 18-8 6-10 8" fill="none" stroke="#30a46c" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="48" cy="10" r="2.6" fill="#30a46c" />
      <circle cx="15" cy="45" r="3" fill="#e5484d" stroke="white" strokeWidth="0.9" />
    </g>
  ),
  "last-card": (
    <g>
      {[["#3e63dd", -14, 58, "4"], ["#ffb224", -4, 70, "7"], ["#e5484d", 8, 82, "+2"]].map(([c, r, x, t]) => (
        <g key={c} transform={`translate(${x} 26) rotate(${r} 13 18)`}>
          <rect width="26" height="38" rx="3.5" fill={c as string} stroke="white" strokeWidth="1.2" />
          <ellipse cx="13" cy="19" rx="8" ry="11" fill="white" opacity="0.22" />
          <text x="13" y="23" textAnchor="middle" fontSize="11" fontWeight="700" fill="white">{t}</text>
        </g>
      ))}
    </g>
  ),
  reversi: (
    <g transform="translate(50 20)">
      <rect width="60" height="60" rx="2" fill="#2e7d55" opacity="0.85" />
      <path d="M15 0v60M30 0v60M45 0v60M0 15h60M0 30h60M0 45h60" stroke="#1d5a3c" strokeWidth="0.8" />
      {[[1, 1, 0], [2, 1, 1], [1, 2, 1], [2, 2, 0], [3, 1, 0], [2, 3, 1]].map(([x, y, c], i) => (
        <circle key={i} cx={x * 15 + 7.5} cy={y * 15 + 7.5} r="5.6" fill={c ? "#f4f5f7" : "#1f2328"} />
      ))}
    </g>
  ),
  mancala: (
    <g transform="translate(34 32)">
      <rect width="92" height="36" rx="12" fill="#7a5636" />
      <rect x="3" y="4" width="11" height="28" rx="5.5" fill="#5b3f2a" /><rect x="78" y="4" width="11" height="28" rx="5.5" fill="#5b3f2a" />
      {[...Array(12)].map((_, i) => <circle key={i} cx={22 + (i % 6) * 10.5} cy={i < 6 ? 11 : 25} r="4.3" fill="#5b3f2a" />)}
      {[[22, 11, "#e5484d"], [24, 12.5, "#3e63dd"], [43, 25, "#ffb224"], [53.5, 11, "#30a46c"], [55, 12.5, "#f4f5f7"], [83.5, 16, "#e5484d"], [83.5, 21, "#ffb224"]].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="1.5" fill={c as string} />
      ))}
    </g>
  ),
  "dots-boxes": (
    <g transform="translate(52 22)">
      <rect x="1" y="1" width="16" height="16" rx="1" fill="#3e63dd" opacity="0.3" /><rect x="19" y="19" width="16" height="16" rx="1" fill="#e5484d" opacity="0.3" />
      <g strokeWidth="1.4" strokeLinecap="round">
        <path d="M0 0h18v18H0z" fill="none" stroke="#3e63dd" />
        <path d="M18 18h18v18H18z" fill="none" stroke="#e5484d" />
        <path d="M36 0h18M54 18v18M0 36v18" stroke={S} />
      </g>
      {[...Array(16)].map((_, i) => <circle key={i} cx={(i % 4) * 18} cy={Math.floor(i / 4) * 18} r="1.6" fill="rgb(255 255 255 / 0.85)" />)}
    </g>
  ),
  "chinese-checkers": (
    <g transform="translate(80 50)">
      <path d="M0-30 26 15H-26ZM0 30-26-15H26Z" fill="rgb(255 255 255 / 0.05)" stroke={S} strokeWidth="0.75" strokeLinejoin="round" />
      {[...Array(7)].flatMap((_, r) => [...Array(7)].map((__, c) => {
        const x = (c - 3) * 6 + (r % 2) * 3, y = (r - 3) * 5.2;
        const col = y < -8 ? "#dc5350" : y > 8 ? "#4b6fd6" : null;
        return Math.abs(x) + Math.abs(y) * 0.6 < 22 ? <circle key={`${r}${c}`} cx={x} cy={y} r={col ? 2.1 : 1.1} fill={col ?? "rgb(255 255 255 / 0.35)"} /> : null;
      }))}
    </g>
  ),
  yacht: (
    <g>
      {[[46, 40, 5, -10], [72, 30, 5, 6], [98, 44, 5, -4], [60, 62, 3, 12], [86, 64, 6, -8]].map(([x, y, v, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r} 9 9)`}>
          <rect width="18" height="18" rx="4" fill={i === 4 ? "#e9a93c" : "rgb(255 255 255 / 0.08)"} stroke={i === 4 ? "#e9a93c" : S} strokeWidth="0.8" />
          {({ 3: [[5, 5], [9, 9], [13, 13]], 5: [[5, 5], [13, 5], [9, 9], [5, 13], [13, 13]], 6: [[5, 4.5], [13, 4.5], [5, 9], [13, 9], [5, 13.5], [13, 13.5]] } as Record<number, number[][]>)[v].map(([cx, cy], k) => (
            <circle key={k} cx={cx} cy={cy} r="1.5" fill={i === 4 ? "#1f2328" : "rgb(255 255 255 / 0.75)"} />
          ))}
        </g>
      ))}
    </g>
  ),
  gomoku: (
    <g transform="translate(50 20)">
      <path d={[...Array(7)].map((_, k) => `M0 ${k * 10}h60M${k * 10} 0v60`).join("")} stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.6" />
      {[[1, 5, 0], [2, 4, 0], [3, 3, 0], [4, 2, 0], [5, 1, 0], [2, 2, 1], [3, 4, 1], [4, 3, 1], [1, 3, 1]].map(([x, y, w], i) => (
        <circle key={i} cx={x * 10} cy={y * 10} r="4.2" fill={w ? "#e6e8eb" : "#1f2328"} stroke={w ? "none" : S} strokeWidth="0.7" />
      ))}
      <path d="M10 50 50 10" stroke="#e9a93c" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
    </g>
  ),
  morris: (
    <g transform="translate(50 20)" fill="none" stroke={S} strokeWidth="0.8">
      <rect width="60" height="60" /><rect x="10" y="10" width="40" height="40" /><rect x="20" y="20" width="20" height="20" />
      <path d="M30 0v20M30 40v20M0 30h20M40 30h20" />
      {[[0, 0, 1], [30, 0, 1], [60, 0, 1], [10, 50, 0], [50, 30, 0], [40, 20, 1], [20, 40, 0]].map(([x, y, w], i) => (
        <circle key={i} cx={x} cy={y} r="3.8" fill={w ? "#e6e8eb" : "#1f2328"} stroke={w ? "none" : S} />
      ))}
      <path d="M0 0h60" stroke="#e9a93c" strokeWidth="1.2" />
    </g>
  ),
  minesweeper: (
    <g transform="translate(52 22)" fontFamily="var(--font-geist-mono)" fontSize="7" fontWeight="600" textAnchor="middle">
      {[...Array(25)].map((_, i) => {
        const x = (i % 5) * 11.2, y = Math.floor(i / 5) * 11.2;
        const open: Record<number, string> = { 0: "", 1: "1", 5: "1", 6: "2", 10: "1", 2: "1", 7: "", 11: "", 12: "1", 15: "2" };
        const isOpen = i in open;
        const nums: Record<string, string> = { "1": "#6b9cf2", "2": "#4fb985" };
        return (
          <g key={i}>
            <rect x={x} y={y} width="10.2" height="10.2" rx="1.5" fill={isOpen ? "rgb(0 0 0 / 0.35)" : "rgb(255 255 255 / 0.12)"} />
            {isOpen && open[i] && <text x={x + 5.1} y={y + 7.6} fill={nums[open[i]]}>{open[i]}</text>}
            {i === 13 && <path d={`M${x + 3.5} ${y + 8}v-6l4 1.6-4 1.6`} fill="#e9a93c" stroke="#e9a93c" strokeWidth="0.6" strokeLinejoin="round" />}
          </g>
        );
      })}
    </g>
  ),
  "2048": (
    <g transform="translate(52 22)" fontFamily="var(--font-geist-sans)" fontWeight="600" textAnchor="middle">
      {[[0, 0, 2, "#2b3036"], [1, 0, 4, "#343b44"], [3, 0, 2, "#2b3036"], [1, 1, 8, "#3a58b0"], [2, 1, 16, "#4b6fd6"], [0, 2, 64, "#3a9f6f"], [2, 2, 128, "#c18526"], [3, 3, 2048, "#f4c25a"], [1, 3, 32, "#2c7d57"]].map(([c, r, v, bg]) => (
        <g key={`${c}${r}`} transform={`translate(${(c as number) * 14.5} ${(r as number) * 14.5})`}>
          <rect width="13" height="13" rx="2.2" fill={bg as string} />
          <text x="6.5" y="8.6" fontSize={(v as number) >= 1000 ? 4.2 : (v as number) >= 100 ? 5 : 6} fill={v === 2048 ? "#1f2328" : "white"}>{v}</text>
        </g>
      ))}
    </g>
  ),
  dominoes: (
    <g>
      {([[44, 40, 0, [6, 3]], [70, 40, 0, [3, 5]], [96, 33, 90, [5, 5]], [110, 40, 0, [5, 1]]] as [number, number, number, [number, number]][]).map(([x, y, rot, [a, b]], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${rot} 13 6.5)`}>
          <rect width="26" height="13" rx="2.5" fill={i === 2 ? "#e9a93c" : "#ece8df"} />
          <path d="M13 2v9" stroke="#b6ad9c" strokeWidth="0.7" />
          {[a, b].map((n, h) => ({ 1: [[6.5, 6.5]], 3: [[3.5, 3.5], [6.5, 6.5], [9.5, 9.5]], 5: [[3.5, 3.5], [9.5, 3.5], [6.5, 6.5], [3.5, 9.5], [9.5, 9.5]], 6: [[3.5, 3], [9.5, 3], [3.5, 6.5], [9.5, 6.5], [3.5, 10], [9.5, 10]] } as Record<number, number[][]>)[n as number].map(([cx, cy], k) => (
            <circle key={`${h}${k}`} cx={cx + h * 13} cy={cy} r="1.2" fill="#1f2328" />
          )))}
        </g>
      ))}
      <g transform="translate(58 62)">{[0, 1, 2].map((k) => <rect key={k} x={k * 16} width="13" height="24" rx="2.5" fill="rgb(255 255 255 / 0.08)" stroke={S} strokeWidth="0.7" />)}</g>
    </g>
  ),
  "word-tiles": (
    <g transform="translate(40 26)" fontFamily="var(--font-geist-sans)" fontWeight="600" textAnchor="middle">
      {[...Array(25)].map((_, k) => <rect key={k} x={(k % 5) * 16} y={Math.floor(k / 5) * 10} width="15" height="9" rx="1.5" fill={[0, 4, 20, 24].includes(k) ? "#7d3532" : [6, 8, 16, 18].includes(k) ? "#24503d" : "rgb(255 255 255 / 0.06)"} opacity="0.8" />)}
      {([[16, 20, "W"], [32, 20, "O"], [48, 20, "R"], [64, 20, "D"], [48, 10, "P"], [48, 30, "A"], [48, 40, "Y"]] as [number, number, string][]).map(([x, y, ch], i) => (
        <g key={i} transform={`translate(${x} ${y - 3})`}>
          <rect width="15" height="15" rx="2" fill={i === 2 ? "#e9a93c" : "#ece8df"} />
          <text x="7.5" y="11" fontSize="9" fill="#1f2328">{ch}</text>
        </g>
      ))}
    </g>
  ),
  "sea-battle": (
    <g transform="translate(50 20)">
      <rect width="60" height="60" rx="3" fill="#1f4466" opacity="0.7" />
      <path d={[...Array(5)].map((_, k) => `M0 ${(k + 1) * 10}h60M${(k + 1) * 10} 0v60`).join("")} stroke="#16324a" strokeWidth="0.8" />
      <rect x="11" y="11" width="38" height="8" rx="4" fill="#7d8b99" />
      <rect x="41" y="31" width="8" height="28" rx="4" fill="#7d8b99" />
      {[[15, 15, 1], [25, 15, 1], [45, 45, 1], [25, 35, 0], [5, 45, 0], [55, 5, 0]].map(([x, y, h], i) => (
        <circle key={i} cx={x} cy={y} r={h ? 2.6 : 1.4} fill={h ? "#dc5350" : "rgb(255 255 255 / 0.5)"} />
      ))}
    </g>
  ),
  "go-fish": (
    <g>
      {[[52, -12, "7", "♥", "#d23f3c"], [68, 0, "7", "♣", "#1f2328"], [84, 12, "7", "♠", "#1f2328"]].map(([x, r, rank, suit, c], i) => (
        <g key={i} transform={`translate(${x} 26) rotate(${r} 12 18)`}>
          <rect width="24" height="35" rx="3" fill="#f7f6f2" />
          <text x="4" y="8" fontSize="6.5" fontWeight="600" fill={c as string}>{rank}</text>
          <text x="12" y="23" fontSize="11" textAnchor="middle" fill={c as string}>{suit}</text>
        </g>
      ))}
      <path d="M116 46c6-6 14-6 18 0-4 6-12 6-18 0Zm0 0-5-4v8Z" fill="#4b6fd6" />
      <circle cx="129" cy="45" r="0.9" fill="white" />
    </g>
  ),
  flip: (
    <g>
      <g transform="translate(48 22) rotate(-10 15 21)"><rect width="30" height="42" rx="4" fill="#dc5350" stroke="white" strokeWidth="1.5" /><text x="15" y="27" fontSize="14" fontWeight="700" textAnchor="middle" fill="white">7</text></g>
      <g transform="translate(82 22) rotate(10 15 21)"><rect width="30" height="42" rx="4" fill="#15171b" stroke="#26b5a6" strokeWidth="1.5" /><text x="15" y="27" fontSize="13" fontWeight="700" textAnchor="middle" fill="#26b5a6">+5</text></g>
      <path d="M72 16c6-6 14-6 18 0" fill="none" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1.5" strokeLinecap="round" /><path d="M88 12l2 4-4 1" fill="none" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  ),
  "crazy-eights": (
    <g>
      {[[46, -14, "8", "♠", "#1f2328"], [66, -2, "8", "♥", "#d23f3c"], [86, 10, "8", "♦", "#d23f3c"]].map(([x, r, rank, suit, c], i) => (
        <g key={i} transform={`translate(${x} 22) rotate(${r} 12 18)`}>
          <rect width="24" height="35" rx="3" fill="#f7f6f2" />
          <text x="4" y="8" fontSize="6.5" fontWeight="600" fill={c as string}>{rank}</text>
          <text x="12" y="23" fontSize="11" textAnchor="middle" fill={c as string}>{suit}</text>
        </g>
      ))}
      <text x="128" y="44" fontSize="16" textAnchor="middle" fill="#e9a93c">♣</text>
    </g>
  ),
  hearts: (
    <g>
      {[[50, -10, "Q", "♠", "#1f2328"], [70, 0, "A", "♥", "#d23f3c"], [90, 10, "7", "♥", "#d23f3c"]].map(([x, r, rank, suit, c], i) => (
        <g key={i} transform={`translate(${x} 22) rotate(${r} 12 18)`}>
          <rect width="24" height="35" rx="3" fill="#f7f6f2" />
          <text x="4" y="8" fontSize="6.5" fontWeight="600" fill={c as string}>{rank}</text>
          <text x="12" y="23" fontSize="11" textAnchor="middle" fill={c as string}>{suit}</text>
        </g>
      ))}
    </g>
  ),
  spades: (
    <g>
      {[[46, 22, "A"], [70, 14, "K"], [94, 22, "Q"]].map(([x, y, rank], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <rect width="24" height="35" rx="3" fill="#f7f6f2" />
          <text x="4" y="8" fontSize="6.5" fontWeight="600" fill="#1f2328">{rank}</text>
          <text x="12" y="23" fontSize="11" textAnchor="middle" fill="#1f2328">♠</text>
        </g>
      ))}
    </g>
  ),
  "gin-rummy": (
    <g>
      {[[34, "5", "♦", "#d23f3c"], [48, "6", "♦", "#d23f3c"], [62, "7", "♦", "#d23f3c"], [90, "9", "♣", "#1f2328"], [104, "9", "♠", "#1f2328"], [118, "9", "♥", "#d23f3c"]].map(([x, rank, suit, c], i) => (
        <g key={i} transform={`translate(${x} 22)`}>
          <rect width="20" height="30" rx="2.5" fill="#f7f6f2" stroke="#d6d2c8" strokeWidth="0.5" />
          <text x="3.5" y="7.5" fontSize="6" fontWeight="600" fill={c as string}>{rank}</text>
          <text x="10" y="21" fontSize="9" textAnchor="middle" fill={c as string}>{suit}</text>
        </g>
      ))}
    </g>
  ),
  solitaire: (
    <g fontFamily="var(--font-geist-sans)" fontWeight="600" textAnchor="middle">
      {[0, 1, 2, 3].map((c) => (
        <g key={c} transform={`translate(${46 + c * 18} 24)`}>
          {[...Array(c + 1)].map((_, k) => <rect key={k} y={k * 5} width="15" height="21" rx="2" fill={k === c ? "#f7f6f2" : "rgb(255 255 255 / 0.08)"} stroke={k === c ? "none" : S} strokeWidth="0.6" />)}
          <text x="7.5" y={c * 5 + 13} fontSize="8" fill={c % 2 ? "#d23f3c" : "#1f2328"}>{["K", "Q", "J", "10"][c]}</text>
        </g>
      ))}
      <rect x="46" y="62" width="15" height="21" rx="2" fill="none" stroke="#3a9f6f" strokeWidth="0.8" strokeDasharray="2 1.5" />
    </g>
  ),
  "word-guess": (
    <g transform="translate(50 22)" fontFamily="var(--font-geist-sans)" fontWeight="600" fontSize="7" textAnchor="middle">
      {["CRANE", "SLOTH", "PLANT"].map((w, r) => [...w].map((ch, c) => {
        const bg = r === 2 ? "#3a9f6f" : (r === 0 && (c === 2 || c === 3)) || (r === 1 && c === 3) ? (c === 3 ? "#3a9f6f" : "#c18526") : "rgb(255 255 255 / 0.08)";
        return <g key={`${r}${c}`} transform={`translate(${c * 12.5} ${r * 13})`}><rect width="11" height="11" rx="1.5" fill={bg} /><text x="5.5" y="8" fill="white">{ch}</text></g>;
      }))}
      {[0, 1, 2, 3, 4].map((c) => <rect key={c} x={c * 12.5} y="39" width="11" height="11" rx="1.5" fill="none" stroke="rgb(255 255 255 / 0.2)" strokeWidth="0.6" />)}
    </g>
  ),
  nonograms: (
    <g transform="translate(58 18)">
      {[[0, 1, 1, 0, 0, 1, 1, 0], [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1], [0, 1, 1, 1, 1, 1, 1, 0], [0, 0, 1, 1, 1, 1, 0, 0], [0, 0, 0, 1, 1, 0, 0, 0]].map((row, r) => row.map((v, c) => (
        <rect key={`${r}${c}`} x={c * 8} y={r * 8 + 14} width="7.2" height="7.2" rx="0.8" fill={v ? (r === 1 && c === 2 ? "#e5484d" : "rgb(255 255 255 / 0.8)") : "rgb(255 255 255 / 0.06)"} />
      )))}
      <g fontFamily="var(--font-geist-mono)" fontSize="4.5" fill="rgb(255 255 255 / 0.5)" textAnchor="end">
        {["2 2", "8", "8", "6", "4", "2"].map((t, r) => <text key={r} x="-2" y={r * 8 + 19.5}>{t}</text>)}
      </g>
    </g>
  ),
  "code-breaker": (
    <g transform="translate(52 20)">
      {[[0, 3, 1, 4], [2, 3, 5, 1], [2, 3, 4, 0]].map((row, r) => (
        <g key={r} transform={`translate(0 ${r * 15})`}>
          {row.map((c, k) => <circle key={k} cx={6 + k * 13} cy="6" r="5" fill={["#e5484d", "#f0a63a", "#f4d03f", "#3a9f6f", "#4b8fe0", "#ece8df"][c]} />)}
          {[0, 1, 2, 3].map((k) => <circle key={k} cx={58 + (k % 2) * 4.5} cy={3.8 + Math.floor(k / 2) * 4.5} r="1.6" fill={k < r ? "white" : "none"} stroke="rgb(255 255 255 / 0.5)" strokeWidth="0.5" />)}
        </g>
      ))}
      {[0, 1, 2, 3].map((k) => <circle key={k} cx={6 + k * 13} cy="51" r="5" fill="none" stroke={S} strokeWidth="0.7" strokeDasharray="1.5 1.2" />)}
    </g>
  ),
  "lights-out": (
    <g transform="translate(55 16)">
      {[...Array(25)].map((_, i) => {
        const on = [1, 5, 6, 7, 11, 18, 22, 23, 24].includes(i);
        return <rect key={i} x={(i % 5) * 10.5} y={Math.floor(i / 5) * 10.5 + 4} width="9" height="9" rx="2" fill={on ? "#fcd34d" : "rgb(255 255 255 / 0.06)"} style={on ? { filter: "drop-shadow(0 0 2px rgb(252 211 77 / 0.6))" } : undefined} />;
      })}
    </g>
  ),
  backgammon: (
    <g transform="translate(40 18)">
      <rect width="80" height="64" rx="2" fill="#24503d" stroke="#3b2a1c" strokeWidth="2" />
      {[...Array(12)].map((_, k) => {
        const x = k * 6.3 + (k >= 6 ? 4 : 1.5);
        return <g key={k}><path d={`M${x},1L${x + 3.1},26L${x + 6.2},1Z`} fill={k % 2 ? "#c9a46a" : "#7d3532"} /><path d={`M${x},63L${x + 3.1},38L${x + 6.2},63Z`} fill={k % 2 ? "#7d3532" : "#c9a46a"} /></g>;
      })}
      {[[4.6, 59, 1], [4.6, 54, 1], [74, 5, 0], [74, 10, 0], [61, 59, 1], [36, 5, 0]].map(([x, y, l], i) => <circle key={i} cx={x} cy={y} r="2.8" fill={l ? "#ece8df" : "#1f2328"} stroke={l ? "#b6ad9c" : "#596069"} strokeWidth="0.4" />)}
    </g>
  ),
  hex: (
    <g transform="translate(36 22)">
      {[...Array(25)].map((_, i) => {
        const r = Math.floor(i / 5), c = i % 5, x = c * 9 + r * 4.5, y = r * 7.8;
        const p = [2, 7, 11, 16, 21].includes(i) ? "#e5484d" : [5, 6, 13, 9, 18].includes(i) ? "#4b8fe0" : null;
        return <path key={i} d={`M${x + 4.5},${y}l3.9,2.25v4.5l-3.9,2.25l-3.9,-2.25v-4.5z`} fill={p ?? "rgb(255 255 255 / 0.07)"} stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.4" />;
      })}
    </g>
  ),
  "wall-race": (
    <g transform="translate(50 18)">
      {[...Array(36)].map((_, i) => <rect key={i} x={(i % 6) * 10.5} y={Math.floor(i / 6) * 10.5} width="8.5" height="8.5" rx="1.2" fill={F} />)}
      <rect x="10.5" y="40" width="19" height="2" rx="0.6" fill="#c9a46a" />
      <rect x="40" y="10.5" width="2" height="19" rx="0.6" fill="#c9a46a" />
      <rect x="21" y="19" width="19" height="2" rx="0.6" fill="#c9a46a" />
      <circle cx="25.5" cy="56" r="3.4" fill="#f0a63a" />
      <circle cx="36" cy="4.25" r="3.4" fill="#4b8fe0" />
    </g>
  ),
  "border-flags": (
    <g transform="translate(36 20)" fontFamily="var(--font-geist-sans)" fontWeight="600" fontSize="6" textAnchor="middle">
      {[0, 1, 2, 3, 4].map((f) => (
        <g key={f} transform={`translate(${f * 18} 0)`}>
          {[0, 1, 2].map((k) => { const c = ["#e5484d", "#3a9f6f", "#4b8fe0", "#f0a63a", "#2fb5b5"][(f + (k === 2 ? 1 : 0)) % 5]; return f < 4 || k < 2 ? <g key={k} transform={`translate(1 ${k * 8})`}><rect width="14" height="7" rx="1" fill="#1b1f24" stroke={c} strokeWidth="0.7" /><text x="7" y="5.3" fill={c}>{f + k + 3}</text></g> : null; })}
          <path d={`M4 28v8`} stroke={S} strokeWidth="0.7" /><path d="M4.4 28.3h7l-1.8 2 1.8 2h-7z" fill={f === 1 ? "#3a9f6f" : f === 3 ? "#e5484d" : S} />
          {[0, 1].map((k) => <rect key={k} x="1" y={40 + k * 8} width="14" height="7" rx="1" fill="rgb(255 255 255 / 0.08)" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.5" />)}
        </g>
      ))}
    </g>
  ),
  cribbage: (
    <g>
      <rect x="34" y="58" width="92" height="20" rx="3" fill="#7a5a2e" />
      {[0, 1].map((r) => [...Array(20)].map((_, k) => <circle key={`${r}${k}`} cx={40 + k * 4.2} cy={64 + r * 8} r="0.9" fill="#3b2a1c" />))}
      <circle cx={40 + 12 * 4.2} cy="64" r="1.6" fill="#4b8fe0" /><circle cx={40 + 7 * 4.2} cy="72" r="1.6" fill="#e9a93c" />
      {[2, 1, 0].map((st, k) => (
        <g key={k} transform={`translate(${58 + k * 13} ${18 + Math.abs(k - 1) * 3}) rotate(${(k - 1) * 10} 8 11)`}>
          <rect width="16" height="23" rx="2" fill="#f7f6f2" />
          <text x="8" y="14" fontSize="9" fontWeight="600" textAnchor="middle" fill={st ? "#d23f3c" : "#1f2328"}>{["5", "J", "5"][k]}</text>
        </g>
      ))}
    </g>
  ),
  sudoku: (
    <g transform="translate(50 20)" fontFamily="var(--font-geist-mono)" fontSize="6.5" textAnchor="middle">
      <rect width="60" height="60" fill="none" stroke={S} strokeWidth="0.75" />
      <path d="M20 0v60M40 0v60M0 20h60M0 40h60" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.75" />
      {["5", "3", "", "7", "", "9", "", "1", "8", "4", "", "6"].map((d, i) => d && <text key={i} x={10 + (i % 3) * 20} y={12 + Math.floor(i / 3) * 14} fill={i === 7 ? "#3b82f6" : "rgb(255 255 255 / 0.6)"}>{d}</text>)}
    </g>
  ),
  "ball-sort": (
    <g fill="none" strokeWidth="0.9">
      {[["#ef4444", "#3b82f6", "#ef4444"], ["#22c55e", "#22c55e", "#3b82f6"], ["#3b82f6", "#ef4444"], []].map((t, i) => (
        <g key={i} transform={`translate(${52 + i * 15} 26)`}>
          <path d="M0 0v42a5 5 0 0 0 10 0V0" stroke={S} />
          {t.map((c, j) => <circle key={j} cx="5" cy={42 - j * 10} r="3.8" fill={c} />)}
        </g>
      ))}
    </g>
  ),
  "tile-shift": (
    <g transform="translate(52 22)" fontFamily="var(--font-geist-mono)" fontSize="7" textAnchor="middle">
      {[1, 2, 3, 4, 5, 6, 7, 0, 8].map((v, i) => v ? (
        <g key={i} transform={`translate(${(i % 3) * 19} ${Math.floor(i / 3) * 19})`}>
          <rect width="17" height="17" rx="2" fill={v === 8 ? "rgb(59 130 246 / 0.2)" : F} stroke={v === 8 ? "#3b82f6" : "rgb(255 255 255 / 0.25)"} strokeWidth="0.75" />
          <text x="8.5" y="11" fill="rgb(255 255 255 / 0.7)">{v}</text>
        </g>
      ) : null)}
    </g>
  ),
};

export function GameArt({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden>
      {ART[id]}
    </svg>
  );
}
