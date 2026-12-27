"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { get, ref, onValue, set, onDisconnect, runTransaction } from "firebase/database";
import { FIREBASE_CONFIG_MISSING_MESSAGE, getRealtimeDatabase, requireRealtimeDatabase } from "../lib/firebase";
import { readPlayerSession, writePlayerSession } from "../lib/player-session";
import { shuffleList } from "../lib/game";
import { IRAQI_WORDS_BY_CATEGORY } from "../lib/words";
import { getBlitzCategoriesByPool } from "../lib/blitz-categories";
import type { BlitzCard, BlitzRoomPlayer, BlitzRoomState, BlitzTeam, BlitzRoomSettings } from "../types/game";

function initPlayerId() {
  if (typeof window === "undefined") {
    return "";
  }

  const session = readPlayerSession("blitz");
  const nextPlayerId = session?.playerId ?? crypto.randomUUID();

  if (!session?.playerId) {
    writePlayerSession("blitz", { playerId: nextPlayerId, playerName: session?.playerName ?? "" });
  }

  return nextPlayerId;
}

function initPlayerName() {
  if (typeof window === "undefined") {
    return "";
  }

  return readPlayerSession("blitz")?.playerName ?? "";
}

/** هل هذا اللاعب ما زال المضيف الفعلي للغرفة؟ (فحص داخل المعاملة) */
function isRoomHost(currentRoom: BlitzRoomState, playerId: string) {
  return currentRoom.players?.[playerId]?.isHost === true;
}

