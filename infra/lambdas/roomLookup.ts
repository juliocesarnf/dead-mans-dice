import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "./dynamo";
import type { Connection } from "./types";

export async function getRoomCodeForConnection(connectionId: string): Promise<string | null> {
  const connection = await ddb.send(
    new GetCommand({ TableName: process.env.CONNECTIONS_TABLE, Key: { connectionId } })
  );
  if (!connection.Item) return null;
  return (connection.Item as Connection).roomCode;
}
