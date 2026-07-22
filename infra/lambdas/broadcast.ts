import { ApiGatewayManagementApiClient, PostToConnectionCommand } from "@aws-sdk/client-apigatewaymanagementapi";
import type { Room } from "./types";

const apiClient = new ApiGatewayManagementApiClient({ endpoint: process.env.WEBSOCKET_ENDPOINT });

function roomStateFor(room: Room, viewerConnectionId: string) {
  return {
    type: "roomState" as const,
    viewerConnectionId,
    room: {
      roomCode: room.roomCode,
      status: room.status,
      turnOrder: room.turnOrder,
      currentTurnIndex: room.currentTurnIndex,
      currentBid: room.currentBid,
      lastChallenge: room.lastChallenge,
      players: room.players.map((player) => ({
        connectionId: player.connectionId,
        nickname: player.nickname,
        diceCount: player.diceCount,
        isReady: player.isReady,
        dice: player.connectionId === viewerConnectionId ? player.dice : undefined,
      })),
    },
  };
}

export async function broadcastRoomState(room: Room): Promise<void> {
  await Promise.all(
    room.players.map(async (player) => {
      const payload = Buffer.from(JSON.stringify(roomStateFor(room, player.connectionId)));
      try {
        await apiClient.send(new PostToConnectionCommand({ ConnectionId: player.connectionId, Data: payload }));
      } catch {}
    })
  );
}
