import { describe, expect, it } from "vitest";
import { firstActiveTurnIndexFrom, isHigherBid, nextActiveTurnIndex } from "./rules";
import type { Bid, Player } from "./types";

function makePlayer(overrides: Partial<Player>): Player {
  return {
    connectionId: "conn-1",
    clientId: "client-1",
    nickname: "Player",
    diceCount: 5,
    dice: [],
    isReady: false,
    ...overrides,
  };
}

function makeBid(overrides: Partial<Bid>): Bid {
  return { playerId: "conn-1", quantity: 1, faceValue: 1, ...overrides };
}

describe("isHigherBid", () => {
  it("aceita qualquer aposta válida quando não há aposta atual", () => {
    expect(isHigherBid(makeBid({ quantity: 1, faceValue: 1 }), null)).toBe(true);
  });

  it("aceita uma aposta com quantidade estritamente maior", () => {
    const current = makeBid({ quantity: 2, faceValue: 6 });
    const next = makeBid({ quantity: 3, faceValue: 1 });
    expect(isHigherBid(next, current)).toBe(true);
  });

  it("aceita uma aposta com a mesma quantidade mas face de valor maior", () => {
    const current = makeBid({ quantity: 3, faceValue: 4 });
    const next = makeBid({ quantity: 3, faceValue: 5 });
    expect(isHigherBid(next, current)).toBe(true);
  });

  it("rejeita uma aposta com a mesma quantidade e a mesma face", () => {
    const current = makeBid({ quantity: 3, faceValue: 4 });
    const next = makeBid({ quantity: 3, faceValue: 4 });
    expect(isHigherBid(next, current)).toBe(false);
  });

  it("rejeita uma aposta com a mesma quantidade e face menor", () => {
    const current = makeBid({ quantity: 3, faceValue: 4 });
    const next = makeBid({ quantity: 3, faceValue: 2 });
    expect(isHigherBid(next, current)).toBe(false);
  });

  it("rejeita uma aposta com quantidade menor mesmo que a face seja maior", () => {
    const current = makeBid({ quantity: 3, faceValue: 2 });
    const next = makeBid({ quantity: 2, faceValue: 6 });
    expect(isHigherBid(next, current)).toBe(false);
  });

  it("rejeita quantidade não inteira ou menor/igual a zero", () => {
    expect(isHigherBid(makeBid({ quantity: 0, faceValue: 1 }), null)).toBe(false);
    expect(isHigherBid(makeBid({ quantity: -1, faceValue: 1 }), null)).toBe(false);
    expect(isHigherBid(makeBid({ quantity: 1.5, faceValue: 1 }), null)).toBe(false);
  });

  it("rejeita face fora do intervalo de 1 a 6", () => {
    expect(isHigherBid(makeBid({ quantity: 1, faceValue: 0 }), null)).toBe(false);
    expect(isHigherBid(makeBid({ quantity: 1, faceValue: 7 }), null)).toBe(false);
  });
});

describe("nextActiveTurnIndex", () => {
  it("avança para o próximo jogador na ordem de turno", () => {
    const turnOrder = ["a", "b", "c"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 5 }),
      makePlayer({ connectionId: "c", diceCount: 5 }),
    ];
    expect(nextActiveTurnIndex(turnOrder, players, 0)).toBe(1);
  });

  it("dá a volta para o início da ordem de turno", () => {
    const turnOrder = ["a", "b", "c"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 5 }),
      makePlayer({ connectionId: "c", diceCount: 5 }),
    ];
    expect(nextActiveTurnIndex(turnOrder, players, 2)).toBe(0);
  });

  it("pula jogadores eliminados (diceCount 0)", () => {
    const turnOrder = ["a", "b", "c"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 0 }),
      makePlayer({ connectionId: "c", diceCount: 5 }),
    ];
    expect(nextActiveTurnIndex(turnOrder, players, 0)).toBe(2);
  });

  it("retorna o índice de partida quando nenhum outro jogador está ativo", () => {
    const turnOrder = ["a", "b"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 0 }),
    ];
    expect(nextActiveTurnIndex(turnOrder, players, 0)).toBe(0);
  });
});

describe("firstActiveTurnIndexFrom", () => {
  it("retorna o próprio índice de partida quando esse jogador está ativo", () => {
    const turnOrder = ["a", "b", "c"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 5 }),
      makePlayer({ connectionId: "c", diceCount: 5 }),
    ];
    expect(firstActiveTurnIndexFrom(turnOrder, players, 1)).toBe(1);
  });

  it("avança para o próximo jogador ativo quando o jogador de partida está eliminado", () => {
    const turnOrder = ["a", "b", "c"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 0 }),
      makePlayer({ connectionId: "c", diceCount: 5 }),
    ];
    expect(firstActiveTurnIndexFrom(turnOrder, players, 1)).toBe(2);
  });

  it("dá a volta na busca por um jogador ativo", () => {
    const turnOrder = ["a", "b", "c"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 5 }),
      makePlayer({ connectionId: "b", diceCount: 0 }),
      makePlayer({ connectionId: "c", diceCount: 0 }),
    ];
    expect(firstActiveTurnIndexFrom(turnOrder, players, 1)).toBe(0);
  });

  it("cai de volta para 0 quando nenhum jogador está ativo", () => {
    const turnOrder = ["a", "b"];
    const players = [
      makePlayer({ connectionId: "a", diceCount: 0 }),
      makePlayer({ connectionId: "b", diceCount: 0 }),
    ];
    expect(firstActiveTurnIndexFrom(turnOrder, players, 1)).toBe(0);
  });
});
