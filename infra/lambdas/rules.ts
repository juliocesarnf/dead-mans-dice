import type { Bid, Player } from "./types";

export function isHigherBid(next: Bid, current: Bid | null): boolean {
  if (!Number.isInteger(next.quantity) || next.quantity < 1) return false;
  if (!Number.isInteger(next.faceValue) || next.faceValue < 1 || next.faceValue > 6) return false;
  if (!current) return true;
  if (next.quantity > current.quantity) return true;
  return next.quantity === current.quantity && next.faceValue > current.faceValue;
}

export function nextActiveTurnIndex(turnOrder: string[], players: Player[], fromIndex: number): number {
  const n = turnOrder.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n;
    const player = players.find((p) => p.connectionId === turnOrder[idx]);
    if (player && player.diceCount > 0) return idx;
  }
  return fromIndex;
}

export function firstActiveTurnIndexFrom(turnOrder: string[], players: Player[], fromIndex: number): number {
  const n = turnOrder.length;
  for (let step = 0; step < n; step++) {
    const idx = (fromIndex + step) % n;
    const player = players.find((p) => p.connectionId === turnOrder[idx]);
    if (player && player.diceCount > 0) return idx;
  }
  return 0;
}
