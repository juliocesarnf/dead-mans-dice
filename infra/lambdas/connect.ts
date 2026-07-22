import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { broadcastRoomState } from "./broadcast";
import { ddb } from "./dynamo";
import { updateRoom } from "./roomStore";
import type { Connection, Player } from "./types";

const ONE_DAY_SECONDS = 60 * 60 * 24;
const STARTING_DICE = 5;

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const roomCode = event.queryStringParameters?.roomCode;
  const nickname = event.queryStringParameters?.nickname;
  const clientId = event.queryStringParameters?.clientId;

  if (!roomCode || !nickname || !clientId) {
    return { statusCode: 400, body: "roomCode, nickname and clientId query params are required" };
  }

  const ttl = Math.floor(Date.now() / 1000) + ONE_DAY_SECONDS;

  const connection: Connection = { connectionId, roomCode, nickname, ttl };
  await ddb.send(new PutCommand({ TableName: process.env.CONNECTIONS_TABLE, Item: connection }));

  const room = await updateRoom(roomCode, (current) => {
    const newPlayer: Player = {
      connectionId,
      clientId,
      nickname,
      diceCount: STARTING_DICE,
      dice: [],
      isReady: false,
    };

    if (!current) {
      return {
        type: "save",
        room: {
          roomCode,
          players: [newPlayer],
          turnOrder: [connectionId],
          currentTurnIndex: 0,
          currentBid: null,
          lastChallenge: null,
          status: "waiting",
          createdAt: Date.now(),
          ttl,
        },
      };
    }

    const rejoiningIndex = current.players.findIndex((p) => p.clientId === clientId);
    if (rejoiningIndex >= 0) {
      const previousConnectionId = current.players[rejoiningIndex].connectionId;
      const players = [...current.players];
      players[rejoiningIndex] = { ...players[rejoiningIndex], connectionId, nickname };
      const turnOrder = current.turnOrder.map((id) => (id === previousConnectionId ? connectionId : id));
      const currentBid =
        current.currentBid?.playerId === previousConnectionId
          ? { ...current.currentBid, playerId: connectionId }
          : current.currentBid;

      return { type: "save", room: { ...current, players, turnOrder, currentBid } };
    }

    return {
      type: "save",
      room: {
        ...current,
        players: [...current.players, newPlayer],
        turnOrder: [...current.turnOrder, connectionId],
      },
    };
  });

  if (room) {
    await broadcastRoomState(room);
  }

  return { statusCode: 200, body: "connected" };
};
