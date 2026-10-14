export const artTopic = (id: string, roundId: string, turnIndex: number) => `ye-room-art:${id}:${roundId}:${turnIndex}`;
export const isOlderRoom = (current: { stateVersion: number } | null, incoming: { stateVersion: number }) =>
  !!current && incoming.stateVersion < current.stateVersion;
export const frameMatches = (room: { roundId: string; turnIndex: number }, frame: { roundId?: unknown; turnIndex?: unknown }) =>
  frame.roundId === room.roundId && frame.turnIndex === room.turnIndex;
