import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { broadcastRoomState } from "./broadcast";
import { getRoomCodeForConnection } from "./roomLookup";
import { HandlerError, updateRoom } from "./roomStore";

const STARTING_DICE = 5;

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const roomCode = await getRoomCodeForConnection(connectionId);
  if (!roomCode) {
    return { statusCode: 400, body: "not in a room" };
  }

  try {
    const room = await updateRoom(roomCode, (current) => {
      if (!current) throw new HandlerError(400, "room not found");
      if (current.status !== "finished") throw new HandlerError(400, "game is not finished");
      if (!current.players.some((p) => p.connectionId === connectionId)) {
        throw new HandlerError(400, "player not found in room");
      }

      const players = current.players.map((p) => ({ ...p, diceCount: STARTING_DICE, dice: [], isReady: false }));

      return {
        type: "save",
        room: {
          ...current,
          players,
          currentBid: null,
          lastChallenge: null,
          status: "waiting",
          currentTurnIndex: 0,
        },
      };
    });

    if (room) await broadcastRoomState(room);
    return { statusCode: 200, body: "ok" };
  } catch (err) {
    if (err instanceof HandlerError) return { statusCode: err.statusCode, body: err.message };
    throw err;
  }
};
