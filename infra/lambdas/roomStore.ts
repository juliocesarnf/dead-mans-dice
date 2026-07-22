import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import { ddb } from "./dynamo";
import type { Room } from "./types";

const MAX_ATTEMPTS = 5;

export class HandlerError extends Error {
  readonly statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export type RoomMutationResult = { type: "save"; room: Omit<Room, "version"> } | { type: "delete" };

export async function updateRoom(
  roomCode: string,
  mutate: (room: Room | null) => RoomMutationResult
): Promise<Room | null> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const existing = await ddb.send(new GetCommand({ TableName: process.env.ROOMS_TABLE, Key: { roomCode } }));
    const current = (existing.Item as Room | undefined) ?? null;

    const outcome = mutate(current);
    const expectedVersion = current?.version ?? 0;

    try {
      if (outcome.type === "delete") {
        if (!current) return null;
        await ddb.send(
          new DeleteCommand({
            TableName: process.env.ROOMS_TABLE,
            Key: { roomCode },
            ConditionExpression: "attribute_not_exists(version) OR version = :expected",
            ExpressionAttributeValues: { ":expected": expectedVersion },
          })
        );
        return null;
      }

      const item: Room = { ...outcome.room, version: expectedVersion + 1 };
      await ddb.send(
        new PutCommand({
          TableName: process.env.ROOMS_TABLE,
          Item: item,
          ConditionExpression: current
            ? "attribute_not_exists(version) OR version = :expected"
            : "attribute_not_exists(roomCode)",
          ExpressionAttributeValues: current ? { ":expected": expectedVersion } : undefined,
        })
      );
      return item;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) continue;
      throw err;
    }
  }
  throw new HandlerError(409, "too much contention, try again");
}
