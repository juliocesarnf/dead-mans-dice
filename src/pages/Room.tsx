import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import Die from "../components/Die";
import PlayerCard from "../components/PlayerCard";
import { useGameSocket } from "../hooks/useGameSocket";
import type { RoomStatus } from "../types";

const FACE_VALUES = [1, 2, 3, 4, 5, 6];

const STATUS_LABEL: Record<RoomStatus, string> = {
  waiting: "Aguardando jogadores",
  playing: "Rodada em andamento",
  finished: "Partida encerrada",
};

export default function Room() {
  const { roomCode = "" } = useParams();
  const location = useLocation();
  const stateNickname = (location.state as { nickname?: string } | null)?.nickname ?? null;

  const [nicknameInput, setNicknameInput] = useState("");
  const [nickname, setNickname] = useState<string | null>(stateNickname);

  const { status, room, viewerConnectionId, roll, bid, challenge, restart } = useGameSocket(roomCode, nickname);

  const [quantity, setQuantity] = useState(1);
  const [faceValue, setFaceValue] = useState(1);

  if (!nickname) {
    return (
      <main className="mx-auto flex min-h-svh max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-2xl font-bold text-amber-100">Entrar na sala {roomCode}</h1>
        <input
          value={nicknameInput}
          onChange={(e) => setNicknameInput(e.target.value)}
          placeholder="Seu apelido"
          className="w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-amber-400"
        />
        <button
          disabled={nicknameInput.trim().length === 0}
          onClick={() => setNickname(nicknameInput.trim())}
          className="w-full rounded-md bg-amber-500 px-4 py-2 font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Entrar
        </button>
      </main>
    );
  }

  const me = room?.players.find((p) => p.connectionId === viewerConnectionId) ?? null;
  const currentTurnPlayerId = room?.turnOrder[room.currentTurnIndex];
  const isMyTurn = room?.status !== "finished" && currentTurnPlayerId === viewerConnectionId;
  const canRoll = room?.status !== "finished" && !!me && me.diceCount > 0 && (me.dice?.length ?? 0) === 0;
  const winner = room?.status === "finished" ? room.players.find((p) => p.diceCount > 0) : null;
  const lastChallenge = room?.lastChallenge;
  const stillRolling = room?.players.filter((p) => p.diceCount > 0 && !p.isReady) ?? [];
  const allRolled = stillRolling.length === 0;
  const nicknameFor = (connectionId: string) =>
    room?.players.find((p) => p.connectionId === connectionId)?.nickname ?? "?";

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-amber-100 sm:text-2xl">Sala {roomCode}</h1>
          <p className="text-sm text-slate-400">
            {room ? STATUS_LABEL[room.status] : connectionStatusLabel(status)}
          </p>
        </div>
        <button
          onClick={() => navigator.clipboard.writeText(roomCode)}
          className="shrink-0 rounded-md border border-slate-600 px-2.5 py-2 text-xs text-slate-300 hover:border-amber-400 hover:text-amber-300 sm:px-3 sm:text-sm"
        >
          Copiar código
        </button>
      </header>

      {winner && (
        <section className="flex flex-col items-center gap-3 rounded-xl border border-amber-400 bg-amber-500/10 p-4 text-center">
          <p className="text-lg font-bold text-amber-200">🏆 {winner.nickname} venceu a partida!</p>
          <button
            onClick={restart}
            className="rounded-md bg-amber-500 px-4 py-2.5 font-semibold text-slate-900 hover:bg-amber-400"
          >
            Jogar novamente
          </button>
        </section>
      )}

      {lastChallenge && (
        <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Último desafio</h2>
          <p className="text-slate-300">
            {nicknameFor(lastChallenge.challengerId)} desafiou a aposta de {nicknameFor(lastChallenge.bidderId)} (
            {lastChallenge.bid.quantity} × dado {lastChallenge.bid.faceValue}). Contagem real:{" "}
            <span className="font-semibold text-amber-200">{lastChallenge.actualCount}</span>.{" "}
            {lastChallenge.bidWasTrue ? "A aposta era verdadeira." : "A aposta era mentira!"}{" "}
            <span className="text-red-400">{nicknameFor(lastChallenge.loserId)} perdeu um dado.</span>
          </p>
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {room?.players.map((player) => (
          <PlayerCard
            key={player.connectionId}
            player={player}
            isMe={player.connectionId === viewerConnectionId}
            isTurn={player.connectionId === currentTurnPlayerId}
          />
        ))}
      </section>

      {me && (
        <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Seus dados</h2>
          <div className="flex gap-2">
            {me.dice && me.dice.length > 0 ? (
              me.dice.map((value, i) => <Die key={i} value={value} />)
            ) : (
              <p className="text-slate-500">Ainda não rolados.</p>
            )}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Aposta atual</h2>
        {room?.currentBid ? (
          <p className="text-lg text-amber-200">
            {room.currentBid.quantity} × dado {room.currentBid.faceValue}
          </p>
        ) : (
          <p className="text-slate-500">Nenhuma aposta ainda.</p>
        )}
      </section>

      {!winner && (
        <section className="flex flex-col gap-3 rounded-xl border border-slate-700 bg-slate-900/60 p-4">
          <button
            onClick={roll}
            disabled={!canRoll}
            className="w-full rounded-md bg-slate-700 px-4 py-2.5 font-semibold text-slate-100 hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            Rolar dados
          </button>

          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col text-xs text-slate-400">
              Quantidade
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-16 rounded-md border border-slate-600 bg-slate-800 px-2 py-2 text-slate-100 sm:w-20"
              />
            </label>
            <label className="flex flex-col text-xs text-slate-400">
              Face
              <select
                value={faceValue}
                onChange={(e) => setFaceValue(Number(e.target.value))}
                className="w-16 rounded-md border border-slate-600 bg-slate-800 px-2 py-2 text-slate-100 sm:w-20"
              >
                {FACE_VALUES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => bid(quantity, faceValue)}
              disabled={!isMyTurn || !allRolled}
              className="flex-1 rounded-md bg-amber-500 px-4 py-2.5 font-semibold text-slate-900 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
            >
              Apostar
            </button>
          </div>

          <button
            onClick={challenge}
            disabled={!room?.currentBid || !isMyTurn}
            className="w-full rounded-md border border-red-500 px-4 py-2.5 font-semibold text-red-400 hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            Desafiar (Liar!)
          </button>

          {!allRolled && room?.status === "playing" && (
            <p className="text-xs text-slate-500">
              Aguardando rolagem de {stillRolling.map((p) => p.nickname).join(", ")}...
            </p>
          )}

          {allRolled && !isMyTurn && room?.status === "playing" && (
            <p className="text-xs text-slate-500">Aguardando a vez de {nicknameFor(currentTurnPlayerId ?? "")}...</p>
          )}
        </section>
      )}
    </main>
  );
}

function connectionStatusLabel(status: "connecting" | "open" | "closed" | "error"): string {
  switch (status) {
    case "connecting":
      return "Conectando...";
    case "open":
      return "Conectado";
    case "closed":
      return "Desconectado";
    case "error":
      return "Erro de conexão";
  }
}
