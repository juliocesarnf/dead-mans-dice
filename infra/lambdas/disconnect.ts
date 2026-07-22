import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { DeleteCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { broadcastRoomState } from "./broadcast";
import { ddb } from "./dynamo";
import { firstActiveTurnIndexFrom } from "./rules";
import { updateRoom } from "./roomStore";
import type { Connection } from "./types";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;

  const connection = await ddb.send(
    new GetCommand({ TableName: process.env.CONNECTIONS_TABLE, Key: { connectionId } })
  );
  await ddb.send(new DeleteCommand({ TableName: process.env.CONNECTIONS_TABLE, Key: { connectionId } }));

  if (!connection.Item) {
    return { statusCode: 200, body: "disconnected" };
  }

  const { roomCode } = connection.Item as Connection;

  const room = await updateRoom(roomCode, (current) => {
    if (!current) return { type: "delete" };

    const removedIndex = current.turnOrder.indexOf(connectionId);
    if (removedIndex === -1) {
      return { type: "save", room: current };
    }

    const currentTurnPlayerId = current.turnOrder[current.currentTurnIndex];
    const wasCurrentTurn = connectionId === currentTurnPlayerId;

    const currentBid = current.currentBid?.playerId === connectionId ? null : current.currentBid;

    const players = current.players.filter((player) => player.connectionId !== connectionId);
    const turnOrder = current.turnOrder.filter((id) => id !== connectionId);

    if (players.length === 0) {
      return { type: "delete" };
    }

    const currentTurnIndex = wasCurrentTurn
      ? firstActiveTurnIndexFrom(turnOrder, players, removedIndex % turnOrder.length)
      : Math.max(0, turnOrder.indexOf(currentTurnPlayerId));

    return { type: "save", room: { ...current, players, turnOrder, currentBid, currentTurnIndex } };
  });

  if (room) {
    await broadcastRoomState(room);
  }

  return { statusCode: 200, body: "disconnected" };
};
