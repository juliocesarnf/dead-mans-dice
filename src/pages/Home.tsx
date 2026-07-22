import { useState } from "react";
import { useNavigate } from "react-router-dom";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomRoomCode(): string {
  return Array.from({ length: 4 }, () => ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)]).join("");
}

export default function Home() {
  const navigate = useNavigate();
  const [nickname, setNickname] = useState("");
  const [roomCode, setRoomCode] = useState("");

  const canSubmit = nickname.trim().length > 0;

  function enterRoom(code: string) {
    if (!canSubmit || code.trim().length === 0) return;
    navigate(`/sala/${code.trim().toUpperCase()}`, { state: { nickname: nickname.trim() } });
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-6 px-4 text-center sm:gap-8 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-amber-100 sm:text-5xl">🎲 Dados do Homem Morto</h1>
        <p className="mt-2 text-slate-400">Blefe, aposte e desafie a tripulação.</p>
      </div>

      <div className="flex w-full flex-col gap-4 rounded-xl border border-slate-700 bg-slate-900/60 p-5 shadow-xl sm:p-6">
        <label className="flex flex-col gap-1 text-left text-sm text-slate-300">
          Apelido
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={20}
            placeholder="Jack Sparrow"
            className="rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-amber-400"
          />
        </label>

        <button
          disabled={!canSubmit}
          onClick={() => enterRoom(randomRoomCode())}
          className="rounded-md bg-amber-500 px-4 py-2 font-semibold text-slate-900 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Criar sala
        </button>

        <div className="flex items-center gap-2 text-xs uppercase text-slate-500">
          <div className="h-px flex-1 bg-slate-700" />
          ou
          <div className="h-px flex-1 bg-slate-700" />
        </div>

        <label className="flex flex-col gap-1 text-left text-sm text-slate-300">
          Código da sala
          <input
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value)}
            maxLength={6}
            placeholder="ABCD"
            className="rounded-md border border-slate-600 bg-slate-800 px-3 py-2 uppercase tracking-widest text-slate-100 outline-none focus:border-amber-400"
          />
        </label>

        <button
          disabled={!canSubmit || roomCode.trim().length === 0}
          onClick={() => enterRoom(roomCode)}
          className="rounded-md border border-amber-500 px-4 py-2 font-semibold text-amber-400 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Entrar na sala
        </button>
      </div>
    </main>
  );
}
