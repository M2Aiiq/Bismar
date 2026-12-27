/**
 * Per-game localStorage keys.
 *
 * Every game mode keeps its own session and stats keys. Previously all three modes wrote to
 * `iraqi-codenames-session` / `iraqi-codenames-stats`, which wiped the codenames room code
 * (breaking reconnect) and mixed Blitz wins into the codenames win/loss counter.
 */

export interface PlayerSession {
  playerId: string;
  playerName: string;
}

const CODENAMES_SESSION_KEY = "iraqi-codenames-session";

export const SESSION_STORAGE_KEYS = {
  codenames: CODENAMES_SESSION_KEY,
  blitz: "iraqi-blitz-session",
  clash: "iraqi-clash-session",
} as const;

export type SessionGame = keyof typeof SESSION_STORAGE_KEYS;

export const STATS_STORAGE_KEYS = {
  codenames: {
    stats: "iraqi-codenames-stats",
    processed: "iraqi-codenames-processed-games",
  },
  blitz: {
    stats: "iraqi-blitz-stats",
    processed: "iraqi-blitz-processed-games",
  },
  clash: {
    stats: "clash-game-stats",
    processed: "clash-game-processed-games",
  },
} as const;

function parseSession(raw: string | null): Partial<PlayerSession> | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PlayerSession>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Reads the session of a game. For Blitz and Clash a missing key falls back to the shared
 * identity stored in the codenames session so existing players keep their id and name.
 */
export function readPlayerSession(game: SessionGame): PlayerSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const own = parseSession(window.localStorage.getItem(SESSION_STORAGE_KEYS[game]));

  if (own?.playerId) {
    return { playerId: own.playerId, playerName: own.playerName ?? "" };
  }

  if (game === "codenames") {
    return null;
  }

  const legacy = parseSession(window.localStorage.getItem(CODENAMES_SESSION_KEY));

  if (legacy?.playerId) {
    return { playerId: legacy.playerId, playerName: legacy.playerName ?? "" };
  }

  return null;
}

export function writePlayerSession(game: SessionGame, session: PlayerSession): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(SESSION_STORAGE_KEYS[game], JSON.stringify(session));
}
