"use client";
import { useProfile } from "@/lib/profile";
import { levelOf } from "@/components/Shell";
import { Avatar } from "@/components/Avatar";

export function ProfileClient() {
  const [p, save] = useProfile();
  const level = levelOf(p.xp), floor = 50 * (level - 1) ** 2, next = 50 * level ** 2;
  const stats = [
    ["Level", level],
    ["Experience", `${p.xp} XP`],
    ["Coins", p.coins],
    ["Games played", p.played],
    ["Wins", p.wins],
    ["Win rate", p.played ? `${Math.round((p.wins / p.played) * 100)}%` : "–"],
  ];
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <Avatar name={p.nickname || "Guest"} size={64} />
        <div className="flex-1">
          <span className="label">Nickname</span>
          <input value={p.nickname} onChange={(e) => save({ ...p, nickname: e.target.value.slice(0, 20) })} placeholder="Pick a nickname"
            className="block w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-faint border-b border-transparent focus:border-line-strong pb-1" />
        </div>
      </div>
      <div>
        <div className="flex justify-between text-sm mb-2"><span className="text-muted">Level {level}</span><span className="font-mono text-faint">{p.xp} / {next} XP</span></div>
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden"><div className="h-full bg-blue-500 rounded-full" style={{ width: `${((p.xp - floor) / (next - floor)) * 100}%` }} /></div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-line border border-line rounded-xl overflow-hidden">
        {stats.map(([k, v]) => (
          <div key={k} className="bg-bg p-5">
            <div className="label">{k}</div>
            <div className="text-2xl font-semibold tracking-tight mt-1.5">{v}</div>
          </div>
        ))}
      </div>
      <p className="text-sm text-faint">Your profile lives only in this browser. Nothing is uploaded.</p>
    </div>
  );
}
