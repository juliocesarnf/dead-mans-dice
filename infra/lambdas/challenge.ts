import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { broadcastRoomState } from "./broadcast";
import { nextActiveTurnIndex } from "./rules";
import { getRoomCodeForConnection } from "./roomLookup";
import { HandlerError, updateRoom } from "./roomStore";
import type { ChallengeResult } from "./types";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const roomCode = await getRoomCodeForConnection(connectionId);
  if (!roomCode) {
    return { statusCode: 400, body: "not in a room" };
  }

  try {
    const room = await updateRoom(roomCode, (current) => {
      if (!current || !current.currentBid || current.status !== "playing") {
        throw new HandlerError(400, "no active bid to challenge");
      }
      if (current.turnOrder[current.currentTurnIndex] !== connectionId) {
        throw new HandlerError(400, "not your turn");
      }

      const bid = current.currentBid;
      const actualCount = current.players.reduce(
        (total, p) => total + p.dice.filter((value) => value === bid.faceValue).length,
        0
      );
      const bidWasTrue = actualCount >= bid.quantity;
      const loserId = bidWasTrue ? connectionId : bid.playerId;

      const result: ChallengeResult = {
        bidderId: bid.playerId,
        challengerId: connectionId,
        bid,
        actualCount,
        bidWasTrue,
        loserId,
        revealedDice: Object.fromEntries(current.players.map((p) => [p.connectionId, p.dice])),
      };

      const players = current.players.map((p) =>
        p.connectionId === loserId ? { ...p, diceCount: Math.max(0, p.diceCount - 1) } : p
      );
      const loser = players.find((p) => p.connectionId === loserId)!;
      const stillInGame = players.filter((p) => p.diceCount > 0);

      if (stillInGame.length <= 1) {
        return {
          type: "save",
          room: { ...current, players, currentBid: null, lastChallenge: result, status: "finished" },
        };
      }

      const resetPlayers = players.map((p) => ({ ...p, dice: [], isReady: false }));
      const loserIndex = current.turnOrder.indexOf(loserId);
      const currentTurnIndex =
        loser.diceCount > 0 ? loserIndex : nextActiveTurnIndex(current.turnOrder, resetPlayers, loserIndex);

      return {
        type: "save",
        room: { ...current, players: resetPlayers, currentBid: null, lastChallenge: result, currentTurnIndex },
      };
    });

    if (room) await broadcastRoomState(room);
    return { statusCode: 200, body: "ok" };
  } catch (err) {
    if (err instanceof HandlerError) return { statusCode: err.statusCode, body: err.message };
    throw err;
  }
};
