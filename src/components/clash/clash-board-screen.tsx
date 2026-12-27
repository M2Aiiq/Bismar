"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useClashRoom } from "../../hooks/use-clash-room";
import { useClashVoice } from "../../hooks/use-clash-voice";
import { motion, AnimatePresence } from "framer-motion";
import { STATS_STORAGE_KEYS, writePlayerSession } from "../../lib/player-session";
import type { ActionCard, OrganCard, ClashPlayer } from "../../types/organClash";

import {
  playAttackSound,
  playCureSound,
  playImmunitySound,
  playDeathSound,
  playTurnSound,
  playWinSound,
  playCardSelectSound,
  playCardSwooshSound,
  playErrorSound,
  playJoinSound,
} from "../../lib/clash-sound";

function MiniOrganBadge({
  organ,
  className = "h-7 w-7",
  activeAnim,
}: {
  organ: OrganCard;
  className?: string;
  activeAnim?: "damage" | "heal" | "death" | "immunity" | null;
}) {
  const hpColors = organ.isDead
    ? "bg-slate-900/60 border-slate-800 grayscale"
    : organ.hp === 2
      ? "bg-emerald-500/10 border-emerald-500/20"
      : "bg-amber-500/10 border-amber-500/20 shadow-[0_0_8px_rgba(245,158,11,0.15)]";

  const imgPath = organ.isDead ? `/${organ.id}_died.png` : `/${organ.id}.png`;

  const animClass = activeAnim === "damage" || activeAnim === "death"
    ? "clash-animate-shake clash-animate-flash-red"
    : activeAnim === "heal"
      ? "clash-animate-flash-green"
      : "";

  return (
    <div
      className={`rounded-lg flex items-center justify-center border transition relative overflow-hidden p-0.5 ${className} ${hpColors} ${animClass}`}
      title={`${organ.name}: ${organ.hp} HP`}
    >
      <Image
        src={imgPath}
        alt={organ.name}
        width={64}
        height={64}
        className="w-full h-full object-contain"
      />

      <AnimatePresence>
        {activeAnim && (
          <motion.span
            initial={{ opacity: 1, y: 5, scale: 0.7 }}
            animate={{ opacity: 0, y: -25, scale: 1.05 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className={`absolute inset-0 flex items-center justify-center z-25 font-black text-[9px] sm:text-xs pointer-events-none drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.85)] ${
              activeAnim === "damage"
                ? "text-rose-500"
                : activeAnim === "heal"
                  ? "text-emerald-400"
                  : activeAnim === "death"
                    ? "text-rose-600 font-extrabold"
                    : "text-amber-400"
            }`}
          >
            {activeAnim === "damage"
              ? "-1"
              : activeAnim === "heal"
                ? "+1"
                : activeAnim === "death"
                  ? "💀"
                  : "🛡️"}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

interface OpponentsRadarProps {
  opponents: ClashPlayer[];
  currentTurnPlayerId: string;
  gameStatus: "lobby" | "playing" | "ended";
  activeAnimations: Record<string, "damage" | "heal" | "death" | "immunity" | null>;
}

function OpponentsRadar({ opponents, currentTurnPlayerId, gameStatus, activeAnimations }: OpponentsRadarProps) {
  if (opponents.length === 0) {
    return (
      <div className="w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto h-20 flex items-center justify-center text-xs md:text-sm font-semibold text-slate-500 select-none">
        بانتظار انضمام منافسين...
      </div>
    );
  }

  const isLobby = gameStatus === "lobby";

  if (opponents.length === 1) {
    const opp = opponents[0];
    const isTurn = currentTurnPlayerId === opp.id;
    return (
      <div className="w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto h-24 md:h-28 px-4 py-2 select-none">
        <div className={`w-full h-full rounded-2xl border bg-slate-900/80 p-3 md:p-4 flex items-center justify-between transition-all ${isTurn ? "border-rose-500 shadow-md shadow-rose-500/10" : "border-slate-800"
          }`}>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-sm md:text-base lg:text-lg font-black text-white flex items-center gap-1.5">
                <span>{opp.name}</span>
                {opp.isMuted !== undefined && (
                  <span className="flex items-center" title={opp.isMuted ? "صامت" : "يتحدث"}>
                    {opp.isMuted ? (
                      <Image
                        src="/mute.png"
                        width={16}
                        height={16}
                        className="w-3.5 h-3.5 md:w-4.5 md:h-4.5 object-contain"
                        style={{ filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }}
                        alt="Muted"
                      />
                    ) : (
                      <span className="text-[11px] md:text-xs">🎤</span>
                    )}
                  </span>
                )}
              </span>
              {opp.isZombie && <span className="text-[9px] md:text-xs bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-1.5 py-0.5 rounded-md animate-pulse">Zombie 🧟</span>}
            </div>
            {isLobby && (
              <span className="text-[10px] md:text-xs text-slate-400 mt-1">
                🟢 متصل - في الانتظار
              </span>
            )}
          </div>
          {!isLobby && (
            <div className="flex gap-1.5 md:gap-2.5 justify-end flex-wrap max-w-[70%]">
              {opp.organs?.map((o) => (
                <MiniOrganBadge key={o.id} organ={o} activeAnim={activeAnimations[`${opp.id}:${o.id}`]} className="h-8 w-8 sm:h-10 sm:w-10 md:h-12 md:w-12 lg:h-14 lg:w-14" />
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (opponents.length === 2) {
    return (
      <div className="w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto h-24 md:h-28 grid grid-cols-2 gap-2 px-4 py-2 select-none">
        {opponents.map((opp) => {
          const isTurn = currentTurnPlayerId === opp.id;
          return (
            <div key={opp.id} className={`rounded-2xl border bg-slate-900/80 p-3 md:p-4 flex flex-col justify-between transition-all ${isTurn ? "border-rose-500 shadow-md shadow-rose-500/10" : "border-slate-800"
              }`}>
              <div className="flex justify-between items-center">
                <span className="text-xs md:text-sm lg:text-base font-bold text-white flex items-center gap-1">
                  <span className="truncate max-w-[65px] md:max-w-[120px]">{opp.name}</span>
                  {opp.isMuted !== undefined && (
                    <span className="flex items-center">
                      {opp.isMuted ? (
                        <Image
                          src="/mute.png"
                          width={16}
                          height={16}
                          className="w-3 h-3 md:w-4 md:h-4 object-contain"
                          style={{ filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }}
                          alt="Muted"
                        />
                      ) : (
                        <span className="text-[10px] md:text-xs">🎤</span>
                      )}
                    </span>
                  )}
                </span>
                {isLobby && (
                  <span className="text-[9px] md:text-xs text-slate-400 font-mono">
                    🟢 متصل
                  </span>
                )}
              </div>
              {!isLobby && (
                <div className="grid grid-cols-4 gap-1 md:gap-1.5 mt-2">
                  {opp.organs?.map((o) => (
                    <MiniOrganBadge key={o.id} organ={o} activeAnim={activeAnimations[`${opp.id}:${o.id}`]} className="h-7 w-7 sm:h-8 sm:w-8 md:h-9 md:w-9 lg:h-11 lg:w-11" />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (opponents.length === 3) {
    return (
      <div className="w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto h-20 md:h-24 grid grid-cols-3 gap-1.5 px-3 py-1.5 select-none">
        {opponents.map((opp) => {
          const isTurn = currentTurnPlayerId === opp.id;
          return (
            <div key={opp.id} className={`rounded-xl border bg-slate-900/90 p-2.5 md:p-3.5 flex flex-col justify-between transition-all ${isTurn ? "border-rose-500 shadow-sm shadow-rose-500/10" : "border-slate-800"
              }`}>
              <div className="flex justify-between items-center">
                <span className="text-[10px] sm:text-xs md:text-sm lg:text-base font-black text-white flex items-center gap-1">
                  <span className="truncate max-w-[50px] md:max-w-[100px]">{opp.name}</span>
                  {opp.isMuted !== undefined && (
                    <span className="flex items-center">
                      {opp.isMuted ? (
                        <Image
                          src="/mute.png"
                          width={16}
                          height={16}
                          className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 object-contain"
                          style={{ filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }}
                          alt="Muted"
                        />
                      ) : (
                        <span className="text-[8px] md:text-[10px]">🎤</span>
                      )}
                    </span>
                  )}
                </span>
                {isLobby && (
                  <span className="text-[8px] md:text-[10px] text-slate-400 font-mono">
                    🟢 متصل
                  </span>
                )}
              </div>
              {!isLobby && (
                <div className="grid grid-cols-4 gap-0.5 md:gap-1 mt-1.5">
                  {opp.organs?.map((o) => (
                    <MiniOrganBadge key={o.id} organ={o} activeAnim={activeAnimations[`${opp.id}:${o.id}`]} className="h-7 w-7 md:h-8 md:w-8 lg:h-10 lg:w-10" />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // 4 opponents (5-player game) -> horizontal swiper
  return (
    <div className="w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto h-20 md:h-24 flex overflow-x-auto gap-2 md:gap-3 px-4 py-1.5 snap-x scrollbar-none select-none">
      {opponents.map((opp) => {
        const isTurn = currentTurnPlayerId === opp.id;
        return (
          <div key={opp.id} className={`min-w-[130px] md:min-w-[155px] lg:min-w-[185px] snap-center rounded-xl border bg-slate-900/90 p-2.5 md:p-3.5 flex flex-col justify-between transition-all ${isTurn ? "border-rose-500 shadow-sm shadow-rose-500/10" : "border-slate-800"
            }`}>
            <div className="flex justify-between items-center">
              <span className="text-[10px] sm:text-xs md:text-sm lg:text-base font-black text-white flex items-center gap-1">
                <span className="truncate max-w-[55px] md:max-w-[110px]">{opp.name}</span>
                {opp.isMuted !== undefined && (
                  <span className="flex items-center">
                    {opp.isMuted ? (
                      <Image
                        src="/mute.png"
                        width={16}
                        height={16}
                        className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 object-contain"
                        style={{ filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }}
                        alt="Muted"
                      />
                    ) : (
                      <span className="text-[8px] md:text-[10px]">🎤</span>
                    )}
                  </span>
                )}
              </span>
              {isLobby && (
                <span className="text-[8px] md:text-[10px] text-slate-400 font-mono">
                  🟢 متصل
                </span>
              )}
            </div>
            {!isLobby && (
              <div className="grid grid-cols-4 gap-1 mt-1">
                {opp.organs?.map((o) => (
                  <MiniOrganBadge key={o.id} organ={o} activeAnim={activeAnimations[`${opp.id}:${o.id}`]} className="h-6 w-6 sm:h-7 sm:w-7 md:h-8 md:w-8 lg:h-9 lg:w-9" />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const organNames: Record<string, string> = {
  heart: "القلب",
  mind: "الدماغ",
  liver: "الكبد",
  lung: "الرئتين",
  stomach: "المعدة",
  kidney: "الكلى",
  intestines: "الأمعاء",
};

interface ClashBoardScreenProps {
  roomId: string;
}

export function ClashBoardScreen({ roomId }: ClashBoardScreenProps) {
  const router = useRouter();
  const {
    room,
    playerId,
    playerName,
    isReady,
    error,
    joinClashRoom,
    leaveClashRoom,
    kickClashPlayer,
    startClashGame,
    drawCardAuto,
    playActionCard,
    commitPendingAction,
    playInstantCounter,
    endClashTurn,
    resetClashGame,
    updateClashRoomSettings,
    drawAndReplaceCard,
    togglePauseClashGame,
    setClashHost,
  } = useClashRoom(roomId);

  const {
    voiceActive,
    isMuted,
    isDeafened,
    initVoice,
    toggleMute,
    toggleDeafen,
  } = useClashVoice(roomId, playerId, room?.players);

  const [lobbyName, setLobbyName] = useState("");
  const [selectedCard, setSelectedCard] = useState<ActionCard | null>(null);
  const [targetSelectorOpen, setTargetSelectorOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState(5);
  const [nameError, setNameError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [localTimer, setLocalTimer] = useState(30);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string, isError = true) => {
    setToastMessage(message);
    if (isError) {
      playErrorSound();
    } else {
      playCardSelectSound();
    }
  };

  const prevPlayersCountRef = useRef<number>(0);
  useEffect(() => {
    if (!room) return;
    const currentCount = Object.keys(room.players).length;
    if (currentCount > prevPlayersCountRef.current && prevPlayersCountRef.current > 0) {
      playJoinSound();
    }
    prevPlayersCountRef.current = currentCount;
  }, [room]);

  const [selectedHandCardId, setSelectedHandCardId] = useState<string | null>(null);
  const [selectedTargetPlayerId, setSelectedTargetPlayerId] = useState<string | null>(null);
  const [selectedLobbyPlayerId, setSelectedLobbyPlayerId] = useState<string | null>(null);
  const [lobbyActionOpen, setLobbyActionOpen] = useState(false);
  const longPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [activeAnimations, setActiveAnimations] = useState<Record<string, "damage" | "heal" | "death" | "immunity" | null>>({});
  const prevOrgansRef = useRef<Record<string, { hp: number; isDead: boolean; hasVaccine: boolean; hasOrganicDiet: boolean }>>({});
  const prevTurnPlayerIdRef = useRef<string>("");
  const prevWinnerIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!room || room.status !== "playing") return;

    // 1. Check for turn change to current player
    if (room.currentTurnPlayerId !== prevTurnPlayerIdRef.current) {
      if (room.currentTurnPlayerId === playerId && prevTurnPlayerIdRef.current !== "") {
        playTurnSound();
        prevTurnPlayerIdRef.current = room.currentTurnPlayerId;
      }
      prevTurnPlayerIdRef.current = room.currentTurnPlayerId;
    }

    // 2. Check for winner fanfare
    if (room.winnerId && room.winnerId !== prevWinnerIdRef.current) {
      playWinSound();
      prevWinnerIdRef.current = room.winnerId;
    }

    // 3. Track organ changes (HP, death, immunity)
    const newOrgansMap: Record<string, { hp: number; isDead: boolean; hasVaccine: boolean; hasOrganicDiet: boolean }> = {};
    const newAnims: Record<string, "damage" | "heal" | "death" | "immunity"> = {};

    Object.values(room.players).forEach((p) => {
      p.organs?.forEach((o) => {
        const uniqueId = `${p.id}:${o.id}`;
        newOrgansMap[uniqueId] = {
          hp: o.hp,
          isDead: !!o.isDead,
          hasVaccine: !!o.hasVaccine,
          hasOrganicDiet: !!o.hasOrganicDiet,
        };

        const prev = prevOrgansRef.current[uniqueId];
        if (prev) {
          if (!prev.isDead && o.isDead) {
            newAnims[uniqueId] = "death";
            playDeathSound();
          } else if (prev.isDead && !o.isDead) {
            newAnims[uniqueId] = "heal";
            playCureSound();
          } else if (o.hp < prev.hp) {
            newAnims[uniqueId] = "damage";
            playAttackSound();
          } else if (o.hp > prev.hp) {
            newAnims[uniqueId] = "heal";
            playCureSound();
          } else if ((!prev.hasVaccine && o.hasVaccine) || (!prev.hasOrganicDiet && o.hasOrganicDiet)) {
            newAnims[uniqueId] = "immunity";
            playImmunitySound();
          }
        }
      });
    });

    prevOrgansRef.current = newOrgansMap;

    if (Object.keys(newAnims).length > 0) {
      setActiveAnimations((prev) => ({ ...prev, ...newAnims }));
      const t = setTimeout(() => {
        setActiveAnimations((prev) => {
          const cleared = { ...prev };
          Object.keys(newAnims).forEach((key) => {
            cleared[key] = null;
          });
          return cleared;
        });
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [room, playerId]);

  const startLongPress = (targetPlayerId: string) => {
    if (!isHost || targetPlayerId === playerId) return;
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
    }
    longPressTimeoutRef.current = setTimeout(() => {
      setSelectedLobbyPlayerId(targetPlayerId);
      setLobbyActionOpen(true);
    }, 600);
  };

  const cancelLongPress = () => {
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 2000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // تحديث إحصائيات صراع الأعضاء عند انتهاء اللعبة
  useEffect(() => {
    if (!room || room.status !== "ended" || !room.winnerId || !playerId) {
      return;
    }

    // بصمة فريدة للعبة المنتهية لمنع التكرار
    const fingerprint = `clash-${roomId}-${room.winnerId}`;
    const STATS_KEY = STATS_STORAGE_KEYS.clash.stats;
    const PROCESSED_GAMES_KEY = STATS_STORAGE_KEYS.clash.processed;

    const rawProcessed = localStorage.getItem(PROCESSED_GAMES_KEY);
    let processed: string[] = [];
    try {
      processed = rawProcessed ? JSON.parse(rawProcessed) : [];
    } catch {
      processed = [];
    }

    if (processed.includes(fingerprint)) {
      return;
    }

    // تحديث الإحصائيات
    const rawStats = localStorage.getItem(STATS_KEY);
    let stats = { played: 0, won: 0, lost: 0 };
    try {
      if (rawStats) {
        stats = JSON.parse(rawStats);
      }
    } catch {
      // افتراضي
    }

    stats.played += 1;
    if (room.winnerId === playerId) {
      stats.won += 1;
    } else {
      stats.lost += 1;
    }

    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    processed.push(fingerprint);
    localStorage.setItem(PROCESSED_GAMES_KEY, JSON.stringify(processed));
  }, [room, roomId, playerId]);

  const me = room?.players?.[playerId];
  const isHost = me?.isHost || false;
  const isMyTurn = room?.currentTurnPlayerId === playerId;
  const activePlayerName = room?.players?.[room.currentTurnPlayerId]?.name || "غير معروف";

  const [localTimeRemaining, setLocalTimeRemaining] = useState(30);
  const totalDuration = room?.settings?.turnTimerSeconds || 30;

  const isMyTurnRef = useRef(isMyTurn);
  const isHostRef = useRef(isHost);
  const currentTurnPlayerIdRef = useRef(room?.currentTurnPlayerId);
  const turnEndsAtRef = useRef(room?.turnEndsAt);

  useEffect(() => {
    isMyTurnRef.current = isMyTurn;
    isHostRef.current = isHost;
    currentTurnPlayerIdRef.current = room?.currentTurnPlayerId;
    turnEndsAtRef.current = room?.turnEndsAt;
  }, [isMyTurn, isHost, room?.currentTurnPlayerId, room?.turnEndsAt]);

  useEffect(() => {
    if (room?.status !== "playing" || !room.turnEndsAt) return;

    if (room.isPaused) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- مزامنة عدّاد الوقت المرئي مع الساعة المخزَّنة في الغرفة
      setLocalTimeRemaining(room.pausedTimeRemaining ?? totalDuration);
      return;
    }

    setLocalTimeRemaining(Math.max(0, (room.turnEndsAt - Date.now()) / 1000));

    const interval = setInterval(() => {
      const endsAt = turnEndsAtRef.current || Date.now();
      const remaining = Math.max(0, endsAt - Date.now());
      setLocalTimeRemaining(remaining / 1000);

      if (remaining <= 0) {
        if (isMyTurnRef.current) {
          clearInterval(interval);
          void endClashTurn();
        } else if (isHostRef.current && currentTurnPlayerIdRef.current !== playerId) {
          const overtime = Date.now() - endsAt;
          if (overtime >= 2500) {
            clearInterval(interval);
            void endClashTurn(true);
          }
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [room?.status, room?.turnEndsAt, room?.isPaused, room?.pausedTimeRemaining, playerId, endClashTurn, totalDuration]);

  // 1. الانضمام التلقائي للوبي إذا لم نكن مسجلين
  useEffect(() => {
    if (isReady && room && !me && playerName) {
      joinClashRoom(playerName).catch((err) => {
        if (err.message === "ROOM_FULL" || err.message?.includes("ROOM_FULL")) {
          alert("تنبيه: هذه الغرفة ممتلئة ولا يمكنك الانضمام إليها!");
          router.replace("/");
        }
      });
    }
  }, [isReady, room, me, playerName, joinClashRoom, router]);



  // 2. السحب التلقائي للكارت عند بدء دور اللاعب
  useEffect(() => {
    if (room?.status === "playing" && room?.turnPhase === "draw" && isMyTurn) {
      const timer = setTimeout(() => {
        void drawCardAuto();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [room?.status, room?.turnPhase, isMyTurn, drawCardAuto]);

  // 3. معالجة مؤقت الحركة المعلقة والمقاطعة
  useEffect(() => {
    if (!room?.pendingAction) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- إغلاق نافذة اختيار الهدف عند انتهاء نافذة المقاطعة
      setTargetSelectorOpen(false);
      return;
    }

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((room.pendingAction!.expiresAt - Date.now()) / 1000));
      setTimeLeft(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        // تنفيذ الحركة إذا انتهى الوقت وكنا المضيف أو صاحب الدور
        if (room.currentTurnPlayerId === playerId || isHost) {
          void commitPendingAction();
        }
      }
    }, 250);

    return () => clearInterval(interval);
  }, [room?.pendingAction, room?.currentTurnPlayerId, playerId, isHost, commitPendingAction]);

  if (error) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#0F172A] text-slate-200">
        <div className="rounded-3xl border border-rose-500/20 bg-rose-950/20 p-8 text-center max-w-md shadow-2xl">
          <p className="text-xl font-bold text-rose-400 mb-4">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="rounded-2xl bg-rose-600 px-6 py-2 font-bold text-white transition hover:bg-rose-500"
          >
            العودة للرئيسية
          </button>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0F172A] text-slate-400 font-bold">
        جاري تحميل الغرفة...
      </div>
    );
  }

  // إذا لم يكن اللاعب مسجلاً في الغرفة بعد
  if (room && !me) {
    // إذا كان هناك اسم مسجل مسبقاً في الجلسة، نعرض شاشة تحميل خفيفة أثناء الانضمام التلقائي
    if (playerName) {
      return (
        <div className="flex h-screen items-center justify-center bg-[#0F172A] text-[#F8FAFC]">
          <div className="text-center font-bold">جاري تسجيل دخولك للغرفة...</div>
        </div>
      );
    }

    // وإلا، نطلب منه كتابة اسمه
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/85 px-4 backdrop-blur-sm">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1E293B] p-6 shadow-2xl md:p-8">
          <div className="text-right">
            <h2 className="text-2xl font-black text-[#F8FAFC]">اكتب اسمك للانضمام</h2>
          </div>

          <div className="mt-5 text-right">
            <input
              value={lobbyName}
              onChange={(e) => setLobbyName(e.target.value)}
              placeholder="مثال: علي"
              className="w-full rounded-2xl border border-white/15 bg-[#0F172A] px-4 py-3 text-base text-[#F8FAFC] outline-none transition focus:border-rose-500"
            />
          </div>

          {nameError && <p className="mt-2 text-sm text-rose-500 text-right">{nameError}</p>}

          <div className="mt-6 flex">
            <button
              type="button"
              onClick={async () => {
                const name = lobbyName.trim();
                if (name.length < 2) {
                  setNameError("الاسم يجب أن يكون حرفين على الأقل.");
                  return;
                }
                try {
                  // حفظ جلسة اللعبة محلياً (مفتاح خاص بصراع الأعضاء)
                  writePlayerSession("clash", { playerId, playerName: name });
                  await joinClashRoom(name);
                  setNameError(null);
                  window.location.reload();
                } catch (err) {
                  const message = err instanceof Error ? err.message : "";
                  if (message === "ROOM_FULL" || message.includes("ROOM_FULL")) {
                    alert("تنبيه: هذه الغرفة ممتلئة ولا يمكنك الانضمام إليها!");
                    router.replace("/");
                  } else {
                    setNameError(message || "حدث خطأ غير معروف");
                  }
                }
              }}
              className="w-full rounded-2xl bg-rose-600 px-5 py-3 text-sm font-bold text-[#F8FAFC] transition hover:bg-rose-500"
            >
              دخول الغرفة
            </button>
          </div>
        </div>
      </div>
    );
  }



  // 5. واجهة اللعب الأساسية (Playing State)
  const opponents = Object.values(room.players).filter((p) => p.id !== playerId);

  const handleCardClick = (card: ActionCard) => {
    if (room.isPaused) {
      showToast("اللعبة متوقفة مؤقتاً!");
      return;
    }
    if (!isMyTurn) {
      showToast("ليس دورك!");
      return;
    }
    if (room.turnPhase !== "play" || room.pendingAction) return;

    if (selectedHandCardId === card.id) {
      setSelectedHandCardId(null);
      playCardSwooshSound();

      // منع لعب كروت المقاطعة (أجسام مضادة وعدوى متحورة) في الدور العادي
      if (card.type === "instant") {
        showToast("كروت المقاطعة تلعب فقط في نافذة التنبيه الحرج!");
        return;
      }

      if (
        card.subType === "sedative" ||
        card.subType === "doubleDraw" ||
        card.type === "useless"
      ) {
        void playActionCard(card.id);
        return;
      }

      // تحقق مما إذا كان كارت اعتلال يستهدف عضواً محدداً
      const isSpecificAffliction = card.type === "attack" && card.targetOrganId !== "any";
      if (isSpecificAffliction) {
        if (opponents.length === 1) {
          // لعبة من لاعبين (خصم واحد): لعب الكارت مباشرة على العضو المتاح
          const targetOpp = opponents[0];
          const targetOrgan = targetOpp.organs?.find(
            (o) => o.id === card.targetOrganId && !o.isDead
          );
          if (targetOrgan) {
            void playActionCard(card.id, targetOpp.id, card.targetOrganId);
          } else {
            showToast("العضو المستهدف غير متوفر أو مدمر لدى الخصم!");
          }
          return;
        }
      }

      setSelectedCard(card);
      setTargetSelectorOpen(true);
      // التحديد التلقائي إذا كان هناك لاعب خصم واحد فقط
      if (opponents.length === 1) {
        setSelectedTargetPlayerId(opponents[0].id);
      } else {
        setSelectedTargetPlayerId(null);
      }
    } else {
      setSelectedHandCardId(card.id);
      playCardSelectSound();
    }
  };

  const executePlayOnTarget = (targetPid: string, targetOrganId: string) => {
    if (!selectedCard) return;
    void playActionCard(selectedCard.id, targetPid, targetOrganId);
    setSelectedCard(null);
    setTargetSelectorOpen(false);
    setSelectedTargetPlayerId(null);
  };

  // كروت المقاطعة المتوفرة في يد اللاعب الحالي
  const counterCardsInHand = me?.hand?.filter((c) => c.type === "instant") || [];

  return (
    <div
      onClick={() => setSelectedHandCardId(null)}
      className="relative h-screen w-screen overflow-hidden p-3 bg-slate-950 text-white flex flex-col justify-between select-none"
    >
      {/* شريط الإعدادات والتحكم العلوي */}
      <div className="w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto relative flex items-center justify-center px-2 py-2 mb-2 select-none">
        <span className="text-sm md:text-base font-black tracking-widest text-rose-400">
          صراع الأعضاء
        </span>

        <button
          onClick={() => {
            setLocalTimer(room?.settings?.turnTimerSeconds || 30);
            setSettingsOpen(true);
          }}
          className="absolute right-2 p-1.5 rounded-lg border border-slate-850 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700 hover:bg-slate-900 transition-all cursor-pointer"
          title="الإعدادات"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.43l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
          </svg>
        </button>
      </div>

      {/* 1. منطقة الخصوم (Top Zone - Enemy Radar) */}
      {room.status !== "lobby" ? (
        <OpponentsRadar opponents={opponents} currentTurnPlayerId={room.currentTurnPlayerId} gameStatus={room.status} activeAnimations={activeAnimations} />
      ) : null}

      {/* 2. منطقة المعركة واللاعب الحالي (Middle Zone - Player Battlefield & Turn Ticker) */}
      <div className="flex-1 flex flex-col items-center justify-center py-2 relative w-full max-w-3xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl mx-auto">
        {/* Turn Ticker */}
        {room.status === "playing" && (
          <div className="w-full max-w-md md:max-w-xl flex flex-col items-center mb-3">
            {(() => {
              const timePercent = Math.min(100, Math.max(0, (localTimeRemaining / totalDuration) * 100));
              const barColor = timePercent > 50
                ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                : timePercent > 20
                  ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]"
                  : "bg-rose-600 shadow-[0_0_8px_rgba(225,29,72,0.4)] animate-pulse";

              return (
                <div className={`w-full py-2.5 px-4 rounded-xl border text-center transition-all relative overflow-hidden ${isMyTurn
                  ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-400 font-black shadow-[0_0_15px_rgba(16,185,129,0.08)]"
                  : "border-slate-800 bg-slate-900/50 text-slate-400 font-medium"
                  }`}>
                  <span className="text-xs uppercase tracking-wider flex items-center justify-center gap-1.5">
                    {room.isPaused ? (
                      <span className="text-amber-400 animate-pulse">⏸️ اللعبة متوقفة مؤقتاً</span>
                    ) : isMyTurn ? (
                      "🔔 حان دورك الآن! العب بحكمة"
                    ) : (
                      `🕒 دور اللاعب الحالي: ${activePlayerName}`
                    )}
                  </span>

                  {room.turnEndsAt && (
                    <div
                      className={`absolute bottom-0 h-1 transition-all duration-100 ${barColor}`}
                      style={{
                        width: `${timePercent}%`,
                        left: `${(100 - timePercent) / 2}%`,
                      }}
                    />
                  )}
                </div>
              );
            })()}

            {/* سجل التنبيهات الحديثة تحت بطاقة الدور مباشرة */}
            {room.logs && room.logs.length > 0 && (
              <div className="w-full mt-2 space-y-1 text-center select-none max-h-[65px] overflow-hidden">
                {room.logs.slice(-3).map((logItem, i, arr) => {
                  const isLatest = i === arr.length - 1;
                  const typeColors = {
                    system: "text-sky-400",
                    attack: "text-rose-400",
                    death: "text-red-500 font-extrabold animate-pulse",
                    counter: "text-purple-400",
                    cure: "text-emerald-400",
                    immunity: "text-yellow-400",
                    tactical: "text-indigo-400",
                    swap: "text-fuchsia-400",
                    draw: "text-orange-400",
                  };

                  const text = typeof logItem === "string" ? logItem : logItem.text;
                  const logType = typeof logItem === "string" ? "system" : logItem.type;
                  const colorClass = typeColors[logType] || "text-slate-300";

                  return (
                    <motion.div
                      key={typeof logItem === "string" ? `${i}-${logItem}` : logItem.id || `${i}-${logItem.text}`}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: isLatest ? 1 : 0.45, y: 0 }}
                      className={`text-[10.5px] font-bold ${colorClass}`}
                    >
                      {text}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Player Organs Grid / Lobby waiting card */}
        {room.status === "lobby" ? (
          <div className="flex w-full flex-1 flex-col items-center justify-start px-3 pt-4 pb-24 sm:px-4 sm:pt-6 sm:pb-28">
            <div className="w-full max-w-2xl rounded-[1.75rem] border border-white/5 bg-slate-900/30 px-5 py-4 text-center shadow-2xl sm:px-6 sm:py-5">
              <div className="mb-3">
                <span className="text-[10px] text-slate-400 block mb-1">رمز الغرفة:</span>
                <span className="text-xl font-black font-mono tracking-[0.35em] text-[#F8FAFC] sm:text-2xl">{room.roomId}</span>
              </div>

              <div className="mb-4 flex w-full gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(room.roomId);
                    showToast("تم نسخ رمز الغرفة بنجاح!", false);
                  }}
                  className="flex-1 rounded-xl border border-white/5 bg-slate-800 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-700 cursor-pointer"
                >
                  نسخ الكود
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const joinUrl = `${window.location.origin}/clash/${room.roomId}`;
                    navigator.clipboard.writeText(joinUrl);
                    showToast("تم نسخ رابط الغرفة بنجاح!", false);
                  }}
                  className="flex-1 rounded-xl border border-white/5 bg-slate-800 py-2 text-xs font-bold text-slate-300 transition hover:bg-slate-700 cursor-pointer"
                >
                  نسخ الرابط
                </button>
              </div>

              <div className="w-full rounded-lg border border-white/5 bg-slate-950/80 px-3 py-1.5 font-mono text-xs text-slate-400">
                عدد المتصلين: {Object.keys(room.players).length} / {room.settings?.maxPlayers || 4}
              </div>

              <div className="mt-3 w-full rounded-2xl border border-white/5 bg-slate-950/50 px-3 py-3 text-right">
                <div className="mb-2 text-[10px] font-bold tracking-[0.18em] text-slate-500">اللاعبون</div>
                <div className="flex flex-col items-center gap-2">
                  {Object.values(room.players)
                    .filter((roomPlayer) => roomPlayer.isHost)
                    .map((roomPlayer) => {
                      const isOnline = room.presence?.[roomPlayer.id] === true;
                      return (
                        <span
                          key={roomPlayer.id}
                          className={`inline-flex items-center justify-center rounded-full border px-4 py-1 text-[11px] font-bold transition-all ${
                            isOnline
                              ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.3)] animate-pulse"
                              : "border-rose-500/60 bg-rose-500/10 text-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.3)]"
                          }`}
                        >
                          <span className="max-w-[12rem] truncate">{roomPlayer.name} (المضيف 👑)</span>
                          {roomPlayer.isMuted !== undefined && (
                            <span className="mr-1.5 flex items-center">
                              {roomPlayer.isMuted ? (
                                <Image
                                  src="/mute.png"
                                  width={16}
                                  height={16}
                                  className="w-3 h-3 object-contain"
                                  style={{ filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }}
                                  alt="Muted"
                                />
                              ) : (
                                <span className="text-[9px]">🎤</span>
                              )}
                            </span>
                          )}
                        </span>
                      );
                    })}

                  <div className="flex flex-col items-center gap-2">
                    {Object.values(room.players)
                      .filter((roomPlayer) => !roomPlayer.isHost)
                      .map((roomPlayer) => {
                        const isOnline = room.presence?.[roomPlayer.id] === true;
                        const canManage = isHost && roomPlayer.id !== playerId;
                        return (
                          <span
                            key={roomPlayer.id}
                            onMouseDown={() => startLongPress(roomPlayer.id)}
                            onMouseUp={cancelLongPress}
                            onMouseLeave={cancelLongPress}
                            onTouchStart={() => startLongPress(roomPlayer.id)}
                            onTouchEnd={cancelLongPress}
                            onTouchMove={cancelLongPress}
                            title={canManage ? "اضغط مطولاً لإدارة اللاعب" : undefined}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-all ${
                              canManage ? "cursor-pointer active:scale-95" : ""
                            } ${
                              isOnline
                                ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.3)] animate-pulse"
                                : "border-rose-500/60 bg-rose-500/10 text-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.3)]"
                            }`}
                          >
                            <span className="max-w-[10rem] truncate">{roomPlayer.name}</span>
                            {roomPlayer.isMuted !== undefined && (
                              <span className="mr-1.5 flex items-center">
                                {roomPlayer.isMuted ? (
                                  <Image
                                    src="/mute.png"
                                    width={16}
                                    height={16}
                                    className="w-3 h-3 object-contain"
                                    style={{ filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }}
                                    alt="Muted"
                                  />
                                ) : (
                                  <span className="text-[9px]">🎤</span>
                                )}
                              </span>
                            )}
                          </span>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>

            {isHost ? (
              <div className="fixed bottom-4 left-1/2 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 sm:bottom-6">
                <button
                  onClick={() =>
                    startClashGame(
                      room.settings.maxPlayers,
                      room.settings.initialHandSize,
                      room.settings.turnTimerSeconds,
                      room.settings.organsCount ?? 7
                    )
                  }
                  disabled={Object.keys(room.players).length < 2}
                  className="w-full rounded-2xl bg-rose-600 py-3.5 font-bold text-white shadow-2xl shadow-rose-600/25 transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-rose-900/40 disabled:text-white/40 text-xs cursor-pointer"
                >
                  بدء المعركة الآن
                </button>
              </div>
            ) : (
              <div className="mt-4 text-xs font-semibold text-slate-500 animate-pulse">
                بانتظار المضيف لبدء اللعبة...
              </div>
            )}
          </div>
        ) : (
          <div className="clash-organs-grid grid grid-cols-4 sm:grid-cols-7 gap-1.5 sm:gap-2.5 md:gap-3.5 lg:gap-4 my-auto max-h-[30vh] md:max-h-[26vh] w-full max-w-sm sm:max-w-4xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl px-2">
            {me?.organs?.map((o) => {
              const isDead = o.isDead;
              const hpColor = o.hp === 2
                ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                : o.hp === 1
                  ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.4)]"
                  : "bg-slate-800";

              const activeAnim = activeAnimations[`${playerId}:${o.id}`];
              const animClass = activeAnim === "damage" || activeAnim === "death"
                ? "clash-animate-shake clash-animate-flash-red"
                : activeAnim === "heal"
                  ? "clash-animate-flash-green"
                  : "";

              return (
                <div
                  key={o.id}
                  className={`relative overflow-hidden rounded-xl border p-1.5 sm:p-2 md:p-3 lg:p-4 flex flex-col justify-between transition-all aspect-square ${isDead
                    ? "border-slate-800 bg-slate-950/60 text-slate-600 grayscale contrast-75 opacity-60 pointer-events-none"
                    : o.hp === 2
                      ? "border-emerald-500/20 bg-emerald-950/10 shadow-lg shadow-emerald-500/5 text-emerald-200"
                      : "border-amber-500/20 bg-amber-950/10 shadow-lg shadow-amber-500/5 text-amber-200"
                    } ${animClass}`}
                >
                  {/* Floating effect text */}
                  <AnimatePresence>
                    {activeAnim && (
                      <motion.span
                        initial={{ opacity: 1, y: 10, scale: 0.8 }}
                        animate={{ opacity: 0, y: -45, scale: 1.2 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 1.2, ease: "easeOut" }}
                        className={`absolute inset-0 flex items-center justify-center z-25 font-black text-xs sm:text-sm md:text-base pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] ${
                          activeAnim === "damage"
                            ? "text-rose-500"
                            : activeAnim === "heal"
                              ? "text-emerald-400"
                              : activeAnim === "death"
                                ? "text-rose-600 font-extrabold"
                                : "text-amber-400"
                        }`}
                      >
                        {activeAnim === "damage"
                          ? "-1 HP"
                          : activeAnim === "heal"
                            ? "+1 HP"
                            : activeAnim === "death"
                              ? "💀 مات!"
                              : "🛡️ محصن"}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  {/* Vaccine badge */}
                  {o.hasVaccine && (
                    <span className="absolute top-1 left-1 text-[9px] sm:text-[11px] md:text-xs lg:text-sm" title="محصن باللقاح">🛡️</span>
                  )}
                  {o.hasOrganicDiet && (
                    <span className="absolute top-1 left-4 text-[9px] sm:text-[11px] md:text-xs lg:text-sm" title="نظام غذائي عضوي">🥦</span>
                  )}

                  {/* Afflictions count badge */}
                  {o.afflictions && o.afflictions.length > 0 && (
                    <span className="absolute top-1 right-1 text-[8px] sm:text-[9px] md:text-xs lg:text-sm bg-rose-600 text-white px-1.5 py-0.5 rounded-full font-black animate-pulse">
                      {o.afflictions.length}
                    </span>
                  )}

                  <div className="flex justify-center items-center w-full">
                    <span className="clash-organ-name text-[9px] sm:text-[11px] md:text-xs lg:text-sm xl:text-base font-black text-slate-300 tracking-wide truncate">{o.name}</span>
                  </div>

                  {/* Organ Image Display */}
                  <div className="flex-1 flex items-center justify-center my-0.5 select-none w-full h-full min-h-0">
                    <Image
                      src={o.isDead ? `/${o.id}_died.png` : `/${o.id}.png`}
                      alt={o.name}
                      width={96}
                      height={96}
                      className="clash-organ-img w-10 h-10 sm:w-14 sm:h-14 md:w-16 md:h-16 lg:w-20 lg:h-20 xl:w-24 xl:h-24 object-contain max-h-full"
                    />
                  </div>

                  {/* 2-segment HP bar */}
                  <div className="flex gap-1 w-full mt-0.5">
                    <div className={`clash-hp-bar h-1 md:h-1.5 lg:h-2 flex-1 rounded-full ${o.hp >= 1 ? hpColor : "bg-slate-800"}`} />
                    <div className={`clash-hp-bar h-1 md:h-1.5 lg:h-2 flex-1 rounded-full ${o.hp === 2 ? hpColor : "bg-slate-800"}`} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. منطقة اليد (Bottom Zone - Player Hand Cards) */}
      <div className="w-screen -mx-3 pb-2 bg-transparent select-none overflow-hidden">
        <div className="flex justify-between items-center px-3 mb-1.5 w-full">
          {room.status === "playing" && (
            <>
              <div className="flex gap-2">
                <button
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (room.isPaused) {
                      showToast("اللعبة متوقفة مؤقتاً!");
                      return;
                    }
                    if (!isMyTurn) {
                      showToast("ليس دورك!");
                      return;
                    }
                    if (room.hasReplacedCardThisTurn) {
                      showToast("لقد استبدلت كارتاً بالفعل هذا الدور!");
                      return;
                    }
                    playCardSwooshSound();
                    await drawAndReplaceCard();
                    showToast("تم استبدال كارت عشوائي!", false);
                  }}
                  disabled={room.hasReplacedCardThisTurn || !!room.isPaused}
                  className="px-3 py-1 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-amber-400 font-bold rounded-xl text-[9px] cursor-pointer transition disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  {room.hasReplacedCardThisTurn ? "تم السحب" : "سحب كارت"}
                </button>

                {room.turnPhase === "play" && isMyTurn && !room.pendingAction && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (room.isPaused) {
                        showToast("اللعبة متوقفة مؤقتاً!");
                        return;
                      }
                      void endClashTurn(false);
                    }}
                    disabled={!!room.isPaused}
                    className="px-3 py-1 bg-slate-800/60 hover:bg-slate-700/80 border border-slate-700/50 text-slate-300 font-bold rounded-xl text-[9px] cursor-pointer transition disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    تخطي الدور
                  </button>
                )}
              </div>

              {/* أزرار التحكم بالصوت والمايك واللعبة */}
              <div className="flex gap-1.5 items-center">
                {/* زر تشغيل/كتم المايك */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    // زر المايك: سواء كان الصوت مفعلاً أم لا، نستدعي toggleMute مباشرة
                    // toggleMute ستُفعّل voiceActive تلقائياً إذا لم يكن مفعلاً
                    void toggleMute();
                  }}
                  title={
                    !voiceActive
                      ? "تشغيل الصوت والمايك"
                      : isMuted
                        ? "تشغيل المايك"
                        : "كتم المايك"
                  }
                  className={`h-7 w-7 rounded-xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                    !voiceActive
                      ? "bg-slate-800/40 border-slate-700/50 text-slate-500 hover:bg-slate-700/30 hover:text-slate-300"
                      : isMuted
                        ? "bg-rose-600/20 border-rose-500/30 text-rose-400 hover:bg-rose-600/30 animate-pulse"
                        : "bg-emerald-600/20 border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/30 shadow-[0_0_8px_rgba(16,185,129,0.15)]"
                  }`}
                >
                  {!voiceActive || isMuted ? (
                    /* Mic Off Icon */
                    <Image
                      src="/mute.png"
                      width={16}
                      height={16}
                      className="w-3.5 h-3.5 object-contain"
                      style={
                        !voiceActive
                          ? { filter: "brightness(0) invert(1)", opacity: 0.4 }
                          : { filter: "invert(40%) sepia(70%) saturate(3000%) hue-rotate(330deg) brightness(95%) contrast(100%)" }
                      }
                      alt="Muted"
                    />
                  ) : (
                    /* Mic On Icon */
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                    </svg>
                  )}
                </button>

                {/* زر تشغيل/كتم صوت الآخرين */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!voiceActive) {
                      void initVoice();
                    } else {
                      void toggleDeafen();
                    }
                  }}
                  title={
                    !voiceActive
                      ? "تشغيل الصوت للاستماع"
                      : isDeafened
                        ? "تشغيل صوت الأعضاء"
                        : "كتم صوت الأعضاء"
                  }
                  className={`h-7 w-7 rounded-xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                    !voiceActive
                      ? "bg-slate-800/40 border-slate-700/50 text-slate-500 hover:bg-slate-700/30 hover:text-slate-300"
                      : isDeafened
                        ? "bg-rose-600/20 border-rose-500/30 text-rose-400 hover:bg-rose-600/30 animate-pulse"
                        : "bg-emerald-600/20 border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/30 shadow-[0_0_8px_rgba(16,185,129,0.15)]"
                  }`}
                >
                  {!voiceActive || isDeafened ? (
                    /* Speaker Off Icon */
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                    </svg>
                  ) : (
                    /* Speaker On Icon */
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                    </svg>
                  )}
                </button>

                {/* زر إيقاف وتشغيل اللعبة للمضيف */}
                {isHost && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void togglePauseClashGame();
                    }}
                    title={room.isPaused ? "تشغيل اللعبة" : "إيقاف اللعبة مؤقتاً"}
                    className={`h-7 w-7 rounded-xl border flex items-center justify-center transition active:scale-95 cursor-pointer ${
                      room.isPaused
                        ? "bg-emerald-600/20 border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/30 animate-pulse"
                        : "bg-amber-600/20 border-amber-500/30 text-amber-400 hover:bg-amber-600/30"
                    }`}
                  >
                    {room.isPaused ? (
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-3.5 h-3.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor" className="w-3.5 h-3.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25v13.5m-7.5-13.5v13.5" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {room.status !== "lobby" && me?.hand && me.hand.length > 0 ? (
          <div className="flex gap-2 md:gap-3 lg:gap-4 overflow-x-auto py-2 scrollbar-none snap-x dir-rtl justify-start md:justify-center">
            {me.hand.map((card) => {
              const borderColors = {
                attack: "border-rose-600/50 hover:border-rose-500 shadow-rose-900/10",
                cure: "border-emerald-600/50 hover:border-emerald-500 shadow-emerald-900/10",
                instant: "border-sky-600/50 hover:border-sky-500 shadow-sky-900/10",
                useless: "border-slate-700 hover:border-slate-600 shadow-slate-950/10",
                tactical: "border-purple-600/50 hover:border-purple-500 shadow-purple-900/10",
                immunity: "border-amber-500/50 hover:border-amber-400 shadow-amber-900/10",
              };

              const badgeColors = {
                attack: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
                cure: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
                instant: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
                useless: "bg-slate-800 text-slate-400 border border-slate-700/30",
                tactical: "bg-purple-500/20 text-purple-300 border border-purple-500/30",
                immunity: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
              };

              const cardTypeLabels = {
                attack: card.targetOrganId === "any" ? "هجوم عام" : "اعتلال",
                cure: "علاج",
                instant: "فوري",
                useless: "خردة",
                tactical: "تكتيك",
                immunity: "حصانة",
              };

              const isSelected = selectedHandCardId === card.id;

              if (isSelected) {
                return (
                  <div
                    key={card.id}
                    className="clash-hand-card min-w-[95px] w-[95px] sm:min-w-[115px] sm:w-[115px] md:min-w-[135px] md:w-[135px] lg:min-w-[160px] lg:w-[160px] xl:min-w-[180px] xl:w-[180px] aspect-[2/3] rounded-2xl border-2 border-dashed border-slate-800 bg-slate-950/40"
                  />
                );
              }

              return (
                <motion.div
                  key={card.id}
                  layoutId={`card-${card.id}`}
                  initial={{ opacity: 0, y: 60, scale: 0.8, rotate: -3 }}
                  animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, y: 30, scale: 0.8 }}
                  transition={{ type: "spring", stiffness: 280, damping: 22 }}
                  whileHover={{ y: -10, scale: 1.04, zIndex: 10 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCardClick(card);
                  }}
                  className={`clash-hand-card min-w-[95px] w-[95px] sm:min-w-[115px] sm:w-[115px] md:min-w-[135px] md:w-[135px] lg:min-w-[160px] lg:w-[160px] xl:min-w-[180px] xl:w-[180px] aspect-[2/3] rounded-2xl border-2 bg-slate-900/95 p-2.5 md:p-3.5 lg:p-4.5 flex flex-col justify-between cursor-pointer snap-center relative overflow-hidden select-none ${borderColors[card.type]}`}
                >
                  <div className="flex flex-col gap-1 md:gap-1.5 w-full text-right">
                    <div className="flex gap-1 flex-wrap">
                      <span className={`clash-card-badge text-[7px] sm:text-[8px] md:text-[9px] lg:text-[10px] xl:text-[11px] px-1.5 py-0.5 rounded font-black self-start ${badgeColors[card.type]}`}>
                        {cardTypeLabels[card.type]}
                      </span>
                      {card.type === "attack" && card.targetOrganId && card.targetOrganId !== "any" && organNames[card.targetOrganId] && (
                        <span className={`clash-card-badge text-[7px] sm:text-[8px] md:text-[9px] lg:text-[10px] xl:text-[11px] px-1.5 py-0.5 rounded font-black self-start ${badgeColors[card.type]}`}>
                          {organNames[card.targetOrganId]}
                        </span>
                      )}
                    </div>
                    <span className="clash-card-name text-[10px] sm:text-[12px] md:text-[14px] lg:text-[16px] xl:text-[18px] font-black leading-tight text-white">{card.name}</span>
                  </div>
                  <span className="clash-card-desc text-[7px] sm:text-[8.5px] md:text-[10px] lg:text-[11.5px] xl:text-[13px] text-slate-400 leading-normal line-clamp-3 text-right">{card.description}</span>
                </motion.div>
              );
            })}
          </div>
        ) : (
          room.status !== "lobby" && (
            <div className="text-[10px] font-bold text-slate-600 animate-pulse text-center py-4">لا توجد كروت في يدك حالياً</div>
          )
        )}
      </div>

      {/* 4. نافذة تحديد الهدف المعلقة (Target Selector Overlay) */}
      <AnimatePresence>
        {targetSelectorOpen && selectedCard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.92, y: 15, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.92, y: 15, opacity: 0 }}
              transition={{ type: "spring", duration: 0.4 }}
              className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900/90 backdrop-blur-xl p-5 shadow-2xl text-center flex flex-col max-h-[85vh]"
            >
              <div className="flex justify-between items-center mb-4 pb-3 border-b border-white/5">
                <span className="text-sm font-semibold text-slate-400">
                  تطبيق كارت: <span className="text-white font-black">{selectedCard.name}</span>
                </span>
                <h3 className="text-base font-black text-rose-400">اختر الهدف</h3>
              </div>

              <div className="space-y-4 flex-1 overflow-y-auto pr-1 scrollbar-thin">
                {(selectedCard.type === "attack" || selectedCard.subType === "infection") && (
                  <>
                    {opponents.length > 1 && !selectedTargetPlayerId ? (
                      // المرحلة الأولى: اختيار اللاعب الخصم
                      <div className="space-y-3 text-right">
                        <span className="text-xs text-slate-400 block mb-1">اختر اللاعب الذي تريد مهاجمته:</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {opponents.map((opp) => {
                            const isSpecificAffliction = selectedCard.type === "attack" && selectedCard.targetOrganId !== "any";
                            const hasTargetOrgan = opp.organs?.some(
                              (o) => o.id === selectedCard.targetOrganId && !o.isDead
                            );
                            const isDisabled = opp.isZombie || (isSpecificAffliction && !hasTargetOrgan);

                            return (
                              <button
                                key={opp.id}
                                disabled={isDisabled}
                                onClick={() => {
                                  if (isSpecificAffliction) {
                                    executePlayOnTarget(opp.id, selectedCard.targetOrganId || "");
                                  } else {
                                    setSelectedTargetPlayerId(opp.id);
                                  }
                                }}
                                className="w-full rounded-2xl bg-slate-800/80 border border-white/5 py-4 px-3 text-sm font-black hover:bg-rose-900/20 hover:border-rose-500 disabled:opacity-30 transition active:scale-95 cursor-pointer flex flex-col items-center justify-center gap-1.5"
                              >
                                <span className="text-rose-300 font-bold">{opp.name}</span>
                                <span className="text-[10px] text-slate-400">
                                  {opp.isZombie
                                    ? "🧟 ميت"
                                    : isSpecificAffliction
                                      ? !hasTargetOrgan
                                        ? "العضو غير متوفر أو مدمر"
                                        : `استهداف: ${opp.organs?.find((o) => o.id === selectedCard.targetOrganId)?.name}`
                                      : `الأعضاء الفعالة: ${opp.organs?.filter((o) => !o.isDead).length || 0}`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      // المرحلة الثانية: اختيار العضو التابع للاعب المختار (أو الخصم الوحيد تلقائياً)
                      (() => {
                        const targetOppId = selectedTargetPlayerId || opponents[0]?.id;
                        const opp = opponents.find((o) => o.id === targetOppId);
                        if (!opp) return null;

                        return (
                          <div className="rounded-2xl border border-white/5 bg-[#181E2F]/30 p-3 text-right">
                            {opponents.length > 1 && (
                              <div className="flex justify-between items-center mb-3 pb-2 border-b border-white/5">
                                <button
                                  onClick={() => setSelectedTargetPlayerId(null)}
                                  className="px-2.5 py-1 rounded-xl bg-slate-800 border border-white/5 text-[10px] font-bold text-slate-300 hover:bg-slate-700 hover:text-white transition active:scale-95 cursor-pointer"
                                >
                                  ➡️ رجوع لتغيير اللاعب
                                </button>
                                <span className="text-xs font-bold text-rose-300">أعضاء اللاعب: {opp.name}</span>
                              </div>
                            )}
                            {opponents.length === 1 && (
                              <span className="text-xs font-bold block mb-2.5 text-rose-300">{opp.name}</span>
                            )}

                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {opp.organs?.map((o) => {
                                const isLegitimate = selectedCard.targetOrganId === "any" || selectedCard.targetOrganId === o.id || selectedCard.subType === "infection";
                                const isClickable = !o.isDead && isLegitimate;
                                const hps = o.isDead ? 0 : o.hp;

                                return (
                                  <button
                                    key={o.id}
                                    disabled={!isClickable}
                                    onClick={() => executePlayOnTarget(opp.id, o.id)}
                                    className={`relative rounded-2xl border p-3 flex flex-col items-center justify-between transition-all active:scale-95 cursor-pointer h-24 ${
                                      isClickable
                                        ? "border-white/5 bg-slate-800/60 hover:bg-rose-900/30 hover:border-rose-500/50 hover:shadow-lg hover:shadow-rose-950/20"
                                        : "border-slate-850 bg-slate-950/40 opacity-40 cursor-not-allowed"
                                    }`}
                                  >
                                    <span className="text-xs font-bold text-slate-200">{o.name}</span>
                                    
                                    <Image
                                      src={o.isDead ? `/${o.id}_died.png` : `/${o.id}.png`}
                                      alt={o.name}
                                      width={64}
                                      height={64}
                                      className="w-8 h-8 object-contain my-1 select-none"
                                    />

                                    <div className="flex gap-1.5 justify-center w-full mt-1">
                                      <div className={`h-1.5 w-3.5 rounded-full ${hps >= 1 ? (hps === 2 ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.3)]" : "bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.3)]") : "bg-slate-800"}`} />
                                      <div className={`h-1.5 w-3.5 rounded-full ${hps === 2 ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.3)]" : "bg-slate-800"}`} />
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </>
                )}

                {(selectedCard.type === "cure" || selectedCard.subType === "vaccine" || selectedCard.subType === "organicDiet") && me && (
                  <div className="rounded-2xl border border-white/5 bg-[#181E2F]/30 p-3 text-right">
                    <span className="text-xs font-bold block mb-2.5 text-emerald-300">أعضاؤك الشخصية</span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {me.organs?.map((o) => {
                        const isOrganicDiet = selectedCard.subType === "organicDiet";
                        const isVaccine = selectedCard.subType === "vaccine";
                        const isSurgery = selectedCard.subType === "surgery";
                        const isVitamin = selectedCard.subType === "vitamin";
                        const isIcu = selectedCard.subType === "icu";

                        const hasAnyDeadOrgan = me.organs?.some((org) => org.isDead);
                        const isClickable = isSurgery
                          ? hasAnyDeadOrgan
                            ? o.isDead
                            : !o.isDead && (o.hp < 2 || (o.afflictions && o.afflictions.length > 0))
                          : !o.isDead && (
                            isOrganicDiet
                              ? !o.hasOrganicDiet
                              : isVaccine
                                ? !o.hasVaccine
                                : isVitamin
                                  ? o.hp < 2
                                  : isIcu
                                    ? o.hp < 2
                                    : o.hp < 2 || (o.afflictions && o.afflictions.length > 0)
                          );

                        const hps = o.isDead ? 0 : o.hp;

                        return (
                          <button
                            key={o.id}
                            disabled={!isClickable}
                            onClick={() => executePlayOnTarget(playerId, o.id)}
                            className={`relative rounded-2xl border p-3 flex flex-col items-center justify-between transition-all active:scale-95 cursor-pointer h-24 ${
                              isClickable
                                ? "border-white/5 bg-slate-800/60 hover:bg-emerald-900/30 hover:border-emerald-500/50 hover:shadow-lg hover:shadow-emerald-950/20"
                                : "border-slate-850 bg-slate-950/40 opacity-40 cursor-not-allowed"
                            }`}
                          >
                            {/* شارات اللقاح والنظام الغذائي */}
                            <div className="absolute top-1 left-2 flex gap-0.5">
                              {o.hasVaccine && <span className="text-[9px]" title="لقاح">🛡️</span>}
                              {o.hasOrganicDiet && <span className="text-[9px]" title="نظام غذائي">🥦</span>}
                            </div>

                            <span className="text-xs font-bold text-slate-200">{o.name}</span>
                            
                            <Image
                              src={o.isDead ? `/${o.id}_died.png` : `/${o.id}.png`}
                              alt={o.name}
                              width={64}
                              height={64}
                              className="w-8 h-8 object-contain my-1 select-none"
                            />

                            <div className="flex gap-1.5 justify-center w-full mt-1">
                              <div className={`h-1.5 w-3.5 rounded-full ${hps >= 1 ? (hps === 2 ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.3)]" : "bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.3)]") : "bg-slate-800"}`} />
                              <div className={`h-1.5 w-3.5 rounded-full ${hps === 2 ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.3)]" : "bg-slate-800"}`} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(selectedCard.subType === "steal" || selectedCard.subType === "swap") && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                    {opponents.map((opp) => (
                      <button
                        key={opp.id}
                        onClick={() => executePlayOnTarget(opp.id, "")}
                        disabled={opp.isZombie}
                        className="w-full rounded-2xl bg-slate-800 border border-white/5 py-4 text-xs font-black hover:bg-rose-900/20 hover:border-rose-500 disabled:opacity-30 transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <span>{opp.name}</span>
                        {opp.isZombie ? "🧟 (ميت)" : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  setSelectedCard(null);
                  setTargetSelectorOpen(false);
                  setSelectedTargetPlayerId(null);
                }}
                className="mt-5 w-full rounded-2xl border border-white/10 py-3 text-xs font-black text-slate-300 bg-slate-800/40 hover:bg-slate-800 hover:text-white transition active:scale-98 cursor-pointer"
              >
                إلغاء التحديد
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 5. شاشة حالة المقاطعة والحدث المعلق (Pending Action Countdown Panel) */}
      <AnimatePresence>
        {room.pendingAction &&
          room.pendingAction.targetPlayerId === playerId &&
          !["acuteInflammation", "tumor"].includes(room.pendingAction.card.subType || "") &&
          counterCardsInHand.length > 0 && (
          <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-6 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="w-full max-w-lg rounded-3xl border border-rose-500/30 bg-slate-900 p-8 text-center shadow-2xl"
            >
              <span className="text-xs font-bold tracking-widest text-rose-500 uppercase animate-pulse">
                🚨 تنبيه حرج: إجراء معلق 🚨
              </span>

              <h2 className="text-xl font-black mt-4 text-white">
                يلعب{" "}
                <span className="text-rose-400">
                  {room.players?.[room.pendingAction.playerId]?.name || "غير معروف"}
                </span>{" "}
                كارت:
              </h2>
              <p className="text-3xl font-black mt-2 text-rose-300">
                {room.pendingAction.card.name}
              </p>

              <p className="mt-4 text-sm text-slate-400">
                المستهدف:{" "}
                <span className="font-bold text-white">
                  {room.players?.[room.pendingAction.targetPlayerId || ""]?.name || "نفسه"}
                </span>{" "}
                {room.pendingAction.targetOrganId ? (
                  <>
                    (عضو{" "}
                    <span className="font-bold text-white">
                      {room.players?.[room.pendingAction.targetPlayerId || ""]?.organs?.find((o) => o.id === room.pendingAction!.targetOrganId)?.name || room.pendingAction.targetOrganId}
                    </span>
                    )
                  </>
                ) : null}
              </p>

              {/* شريط المؤقت التنازلي */}
              <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden mt-6 relative border border-white/5">
                <motion.div
                  initial={{ width: "100%" }}
                  animate={{ width: "0%" }}
                  transition={{ duration: timeLeft, ease: "linear" }}
                  className="bg-rose-600 h-full"
                />
              </div>
              <span className="text-[10px] font-mono text-slate-500 block mt-2">
                متبقي {timeLeft} ثوانٍ للرد وإلغاء الحركة
              </span>

              {/* أزرار المقاطعة الفورية */}
              {counterCardsInHand.length > 0 ? (
                <div className="mt-8 space-y-3">
                  <p className="text-xs font-bold text-emerald-400 animate-bounce">
                    ✨ لديك كارت فوري للمقاطعة في يدك! ✨
                  </p>
                  {counterCardsInHand.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => void playInstantCounter(c.id)}
                      className={`w-full rounded-2xl py-4 font-bold text-white transition shadow-lg text-sm ${
                        c.subType === "infection"
                          ? "bg-rose-600 hover:bg-rose-500 shadow-rose-600/30"
                          : "bg-sky-600 hover:bg-sky-500 shadow-sky-600/30"
                      }`}
                    >
                      {c.subType === "infection" ? `🔄 عكس الهجوم بـ ${c.name}` : `🛡️ إلغاء الهجوم بـ ${c.name}`}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-8 text-xs font-semibold text-slate-500">
                  لا تملك كروت مقاطعة فورية (نوع فوري) لإلغاء هذا الإجراء.
                </p>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. شاشة انتهاء اللعبة (Ended State) */}
      <AnimatePresence>
        {room.status === "ended" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-md rounded-3xl border border-amber-500/20 bg-slate-900 p-8 text-center shadow-2xl"
            >
              <span className="text-5xl">👑</span>
              <h2 className="text-2xl font-black mt-4 text-amber-400">انتهت المعركة!</h2>
              <p className="mt-2 text-slate-300 font-bold">
                الفائز بالمركز الأول:{" "}
                <span className="text-white text-lg">
                  {room.players?.[room.winnerId || ""]?.name || "غير معروف"}
                </span>
              </p>

              <div className="mt-8 space-y-3">
                {isHost ? (
                  <button
                    onClick={resetClashGame}
                    className="w-full rounded-2xl bg-amber-600 py-3 text-sm font-bold text-white transition hover:bg-amber-500 shadow-lg shadow-amber-600/20"
                  >
                    لعبة جديدة
                  </button>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 p-4 text-center animate-pulse">
                    <div className="flex items-center gap-2">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                      </span>
                      <span className="text-sm font-black text-amber-400">بانتظار مضيف الغرفة لإعادتكم للوبي...</span>
                    </div>
                    <p className="text-[11px] text-slate-400">سيبدأ المضيف لعبة جديدة قريباً، يرجى عدم المغادرة</p>
                  </div>
                )}
                <button
                  onClick={leaveClashRoom}
                  className="w-full rounded-2xl border border-white/10 py-3 text-sm font-bold text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  الخروج إلى القائمة الرئيسية
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* نافذة الإعدادات (Settings Modal) */}
      <AnimatePresence>
        {settingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl text-right flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-3">
                  <button
                    onClick={() => setSettingsOpen(false)}
                    className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition cursor-pointer"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                  <h3 className="text-base font-black text-rose-400">إعدادات الغرفة</h3>
                </div>



                {/* تفاصيل اللعبة (إعدادات المباراة) */}
                <div className="rounded-xl border border-white/5 bg-slate-950 p-3.5 mb-6 space-y-3 text-xs text-right">
                  <span className="text-[10px] text-slate-400 block border-b border-white/5 pb-1.5 mb-2 font-black">إعدادات الجولة</span>

                  {isHost ? (
                    <div className="space-y-3 animate-fadeIn">
                      <div>
                        <label className="block text-slate-400 mb-1 text-[11px]">الحد الأقصى للاعبين:</label>
                        <div className="flex gap-2">
                          {[2, 3, 4, 5].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => {
                                void updateClashRoomSettings(
                                  num,
                                  room.settings?.initialHandSize || 5,
                                  room.settings?.turnTimerSeconds || 30,
                                  room.settings?.organsCount || 7
                                );
                              }}
                              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${room.settings?.maxPlayers === num
                                ? "bg-rose-600 text-white shadow-sm"
                                : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                                }`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 text-[11px]">الكروت البدائية باليد:</label>
                        <input
                          type="range"
                          min={3}
                          max={8}
                          value={room.settings?.initialHandSize || 5}
                          onChange={(e) => {
                            void updateClashRoomSettings(
                              room.settings?.maxPlayers || 4,
                              Number(e.target.value),
                              room.settings?.turnTimerSeconds || 30,
                              room.settings?.organsCount || 7
                            );
                          }}
                          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-600"
                        />
                        <div className="flex justify-between text-[9px] text-slate-500 mt-1">
                          <span>3 كروت</span>
                          <span>{room.settings?.initialHandSize || 5} كروت</span>
                          <span>8 كروت</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 text-[11px]">مؤقت الجولة (ثوانٍ - كتابة فقط):</label>
                        <input
                          type="number"
                          min={5}
                          max={300}
                          value={localTimer || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setLocalTimer(val === "" ? 0 : (Number(val) || 0));
                          }}
                          onBlur={() => {
                            const clamped = Math.max(5, Math.min(300, localTimer || 30));
                            setLocalTimer(clamped);
                            void updateClashRoomSettings(
                              room.settings?.maxPlayers || 4,
                              room.settings?.initialHandSize || 5,
                              clamped,
                              room.settings?.organsCount || 7
                            );
                          }}
                          className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white text-center font-bold font-mono outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 text-[11px]">عدد الأعضاء لكل لاعب:</label>
                        <div className="flex gap-1.5 justify-center">
                          {[3, 4, 5, 6, 7].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => {
                                void updateClashRoomSettings(
                                  room.settings?.maxPlayers || 4,
                                  room.settings?.initialHandSize || 5,
                                  room.settings?.turnTimerSeconds || 30,
                                  num
                                );
                              }}
                              className={`flex-1 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                                (room.settings?.organsCount ?? 7) === num
                                  ? "bg-rose-600 text-white shadow-sm"
                                  : "bg-slate-800 text-slate-400 hover:bg-slate-700"
                              }`}
                            >
                              {num}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-400">الحد الأقصى للاعبين:</span>
                        <span className="font-bold text-white">{room.settings?.maxPlayers || 4} لاعبين</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">الكروت البدائية باليد:</span>
                        <span className="font-bold text-white">{room.settings?.initialHandSize || 5} كروت</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">مؤقت الجولة:</span>
                        <span className="font-bold text-white">{room.settings?.turnTimerSeconds || 30} ثانية</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">عدد الأعضاء لكل لاعب:</span>
                        <span className="font-bold text-white">{(room.settings?.organsCount ?? 7)} أعضاء</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* أزرار التحكم والمغادرة */}
              <div className="space-y-3">
                {isHost && (
                  <button
                    onClick={async () => {
                      await resetClashGame();
                      setSettingsOpen(false);
                    }}
                    className="w-full rounded-xl border border-amber-600/30 bg-amber-600/10 py-2.5 text-xs font-black text-amber-400 hover:bg-amber-600/20 transition text-center cursor-pointer"
                  >
                    لعبة جديدة
                  </button>
                )}

                <button
                  onClick={async () => {
                    await leaveClashRoom();
                  }}
                  className="w-full rounded-xl bg-rose-600 py-2.5 text-xs font-black text-white hover:bg-rose-500 transition text-center shadow-lg shadow-rose-600/20 cursor-pointer"
                >
                  مغادرة الغرفة
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* التوست الاحترافي العائم */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 bg-emerald-600 border border-emerald-500/30 text-white rounded-2xl font-black text-xs shadow-xl shadow-emerald-950/40 text-center select-none"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* نافذة تكبير وفحص الكارت الطائر بوسط الشاشة */}
      <AnimatePresence>
        {selectedHandCardId && (() => {
          const card = me?.hand?.find(c => c.id === selectedHandCardId);
          if (!card) return null;

          const borderColors = {
            attack: "border-rose-600/50 shadow-rose-950/40",
            cure: "border-emerald-600/50 shadow-emerald-950/40",
            instant: "border-sky-600/50 shadow-sky-950/40",
            useless: "border-slate-700 shadow-slate-950/40",
            tactical: "border-purple-600/50 shadow-purple-950/40",
            immunity: "border-amber-500/50 shadow-amber-900/40",
          };

          const badgeColors = {
            attack: "bg-rose-500/20 text-rose-300 border border-rose-500/30",
            cure: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
            instant: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
            useless: "bg-slate-800 text-slate-400 border border-slate-700/30",
            tactical: "bg-purple-500/20 text-purple-300 border border-purple-500/30",
            immunity: "bg-amber-500/20 text-amber-300 border border-amber-500/30",
          };

          const cardTypeLabels = {
            attack: card.targetOrganId === "any" ? "هجوم عام" : "اعتلال",
            cure: "علاج",
            instant: "فوري",
            useless: "خردة",
            tactical: "تكتيك",
            immunity: "حصانة",
          };

          return (
            <div
              className="fixed inset-0 z-40 flex items-center justify-center bg-transparent pointer-events-auto"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedHandCardId(null);
              }}
            >
              <motion.div
                layoutId={`card-${card.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleCardClick(card);
                }}
                className={`w-48 h-64 md:w-56 md:h-[19rem] lg:w-64 lg:h-[22rem] xl:w-72 xl:h-[25rem] rounded-3xl border-2 bg-slate-900/98 p-4 md:p-5 lg:p-6 xl:p-8 flex flex-col justify-between cursor-pointer select-none shadow-2xl text-right ${borderColors[card.type]}`}
                transition={{ type: "spring", stiffness: 350, damping: 25 }}
              >
                <div className="flex flex-col gap-1.5 md:gap-2 w-full text-right">
                  <div className="flex gap-1 flex-wrap">
                    <span className={`text-[7px] sm:text-[8px] md:text-[9px] lg:text-[10px] xl:text-[11px] px-1.5 py-0.5 rounded font-black self-start ${badgeColors[card.type]}`}>
                      {cardTypeLabels[card.type]}
                    </span>
                    {card.type === "attack" && card.targetOrganId && card.targetOrganId !== "any" && organNames[card.targetOrganId] && (
                      <span className={`text-[7px] sm:text-[8px] md:text-[9px] lg:text-[10px] xl:text-[11px] px-1.5 py-0.5 rounded font-black self-start ${badgeColors[card.type]}`}>
                        {organNames[card.targetOrganId]}
                      </span>
                    )}
                  </div>
                  <span className="text-sm md:text-base lg:text-lg xl:text-xl font-black leading-tight text-white">{card.name}</span>
                </div>

                <div className="text-[10px] sm:text-[11px] md:text-xs lg:text-sm xl:text-base text-slate-300 leading-normal my-auto text-right">
                  {card.description}
                </div>

                <div className="text-[9px] md:text-[11px] lg:text-[12px] xl:text-[13px] text-amber-400 text-center animate-pulse border-t border-white/5 pt-1.5 font-bold">
                  انقر على الكارت مجدداً للاستخدام
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* 8. نافذة إدارة اللاعبين في اللوبي (Lobby Player Action Menu) */}
      <AnimatePresence>
        {lobbyActionOpen && selectedLobbyPlayerId && room.players[selectedLobbyPlayerId] && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl text-center"
            >
              <h3 className="text-base font-black text-white mb-2">إدارة اللاعب</h3>
              <p className="text-xs text-slate-400 mb-6">
                اللاعب الحالي: <span className="text-rose-400 font-bold">{room.players[selectedLobbyPlayerId].name}</span>
              </p>

              <div className="space-y-3">
                <button
                  onClick={async () => {
                    await setClashHost(selectedLobbyPlayerId);
                    setLobbyActionOpen(false);
                    setSelectedLobbyPlayerId(null);
                    showToast("تم نقل صلاحيات المضيف بنجاح!", false);
                  }}
                  className="w-full rounded-2xl bg-amber-600 py-3 text-xs font-black text-white hover:bg-amber-500 transition active:scale-95 cursor-pointer"
                >
                  تعيين كمضيف للغرفة 👑
                </button>
                
                <button
                  onClick={async () => {
                    await kickClashPlayer(selectedLobbyPlayerId);
                    setLobbyActionOpen(false);
                    setSelectedLobbyPlayerId(null);
                    showToast("تم طرد اللاعب من الغرفة.");
                  }}
                  className="w-full rounded-2xl bg-rose-600 py-3 text-xs font-black text-white hover:bg-rose-500 transition active:scale-95 cursor-pointer"
                >
                  طرد من الغرفة 🚪
                </button>

                <button
                  onClick={() => {
                    setLobbyActionOpen(false);
                    setSelectedLobbyPlayerId(null);
                  }}
                  className="w-full rounded-2xl border border-white/10 py-3 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white transition active:scale-95 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
