import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { broadcastRoomState } from "./broadcast";
import { getRoomCodeForConnection } from "./roomLookup";
import { HandlerError, updateRoom } from "./roomStore";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const roomCode = await getRoomCodeForConnection(connectionId);
  if (!roomCode) {
    return { statusCode: 400, body: "not in a room" };
  }

  try {
    const room = await updateRoom(roomCode, (current) => {
      if (!current) throw new HandlerError(400, "room not found");
      if (current.status === "finished") throw new HandlerError(400, "game is finished");

      const player = current.players.find((p) => p.connectionId === connectionId);
      if (!player) throw new HandlerError(400, "player not found in room");
      if (player.diceCount === 0) throw new HandlerError(400, "eliminated players cannot roll");
      if (player.dice.length > 0) throw new HandlerError(400, "already rolled this round");

      const players = current.players.map((p) =>
        p.connectionId === connectionId
          ? {
              ...p,
              dice: Array.from({ length: p.diceCount }, () => 1 + Math.floor(Math.random() * 6)),
              isReady: true,
            }
          : p
      );

      return { type: "save", room: { ...current, players } };
    });

    if (room) await broadcastRoomState(room);
    return { statusCode: 200, body: "ok" };
  } catch (err) {
    if (err instanceof HandlerError) return { statusCode: err.statusCode, body: err.message };
    throw err;
  }
};
