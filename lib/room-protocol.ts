export const artTopic = (id: string, roundId: string, turnIndex: number) => `ye-room-art:${id}:${roundId}:${turnIndex}`;
export type RoomChatKind = "lobby" | "mafia" | "relay" | "result";
export const roomChatTopic = (id: string, roundId: string, kind: RoomChatKind) =>
  kind === "relay" ? `ye-room-drawers-chat:${id}` : `ye-room-${kind}-chat:${id}:${roundId}`;
export const roomReactionTopic = (id: string, roundId: string) => `ye-room-reactions:${id}:${roundId}`;
export const isOlderRoom = (current: { stateVersion: number } | null, incoming: { stateVersion: number }) =>
  !!current && incoming.stateVersion < current.stateVersion;
export const frameMatches = (room: { roundId: string; turnIndex: number }, frame: { roundId?: unknown; turnIndex?: unknown }) =>
  frame.roundId === room.roundId && frame.turnIndex === room.turnIndex;
