export interface Player {
  connectionId: string;
  clientId: string;
  nickname: string;
  diceCount: number;
  dice: number[];
  isReady: boolean;
}

export interface Bid {
  playerId: string;
  quantity: number;
  faceValue: number;
}

export interface ChallengeResult {
  bidderId: string;
  challengerId: string;
  bid: Bid;
  actualCount: number;
  bidWasTrue: boolean;
  loserId: string;
  revealedDice: Record<string, number[]>;
}

export type RoomStatus = "waiting" | "playing" | "finished";

export interface Room {
  roomCode: string;
  players: Player[];
  turnOrder: string[];
  currentTurnIndex: number;
  currentBid: Bid | null;
  lastChallenge: ChallengeResult | null;
  status: RoomStatus;
  createdAt: number;
  ttl: number;
  version: number;
}

export interface Connection {
  connectionId: string;
  roomCode: string;
  nickname: string;
  ttl: number;
}
