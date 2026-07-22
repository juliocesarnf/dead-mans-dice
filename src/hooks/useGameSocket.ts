import { useCallback, useEffect, useRef, useState } from "react";
import { getClientId } from "../lib/clientId";
import type { RoomState, ServerMessage } from "../types";

export type ConnectionStatus = "connecting" | "open" | "closed" | "error";

const WEBSOCKET_URL = import.meta.env.VITE_WEBSOCKET_URL as string | undefined;

export function useGameSocket(roomCode: string, nickname: string | null) {
  const socketRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [viewerConnectionId, setViewerConnectionId] = useState<string | null>(null);

  useEffect(() => {
    if (!nickname) return;
    if (!WEBSOCKET_URL) {
      setStatus("error");
      return;
    }

    const clientId = getClientId(roomCode);
    const url = `${WEBSOCKET_URL}?roomCode=${encodeURIComponent(roomCode)}&nickname=${encodeURIComponent(nickname)}&clientId=${encodeURIComponent(clientId)}`;
    const socket = new WebSocket(url);
    socketRef.current = socket;
    setStatus("connecting");

    socket.addEventListener("open", () => setStatus("open"));
    socket.addEventListener("close", () => setStatus("closed"));
    socket.addEventListener("error", () => setStatus("error"));
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data) as ServerMessage;
      if (message.type === "roomState") {
        setRoom(message.room);
        setViewerConnectionId(message.viewerConnectionId);
      }
    });

    return () => socket.close();
  }, [roomCode, nickname]);

  const send = useCallback((payload: Record<string, unknown>) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(payload));
    }
  }, []);

  return {
    status,
    room,
    viewerConnectionId,
    roll: () => send({ action: "roll" }),
    bid: (quantity: number, faceValue: number) => send({ action: "bid", quantity, faceValue }),
    challenge: () => send({ action: "challenge" }),
    restart: () => send({ action: "restart" }),
  };
}