export function useBlitzRoom(roomId: string) {
  const router = useRouter();
  const [room, setRoom] = useState<BlitzRoomState | null>(null);
  const [playerId] = useState(initPlayerId);
  const [playerName, setPlayerName] = useState(initPlayerName);
  const [isReady] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isLeavingRef = useRef(false);

  // 2. الاتصال اللحظي بالغرفة ومزامنة البيانات مع Firebase
  useEffect(() => {
    if (!isReady || !roomId) return;

    const database = getRealtimeDatabase();
    if (!database) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- إظهار رسالة إعداد Firebase الناقص بدل انهيار الصفحة
      setError(FIREBASE_CONFIG_MISSING_MESSAGE);
      return;
    }
    const roomRef = ref(database, `blitzRooms/${roomId}`);

    const unsubscribe = onValue(
      roomRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setRoom(null);
          if (!isLeavingRef.current) {
            setError("هذه الغرفة غير موجودة أو تم إغلاقها.");
          }
          return;
        }

        setError(null);
        const data = snapshot.val() as BlitzRoomState;

        // التأكد من تهيئة الهياكل الأساسية
        if (!data.players) data.players = {};
        if (!data.presence) data.presence = {};
        if (!data.scores) data.scores = { red: 0, blue: 0, green: 0 };
        if (data.lastWrongClick === undefined) data.lastWrongClick = null;
        if (data.bgTheme === undefined) data.bgTheme = "default";

        // تطبيع بيانات الشبكة: Firebase يحذف القيم null تلقائياً، فيصبح clickedBy هو undefined بدلاً من null
        if (data.grid) {
          data.grid = data.grid.map((c) => ({
            ...c,
            clickedBy: c.clickedBy ?? null,
          }));
        }

        setRoom(data);
      },
      (err) => {
        console.error("Firebase connection error:", err);
        setError("فشل الاتصال اللحظي بقاعدة البيانات.");
      }
    );

    return () => {
      unsubscribe();
    };
  }, [isReady, roomId]);

  // 3. إدارة التواجد والحضور (Presence) للاتصال غير المنقطع
  useEffect(() => {
    if (!isReady || !roomId || !playerId) return;

    const database = getRealtimeDatabase();
    if (!database) return;
    const presenceRef = ref(database, `blitzRooms/${roomId}/presence/${playerId}`);
    const connectedRef = ref(database, ".info/connected");

    const unsubscribeConnected = onValue(connectedRef, (snapshot) => {
      if (snapshot.val() === true) {
        void onDisconnect(presenceRef)
          .set(false)
          .then(() => set(presenceRef, true));
      }
    });

    return () => {
      unsubscribeConnected();
      void set(presenceRef, false);
    };
  }, [isReady, roomId, playerId]);

  // دالة مساعدة لتوليد جولة بليتز جديدة (مجموعة كروت وفئة جديدة)
  const generateRoundData = useCallback((settings: BlitzRoomSettings, usedCategories: string[] = []) => {
    const pool = settings.categoryPools?.[0] || "all";
    const categories = getBlitzCategoriesByPool(pool);
    if (categories.length === 0) {
      throw new Error("لا توجد فئات كلمات متاحة.");
    }
    // تصفية الفئات التي تم لعبها بالفعل لتجنب التكرار في المباراة
    let availableCategories = categories.filter((c) => !usedCategories.includes(c.category_id));

    // إذا استهلكنا كل الفئات المتاحة، نعيد استخدامها مجدداً لتجنب توقف اللعب
    if (availableCategories.length === 0) {
      availableCategories = categories;
    }

    const category = availableCategories[Math.floor(Math.random() * availableCategories.length)];

    const correctWords = [...category.correct_words];
    const trickWords = [...(category.trick_words || [])];
    const blacklist = new Set(category.blacklist || []);
    const correctSet = new Set(correctWords);
    const trickSet = new Set(trickWords);

    const generalBank = IRAQI_WORDS_BY_CATEGORY.General || [];
    const safeDistractors = generalBank.filter(
      (word) => !correctSet.has(word) && !trickSet.has(word) && !blacklist.has(word)
    );

    const difficultyLines = settings.difficultyLines ?? 0;
    const totalCardsCount = 25 + (difficultyLines * 5); // 5 أعمدة × (5 صفوف + أسطر إضافية)

    const injectedWords = [
      ...correctWords.map((word) => ({ word, isCorrect: true })),
      ...trickWords.map((word) => ({ word, isCorrect: false }))
    ];

    const remainingCount = Math.max(0, totalCardsCount - injectedWords.length);
    const chosenDistractors = shuffleList(safeDistractors).slice(0, remainingCount);

    const finalWordsList = [
      ...injectedWords,
      ...chosenDistractors.map((word) => ({ word, isCorrect: false }))
    ];

    const shuffledFinalWords = shuffleList(finalWordsList);

    const grid: BlitzCard[] = shuffledFinalWords.map((item, index) => ({
      id: index,
      word: item.word,
      isCorrect: item.isCorrect,
      clickedBy: null
    }));

    return {
      categoryId: category.category_id,
      currentCategory: category.target_word,
      grid,
      timer: settings.roundTimerSeconds
    };
  }, []);

  // 4. الانضمام إلى غرفة البليتز
  const joinBlitzRoom = useCallback(
    async (name: string) => {
      if (!roomId || !playerId) return;

      const trimmedName = name.trim();
      if (trimmedName.length < 2) {
        throw new Error("الاسم يجب أن يكون حرفين على الأقل.");
      }

      const database = requireRealtimeDatabase();
      const playerRef = ref(database, `blitzRooms/${roomId}/players/${playerId}`);

      // تحقق مما إذا كانت الغرفة موجودة أولاً
      const roomSnapshot = await get(ref(database, `blitzRooms/${roomId}`));
      if (!roomSnapshot.exists()) {
        throw new Error("الغرفة المطلوبة لم تعد متاحة.");
      }

      const currentRoom = roomSnapshot.val() as BlitzRoomState;
      const isHost = !currentRoom.players || Object.keys(currentRoom.players).length === 0;

      const newPlayer: BlitzRoomPlayer = {
        id: playerId,
        name: trimmedName,
        team: "unassigned",
        isHost
      };

      await set(playerRef, newPlayer);
      setPlayerName(trimmedName);
      writePlayerSession("blitz", { playerId, playerName: trimmedName });
    },
    [roomId, playerId]
  );

  // 5. مغادرة الغرفة
  const leaveBlitzRoom = useCallback(async () => {
    if (!roomId || !playerId) return;

    isLeavingRef.current = true;
    const database = requireRealtimeDatabase();
    const roomPathRef = ref(database, `blitzRooms/${roomId}`);

    try {
      await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
        if (!currentRoom) return null;

        if (currentRoom.players) {
          delete currentRoom.players[playerId];
        }
        if (currentRoom.presence) {
          delete currentRoom.presence[playerId];
        }

        // إذا لم يتبقَ لاعبون، احذف الغرفة بالكامل
        if (!currentRoom.players || Object.keys(currentRoom.players).length === 0) {
          return null;
        }

        // نقل المضيف للاعب آخر إذا غادر المضيف الحالي
        const remainingPlayerIds = Object.keys(currentRoom.players);
        const wasHost = currentRoom.players[playerId]?.isHost;
        if (wasHost && remainingPlayerIds.length > 0) {
          currentRoom.players[remainingPlayerIds[0]].isHost = true;
        }

        return currentRoom;
      });

      router.replace("/");
    } catch (err) {
      console.error("Failed to leave Blitz room:", err);
      router.replace("/");
    }
  }, [roomId, playerId, router]);

  // 6. طرد لاعب (للمضيف فقط)
  const kickBlitzPlayer = useCallback(
    async (targetPlayerId: string) => {
      if (!roomId || !playerId || targetPlayerId === playerId) return;

      const database = requireRealtimeDatabase();
      const roomPathRef = ref(database, `blitzRooms/${roomId}`);

      await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
        if (!currentRoom) return currentRoom;
        if (!isRoomHost(currentRoom, playerId)) return currentRoom;
        if (!currentRoom.players?.[targetPlayerId]) return currentRoom;

        delete currentRoom.players[targetPlayerId];
        if (currentRoom.presence) {
          delete currentRoom.presence[targetPlayerId];
        }

        return currentRoom;
      });
    },
    [roomId, playerId]
  );

  // 6. اختيار الفريق
  const selectBlitzTeam = useCallback(
    async (team: BlitzTeam) => {
      if (!roomId || !playerId) return;

      const database = requireRealtimeDatabase();
      const teamRef = ref(database, `blitzRooms/${roomId}/players/${playerId}/team`);
      await set(teamRef, team);
    },
    [roomId, playerId]
  );

  // 7. بدء اللعبة
  const startBlitzGame = useCallback(
    async (newSettings?: BlitzRoomSettings) => {
      if (!roomId || !room) return;

      const database = requireRealtimeDatabase();
      const roomPathRef = ref(database, `blitzRooms/${roomId}`);

      await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
        if (!currentRoom) return currentRoom;
        if (!isRoomHost(currentRoom, playerId)) return currentRoom;

        try {
          if (newSettings) {
            currentRoom.settings = newSettings;
            const nextRound = generateRoundData(newSettings, []);
            currentRoom.currentCategory = nextRound.currentCategory;
            currentRoom.grid = nextRound.grid;
            currentRoom.timer = nextRound.timer;
            currentRoom.usedCategories = [nextRound.categoryId];

            // إذا تم تغيير عدد الفرق إلى 2، يتم إرجاع أي لاعب في الفريق الأخضر إلى الحالة unassigned
            if (newSettings.teamCount === 2 && currentRoom.players) {
              Object.values(currentRoom.players).forEach((p) => {
                if (p.team === "green") {
                  p.team = "unassigned";
                }
              });
            }
          }
          currentRoom.status = "playing";
          currentRoom.scores = { red: 0, blue: 0, green: 0 };
          currentRoom.winner = null;
          currentRoom.isPaused = true;
          currentRoom.lastWrongClick = null;
          currentRoom.bgTheme = "default";
        } catch (err) {
          console.error("Error starting Blitz game with settings:", err);
        }

        return currentRoom;
      });
    },
    [roomId, room, playerId, generateRoundData]
  );

  // 8. النقر التنافسي المتزامن (Firebase Transactions)
  const tapBlitzCard = useCallback(
    async (cardId: number) => {
      if (!roomId || !room || room.status !== "playing") return;

      const activePlayer = room.players[playerId];
      if (!activePlayer || activePlayer.team === "unassigned") {
        return; // يجب أن يكون في فريق للضغط
      }

      const database = requireRealtimeDatabase();
      const roomPathRef = ref(database, `blitzRooms/${roomId}`);

      await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
        if (!currentRoom || currentRoom.status !== "playing") return currentRoom;

        // نعتمد على الفريق المخزَّن في قاعدة البيانات وليس على حالة العميل
        const txPlayer = currentRoom.players?.[playerId];
        if (!txPlayer || txPlayer.team === "unassigned") return currentRoom;
        const team = txPlayer.team as Exclude<BlitzTeam, "unassigned">;

        const card = currentRoom.grid?.[cardId];
        // إذا تم النقر عليه بالفعل من قبل أي لاعب، تجاهل الطلب
        // نستخدم فحص truthy لأن Firebase يحذف القيم null فتصبح undefined
        if (!card || card.clickedBy) {
          return currentRoom;
        }

        // تحديث النقاط: فقط الكلمة الصحيحة تنقلب بلون الفريق
        if (card.isCorrect) {
          // الكلمة صحيحة: تنقلب البطاقة بلون الفريق الضاغط وتُحسب نقطة
          card.clickedBy = team;
          currentRoom.scores[team] = (currentRoom.scores[team] || 0) + 1;
          currentRoom.bgTheme = team; // تغيير الخلفية للون الفريق الضاغط
        } else {
          // الكلمة خاطئة: لا تنقلب البطاقة، فقط عقوبة -1 نقطة وتحديث آخر نقرة خاطئة
          currentRoom.scores[team] = Math.max(0, (currentRoom.scores[team] || 0) - 1);
          currentRoom.lastWrongClick = {
            cardId: cardId,
            team: team,
            timestamp: Date.now()
          };
          currentRoom.bgTheme = "default"; // إرجاع الخلفية للون الافتراضي عند الخطأ
        }

        // 3. التحقق من وصول أي فريق للحد الأقصى للنقاط
        const limit = currentRoom.settings.scoreLimit;
        if (currentRoom.scores[team] >= limit) {
          currentRoom.status = "ended";
          currentRoom.winner = team;
          return currentRoom;
        }

        // 4. التحقق من النقر على جميع الإجابات الصحيحة في هذه الجولة
        const allCorrectClicked = currentRoom.grid.every(
          (c) => !c.isCorrect || !!c.clickedBy
        );

        if (allCorrectClicked) {
          // بدء جولة جديدة وتحديث الفئة والبطاقات مع الاحتفاظ بالنقاط المتراكمة
          try {
            const usedCats = currentRoom.usedCategories || [];
            const nextRound = generateRoundData(currentRoom.settings, usedCats);
            currentRoom.currentCategory = nextRound.currentCategory;
            currentRoom.grid = nextRound.grid;
            currentRoom.timer = nextRound.timer;
            currentRoom.usedCategories = [...usedCats, nextRound.categoryId];
          } catch (err) {
            console.error("Error generating next round in transaction:", err);
          }
        }

        return currentRoom;
      });
    },
    [roomId, room, playerId, generateRoundData]
  );

  // 9. الانتقال يدوياً للجولة التالية (للمضيف فقط)
  const nextBlitzRound = useCallback(async () => {
    if (!roomId || !room) return;

    const database = requireRealtimeDatabase();
    const roomPathRef = ref(database, `blitzRooms/${roomId}`);

    await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
      if (!currentRoom || currentRoom.status !== "playing") return currentRoom;
      if (!isRoomHost(currentRoom, playerId)) return currentRoom;

      try {
        const usedCats = currentRoom.usedCategories || [];
        const nextRound = generateRoundData(currentRoom.settings, usedCats);
        currentRoom.currentCategory = nextRound.currentCategory;
        currentRoom.grid = nextRound.grid;
        currentRoom.timer = nextRound.timer;
        currentRoom.lastWrongClick = null;
        currentRoom.bgTheme = "default";
        currentRoom.usedCategories = [...usedCats, nextRound.categoryId];
      } catch (err) {
        console.error("Error skipping to next round:", err);
      }

      return currentRoom;
    });
  }, [roomId, room, playerId, generateRoundData]);

  // 10. إعادة تعيين اللعبة (العودة للوبي لبدء لعبة جديدة)
  const resetBlitzGame = useCallback(
    async (newSettings?: BlitzRoomSettings) => {
      if (!roomId || !room) return;

      const database = requireRealtimeDatabase();
      const roomPathRef = ref(database, `blitzRooms/${roomId}`);

      await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
        if (!currentRoom) return currentRoom;
        if (!isRoomHost(currentRoom, playerId)) return currentRoom;

        try {
          const settingsToUse = newSettings || currentRoom.settings;
          const nextRound = generateRoundData(settingsToUse, []);
          currentRoom.status = "lobby";
          currentRoom.currentCategory = nextRound.currentCategory;
          currentRoom.grid = nextRound.grid;
          currentRoom.timer = nextRound.timer;
          currentRoom.scores = { red: 0, blue: 0, green: 0 };
          currentRoom.winner = null;
          currentRoom.settings = settingsToUse;
          currentRoom.lastWrongClick = null;
          currentRoom.bgTheme = "default";
          currentRoom.usedCategories = [nextRound.categoryId];

          // إذا تم تغيير عدد الفرق إلى 2، يتم إرجاع أي لاعب في الفريق الأخضر إلى الحالة unassigned
          if (settingsToUse.teamCount === 2 && currentRoom.players) {
            Object.values(currentRoom.players).forEach((p) => {
              if (p.team === "green") {
                p.team = "unassigned";
              }
            });
          }
          currentRoom.isPaused = false;
        } catch (err) {
          console.error("Error resetting Blitz game:", err);
        }

        return currentRoom;
      });
    },
    [roomId, room, playerId, generateRoundData]
  );

  // 11. إدارة وقت اللعبة التنافسي (المضيف فقط يقوم بخصم الوقت)
  const isHostPlayer = Boolean(room?.players?.[playerId]?.isHost);
  const roomStatus = room?.status;
  const roomIsPaused = Boolean(room?.isPaused);

  useEffect(() => {
    if (roomStatus !== "playing" || roomIsPaused || !roomId || !playerId || !isHostPlayer) return;

    const database = getRealtimeDatabase();
    if (!database) return;

    const roomPathRef = ref(database, `blitzRooms/${roomId}`);

    const interval = setInterval(() => {
      void runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
        if (!currentRoom || currentRoom.status !== "playing" || currentRoom.isPaused) return currentRoom;
        // إذا انتقلت صلاحية المضيف أثناء العد، لا يستمر هذا العميل بخصم الوقت
        if (!isRoomHost(currentRoom, playerId)) return currentRoom;

        if (currentRoom.timer <= 1) {
          // انتهى وقت الفئة الحالية! ننتقل للفئة التالية تلقائياً
          try {
            const usedCats = currentRoom.usedCategories || [];
            const nextRound = generateRoundData(currentRoom.settings, usedCats);
            currentRoom.currentCategory = nextRound.currentCategory;
            currentRoom.grid = nextRound.grid;
            currentRoom.timer = nextRound.timer;
            currentRoom.usedCategories = [...usedCats, nextRound.categoryId];
          } catch (err) {
            console.error("Error generating next round on timeout:", err);
          }
        } else {
          if (currentRoom.settings?.extraChallenges && currentRoom.timer === 15) {
            if (currentRoom.grid && currentRoom.grid.length > 0) {
              const incorrectCards = currentRoom.grid.filter(card => !card.isCorrect);
              const shuffledIncorrect = shuffleList(incorrectCards);
              let incorrectIdx = 0;
              const newGrid = currentRoom.grid.map((card) => {
                if (card.isCorrect) {
                  return card;
                } else {
                  return {
                    ...shuffledIncorrect[incorrectIdx++],
                  };
                }
              });
              currentRoom.grid = newGrid.map((card, index) => ({
                ...card,
                id: index
              }));
            }
          }
          currentRoom.timer -= 1;
        }

        return currentRoom;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [roomStatus, roomIsPaused, isHostPlayer, roomId, playerId, generateRoundData]);


  const togglePauseBlitzGame = useCallback(async () => {
    if (!roomId || !room || room.status !== "playing") return;

    const database = requireRealtimeDatabase();
    const roomPathRef = ref(database, `blitzRooms/${roomId}`);

    await runTransaction(roomPathRef, (currentRoom: BlitzRoomState | null) => {
      if (!currentRoom || currentRoom.status !== "playing") return currentRoom;
      if (!isRoomHost(currentRoom, playerId)) return currentRoom;

      currentRoom.isPaused = !currentRoom.isPaused;
      return currentRoom;
    });
  }, [roomId, room, playerId]);

  return {
    room,
    playerId,
    playerName,
    isReady,
    error,
    joinBlitzRoom,
    leaveBlitzRoom,
    selectBlitzTeam,
    startBlitzGame,
    tapBlitzCard,
    nextBlitzRound,
    resetBlitzGame,
    kickBlitzPlayer,
    togglePauseBlitzGame
  };
}
