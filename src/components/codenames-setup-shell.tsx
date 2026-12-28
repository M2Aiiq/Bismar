"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";

import { GameRoomProvider, useGameRoom } from "../context/game-room-context";
import { HomeScreen } from "./home-screen";
import { CodenamesSetupScreen } from "./codenames-setup-screen";

interface CodenamesSetupShellProps {
  roomId: string;
}

export function CodenamesSetupShell({ roomId }: CodenamesSetupShellProps) {
  return (
    <GameRoomProvider initialRoomId={roomId}>
      <CodenamesSetupContent roomId={roomId} />
    </GameRoomProvider>
  );
}

function CodenamesSetupContent({ roomId }: CodenamesSetupShellProps) {
  const { room, player, isReady, error, clearError } = useGameRoom();
  const router = useRouter();
  const isLobby = room?.gameState === "Lobby";

  useEffect(() => {
    if (room && room.gameState !== "Lobby") {
      router.replace(`/codenames/${roomId}`);
    }
  }, [room, roomId, router]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(37,99,235,0.18),_#0f172a_32%,_#0f172a_100%)] px-4 py-6 md:px-6 md:py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        {error ? (
          <div className="flex items-start justify-between gap-3 rounded-3xl border border-[#DC2626]/40 bg-[#DC2626]/15 p-4 text-sm text-[#F8FAFC]">
            <p>{error}</p>
            <button type="button" onClick={clearError} className="font-bold text-[#F8FAFC]">
              إغلاق
            </button>
          </div>
        ) : null}

        {!isReady ? (
          <div className="rounded-3xl border border-white/10 bg-[#1E293B] p-8 text-center text-sm text-[#F8FAFC]/80 shadow-lg">
            جارٍ تهيئة الغرفة...
          </div>
        ) : null}

        {isReady && (!room || !player) ? (
          <Suspense fallback={null}>
            <HomeScreen />
          </Suspense>
        ) : null}

        {room && player && isLobby ? <CodenamesSetupScreen /> : null}

        {room && player && !isLobby ? (
          <div className="rounded-3xl border border-white/10 bg-[#1E293B] p-8 text-center text-sm text-[#F8FAFC]/80 shadow-lg">
            جارٍ الانتقال إلى لوحة اللعب...
          </div>
        ) : null}
      </div>
    </main>
  );
}
