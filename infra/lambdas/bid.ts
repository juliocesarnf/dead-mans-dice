import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { broadcastRoomState } from "./broadcast";
import { isHigherBid, nextActiveTurnIndex } from "./rules";
import { getRoomCodeForConnection } from "./roomLookup";
import { HandlerError, updateRoom } from "./roomStore";
import type { Bid } from "./types";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const roomCode = await getRoomCodeForConnection(connectionId);
  if (!roomCode) {
    return { statusCode: 400, body: "not in a room" };
  }

  const body = JSON.parse(event.body ?? "{}") as { quantity?: number; faceValue?: number };
  if (!body.quantity || !body.faceValue) {
    return { statusCode: 400, body: "quantity and faceValue are required" };
  }
  const quantity = body.quantity;
  const faceValue = body.faceValue;

  try {
    const room = await updateRoom(roomCode, (current) => {
      if (!current) throw new HandlerError(400, "room not found");
      if (current.status === "finished") throw new HandlerError(400, "game is finished");
      if (current.turnOrder[current.currentTurnIndex] !== connectionId) {
        throw new HandlerError(400, "not your turn");
      }

      const stillRolling = current.players.some((p) => p.diceCount > 0 && p.dice.length === 0);
      if (stillRolling) throw new HandlerError(400, "waiting for all players to roll");

      const bid: Bid = { playerId: connectionId, quantity, faceValue };
      if (!isHigherBid(bid, current.currentBid)) {
        throw new HandlerError(400, "bid must raise the quantity, or match it with a higher face value");
      }

      return {
        type: "save",
        room: {
          ...current,
          currentBid: bid,
          status: "playing",
          currentTurnIndex: nextActiveTurnIndex(current.turnOrder, current.players, current.currentTurnIndex),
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
