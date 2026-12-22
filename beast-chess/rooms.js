const prefix = "brightquest.beast-chess.room.";
const path = () => new URL("./", location.href).href;
export const inviteURL = (room) =>
  path() + "#join/" + room.id + "/" + room.invite;
export function readLink() {
  const match = /^#(join|room)\/([a-f0-9-]{36})(?:\/([a-f0-9-]{36}))?$/.exec(
    location.hash,
  );
  if (!match) return null;
  const [, , id, invite] = match;
  try {
    const saved = JSON.parse(localStorage.getItem(prefix + id));
    if (saved?.seat) return saved;
  } catch {
    /* The current tab can still play without a save. */
  }
  return { id, invite };
}
export function remember(room) {
  history.replaceState(null, "", path() + "#room/" + room.id);
  try {
    const { id, seat, joined, invite } = room;
    localStorage.setItem(
      prefix + id,
      JSON.stringify({
        id,
        seat,
        invite: joined ? undefined : invite,
        expires: Date.now() + 86400000,
      }),
    );
    localStorage.setItem(prefix + "last", id);
  } catch {
    /* Private browsing can block local saves. */
  }
}
export function recent() {
  try {
    const id = localStorage.getItem(prefix + "last");
    const room = JSON.parse(localStorage.getItem(prefix + id));
    if (room?.seat && room.expires > Date.now()) return room;
  } catch {
    /* No saved seat. */
  }
}
export function forget(room) {
  try {
    localStorage.removeItem(prefix + room.id);
    if (localStorage.getItem(prefix + "last") === room.id)
      localStorage.removeItem(prefix + "last");
  } catch {
    /* Optional save. */
  }
}
export function clearLink() {
  history.replaceState(null, "", path());
}
export async function requestRoom({ id, seat, invite }, action, detail = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch("/api/beast-chess", {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        seat,
        action,
        invite: action === "join" || action === "create" ? invite : undefined,
        ...detail,
      }),
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(data.error), { status: response.status });
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
