export function getClientId(roomCode: string): string {
  const key = `dmd:clientId:${roomCode.toUpperCase()}`;
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;

  const generated = crypto.randomUUID();
  sessionStorage.setItem(key, generated);
  return generated;
}
