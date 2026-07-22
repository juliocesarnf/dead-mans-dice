import type { PlayerView } from "../types";

interface PlayerCardProps {
  player: PlayerView;
  isMe: boolean;
  isTurn: boolean;
}

export default function PlayerCard({ player, isMe, isTurn }: PlayerCardProps) {
  return (
    <div
      className={`rounded-lg border p-3 text-left transition ${
        isTurn ? "border-amber-400 bg-amber-500/10" : "border-slate-700 bg-slate-900/60"
      }`}
    >
      <p className="truncate font-semibold text-slate-100">
        {player.nickname}
        {isMe && <span className="ml-1 text-xs text-amber-400">(você)</span>}
      </p>
      <p className="text-sm text-slate-400">
        {player.diceCount} dado{player.diceCount === 1 ? "" : "s"}
      </p>
    </div>
  );
}
