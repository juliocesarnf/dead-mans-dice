import { beforeEach, describe, expect, it } from "vitest";
import { getClientId } from "./clientId";

describe("getClientId", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("gera um id novo para uma sala que ainda não tem nenhum", () => {
    const id = getClientId("ABCD");
    expect(id).toBeTruthy();
  });

  it("retorna o mesmo id em chamadas repetidas para a mesma sala", () => {
    const first = getClientId("ABCD");
    const second = getClientId("ABCD");
    expect(second).toBe(first);
  });

  it("usa ids diferentes para salas diferentes", () => {
    const roomA = getClientId("AAAA");
    const roomB = getClientId("BBBB");
    expect(roomA).not.toBe(roomB);
  });

  it("trata o código da sala sem diferenciar maiúsculas de minúsculas", () => {
    const lower = getClientId("abcd");
    const upper = getClientId("ABCD");
    expect(lower).toBe(upper);
  });
});
