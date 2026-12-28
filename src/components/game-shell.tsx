"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";

import { BoardScreen } from "./board-screen";
import { HomeScreen } from "./home-screen";
import { useGameRoom } from "../context/game-room-context";

export function GameShell() {
  const { room, player, isReady, error, clearError } = useGameRoom();
  const router = useRouter();
  const isGameScreen = !!room && !!player;
  const isLobby = room?.gameState === "Lobby";

  // غرف كود نيمز في حالة الانتظار لها صفحة تجهيز فرق مستقلة (/codenames/[roomId]/setup)
  useEffect(() => {
    if (room?.gameState === "Lobby") {
      router.replace(`/codenames/${room.roomId}/setup`);
    }
  }, [room?.gameState, room?.roomId, router]);

  return (
    <main
      className={
        isGameScreen
          ? "relative h-screen max-h-screen overflow-hidden bg-[#0F172A]"
          : "min-h-screen bg-[radial-gradient(circle_at_top,_rgba(37,99,235,0.18),_#0f172a_32%,_#0f172a_100%)] px-4 py-6 md:px-6 md:py-10"
      }
    >
      <div className={isGameScreen ? "h-full w-full" : "mx-auto flex w-full max-w-6xl flex-col gap-4"}>
        {error ? (
          <div
            className={
              isGameScreen
                ? "absolute inset-x-2 top-2 z-20 flex items-start justify-between gap-3 rounded-2xl border border-[#DC2626]/40 bg-[#DC2626]/90 p-3 text-xs text-[#F8FAFC] shadow-lg"
                : "flex items-start justify-between gap-3 rounded-3xl border border-[#DC2626]/40 bg-[#DC2626]/15 p-4 text-sm text-[#F8FAFC]"
            }
          >
            <p>{error}</p>
            <button type="button" onClick={clearError} className="font-bold text-[#F8FAFC]">
              إغلاق
            </button>
          </div>
        ) : null}

        {!isReady ? (
          <div className="rounded-3xl border border-white/10 bg-[#1E293B] p-8 text-center text-sm text-[#F8FAFC]/80 shadow-lg">
            جارٍ تهيئة اللعبة...
          </div>
        ) : null}

        {isReady && (!room || !player) ? (
          <Suspense fallback={null}>
            <HomeScreen />
          </Suspense>
        ) : null}
        {isGameScreen && isLobby ? (
          <div className="flex h-full w-full items-center justify-center p-6 text-sm font-bold text-[#F8FAFC]/80">
            جارٍ فتح صفحة تجهيز الفرق...
          </div>
        ) : null}
        {isGameScreen && !isLobby ? <BoardScreen /> : null}
      </div>
    </main>
  );
}
