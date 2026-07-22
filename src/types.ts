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

export interface PlayerView {
  connectionId: string;
  nickname: string;
  diceCount: number;
  isReady: boolean;
  dice?: number[];
}

export type RoomStatus = "waiting" | "playing" | "finished";

export interface RoomState {
  roomCode: string;
  status: RoomStatus;
  turnOrder: string[];
  currentTurnIndex: number;
  currentBid: Bid | null;
  lastChallenge: ChallengeResult | null;
  players: PlayerView[];
}

export interface RoomStateMessage {
  type: "roomState";
  viewerConnectionId: string;
  room: RoomState;
}

export type ServerMessage = RoomStateMessage;
