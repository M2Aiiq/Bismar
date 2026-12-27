"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ref, set, push, onValue, off, remove, type DataSnapshot } from "firebase/database";
import { getRealtimeDatabase } from "../lib/firebase";
import type { ClashPlayer } from "../types/organClash";

const peerConfig: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
  ],
};

// مفتاح localStorage لحفظ حالة الصوت
const VOICE_STORAGE_KEY = (roomId: string) => `clash-voice-state-${roomId}`;

interface VoiceStoredState {
  voiceActive: boolean;
  isMuted: boolean;
  isDeafened: boolean;
}

function loadVoiceState(roomId: string): VoiceStoredState {
  try {
    const stored = localStorage.getItem(VOICE_STORAGE_KEY(roomId));
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  return { voiceActive: false, isMuted: true, isDeafened: false };
}

function saveVoiceState(roomId: string, state: VoiceStoredState) {
  try {
    localStorage.setItem(VOICE_STORAGE_KEY(roomId), JSON.stringify(state));
  } catch { /* ignore */ }
}

export function useClashVoice(
  roomId: string,
  playerId: string,
  players: Record<string, ClashPlayer> | undefined
) {
  // استعادة الحالة المحفوظة من localStorage
  const savedState = useRef(loadVoiceState(roomId));
  const [voiceActive, setVoiceActive] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isDeafened, setIsDeafened] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasRestoredRef = useRef(false);

  const isDeafenedRef = useRef(false);
  useEffect(() => {
    isDeafenedRef.current = isDeafened;
  }, [isDeafened]);

  const localStreamRef = useRef<MediaStream | null>(null);
  const pcsRef = useRef<Record<string, RTCPeerConnection>>({});
  const listenersRef = useRef<Record<string, { path: string; cb: (snap: DataSnapshot) => void }[]>>({});
  // تخزين ICE candidates مؤقتاً حتى يتم setRemoteDescription
  const pendingCandidatesRef = useRef<Record<string, RTCIceCandidateInit[]>>({});
  const remoteDescSetRef = useRef<Record<string, boolean>>({});

  const database = getRealtimeDatabase();

  // تتبع قائمة اللاعبين الأحياء لتجنب re-render المتكرر
  const prevPeerIdsRef = useRef<string>("");

  // مرجع دالة الاتصال لاستخدامه داخل معالجات أحداث ICE دون الإشارة إلى دالة لم تُعرَّف بعد
  const connectToPeerRef = useRef<(peerId: string) => Promise<void>>(async () => {});

  const handleTrack = useCallback((peerId: string, track: MediaStreamTrack) => {
    let el = document.getElementById(`audio-peer-${peerId}`) as HTMLAudioElement;
    if (!el) {
      el = document.createElement("audio");
      el.id = `audio-peer-${peerId}`;
      el.autoplay = true;
      el.setAttribute("playsinline", "");
      el.hidden = true;
      document.body.appendChild(el);
    }
    // إنشاء stream جديد دائماً لتجنب مشاكل التداخل
    el.srcObject = new MediaStream([track]);
    el.muted = isDeafenedRef.current;

    // محاولة التشغيل (قد تفشل بسبب سياسة autoplay)
    el.play().catch(() => {
      // ننتظر تفاعل المستخدم
      const resumePlay = () => {
        el.play().catch(console.error);
        document.removeEventListener("click", resumePlay);
        document.removeEventListener("touchstart", resumePlay);
      };
      document.addEventListener("click", resumePlay, { once: true });
      document.addEventListener("touchstart", resumePlay, { once: true });
    });
  }, []);

  const addDbListener = (peerId: string, pathStr: string, callback: (snap: DataSnapshot) => void) => {
    if (!database) return;
    const dbRef = ref(database, pathStr);
    onValue(dbRef, callback);
    if (!listenersRef.current[peerId]) {
      listenersRef.current[peerId] = [];
    }
    listenersRef.current[peerId].push({ path: pathStr, cb: callback });
  };

  const clearDbListeners = (peerId: string) => {
    if (!database) return;
    const pListeners = listenersRef.current[peerId];
    if (pListeners) {
      pListeners.forEach((l) => {
        const dbRef = ref(database, l.path);
        off(dbRef, "value", l.cb);
      });
      delete listenersRef.current[peerId];
    }
  };

  // إضافة ICE candidate مع التحقق من جاهزية remote description
  const safeAddIceCandidate = useCallback((peerId: string, candidateInit: RTCIceCandidateInit) => {
    const pc = pcsRef.current[peerId];
    if (!pc) return;

    if (remoteDescSetRef.current[peerId]) {
      // remote description جاهزة، أضف مباشرة
      pc.addIceCandidate(new RTCIceCandidate(candidateInit)).catch((err) => {
        console.warn("Failed to add ICE candidate for", peerId, err);
      });
    } else {
      // خزّن مؤقتاً
      if (!pendingCandidatesRef.current[peerId]) {
        pendingCandidatesRef.current[peerId] = [];
      }
      pendingCandidatesRef.current[peerId].push(candidateInit);
    }
  }, []);

  // تطبيق ICE candidates المخزنة مؤقتاً
  const flushPendingCandidates = useCallback((peerId: string) => {
    const pc = pcsRef.current[peerId];
    const pending = pendingCandidatesRef.current[peerId];
    if (!pc || !pending) return;

    pending.forEach((c) => {
      pc.addIceCandidate(new RTCIceCandidate(c)).catch((err) => {
        console.warn("Failed to add buffered ICE candidate for", peerId, err);
      });
    });
    delete pendingCandidatesRef.current[peerId];
  }, []);

  // حفظ الحالة في localStorage عند كل تغيير
  useEffect(() => {
    saveVoiceState(roomId, { voiceActive, isMuted, isDeafened });
  }, [voiceActive, isMuted, isDeafened, roomId]);

  // استعادة الحالة المحفوظة عند أول تحميل
  useEffect(() => {
    if (hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const saved = savedState.current;
    if (!saved.voiceActive) return; // لم يكن الصوت مفعلاً من قبل

    // أعد تفعيل الصوت
    setIsDeafened(saved.isDeafened);
    isDeafenedRef.current = saved.isDeafened;
    setVoiceActive(true);

    if (!saved.isMuted) {
      // المايك كان مفتوحاً - أعد فتحه
      navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
        localStreamRef.current = stream;
        setIsMuted(false);
      }).catch(() => {
        setIsMuted(true);
      });
    } else {
      setIsMuted(true);
    }
  }, []);

  // تفعيل نظام الصوت للاستماع فقط (بدون فتح المايك)
  const initVoice = useCallback(async () => {
    try {
      setError(null);
      setIsMuted(true);
      setVoiceActive(true);

      if (!database) return;
      const playerMuteRef = ref(database, `clashRooms/${roomId}/players/${playerId}/isMuted`);
      await set(playerMuteRef, true);
    } catch (err) {
      console.error("Error initializing voice:", err);
      setError("تعذر تفعيل نظام الصوت.");
    }
  }, [roomId, playerId, database]);

  const toggleMute = useCallback(async () => {
    const nextMuted = !isMuted;
    try {
      if (nextMuted) {
        // كتم: أوقف مسارات المايك المحلية
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((track) => {
            track.stop();
          });
          localStreamRef.current = null;
        }

        // أزل المسارات من جميع الـ peer connections
        Object.values(pcsRef.current).forEach((pc) => {
          pc.getSenders().forEach((sender) => {
            if (sender.track?.kind === "audio" || sender.track === null) {
              sender.replaceTrack(null).catch(console.error);
            }
          });
        });

        setIsMuted(true);
      } else {
        // إذا لم يكن الصوت مفعلاً، فعّله أولاً
        if (!voiceActive) {
          setVoiceActive(true);
        }

        // فتح المايك: احصل على stream جديد
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = stream;
        const newTrack = stream.getAudioTracks()[0];

        // أضف المسار لجميع الـ peer connections الموجودة
        Object.entries(pcsRef.current).forEach(([, pc]) => {
          const senders = pc.getSenders();
          const audioSender = senders.find((s) => s.track?.kind === "audio" || s.track === null);
          if (audioSender) {
            audioSender.replaceTrack(newTrack).catch(console.error);
          } else {
            // لا يوجد sender صوتي، أضف track جديد
            pc.addTrack(newTrack, stream);
          }
        });

        setIsMuted(false);
      }

      if (database) {
        const playerMuteRef = ref(database, `clashRooms/${roomId}/players/${playerId}/isMuted`);
        await set(playerMuteRef, nextMuted);
      }
    } catch (err) {
      console.error("Error toggling mute/unmute:", err);
      setError("تعذر فتح المايك. يرجى التأكد من صلاحيات المايكروفون.");
    }
  }, [isMuted, voiceActive, roomId, playerId, database]);

  const toggleDeafen = useCallback(() => {
    const nextDeafened = !isDeafened;
    setIsDeafened(nextDeafened);
    isDeafenedRef.current = nextDeafened;

    // كتم/فتح جميع عناصر الصوت البعيدة
    const audios = document.querySelectorAll("audio[id^='audio-peer-']");
    audios.forEach((el) => {
      (el as HTMLAudioElement).muted = nextDeafened;
    });
  }, [isDeafened]);

  // تنظيف اتصال peer واحد
  const cleanupPeer = useCallback((peerId: string) => {
    if (pcsRef.current[peerId]) {
      pcsRef.current[peerId].close();
      delete pcsRef.current[peerId];
    }
    clearDbListeners(peerId);
    delete pendingCandidatesRef.current[peerId];
    delete remoteDescSetRef.current[peerId];
    const el = document.getElementById(`audio-peer-${peerId}`);
    if (el) el.remove();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // إنشاء اتصال مع peer واحد
  const connectToPeer = useCallback(async (peerId: string) => {
    if (!database) return;

    // تنظيف أي اتصال سابق
    cleanupPeer(peerId);

    const isInitiator = playerId < peerId;
    const pc = new RTCPeerConnection(peerConfig);
    pcsRef.current[peerId] = pc;
    remoteDescSetRef.current[peerId] = false;

    // أضف transceiver للصوت
    const transceiver = pc.addTransceiver("audio", { direction: "sendrecv" });
    if (localStreamRef.current) {
      const track = localStreamRef.current.getAudioTracks()[0];
      if (track) {
        transceiver.sender.replaceTrack(track).catch(console.error);
      }
    }

    pc.ontrack = (event) => {
      if (event.track.kind === "audio") {
        handleTrack(peerId, event.track);
      }
    };

    // مراقبة حالة الاتصال لإعادة المحاولة عند الفشل
    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log(`[Voice] ICE state with ${peerId}: ${state}`);
      if (state === "failed") {
        console.warn(`[Voice] Connection failed with ${peerId}, restarting...`);
        // أعد المحاولة
        pc.restartIce();
      }
      if (state === "disconnected") {
        // انتظر قليلاً ثم تحقق إذا لم يُعاد الاتصال
        setTimeout(() => {
          if (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed") {
            console.warn(`[Voice] Peer ${peerId} still disconnected, reconnecting...`);
            connectToPeerRef.current(peerId).catch(console.error);
          }
        }, 5000);
      }
    };

    // مسار الإشارات في Firebase
    const signalingBase = isInitiator
      ? `clashRooms/${roomId}/voiceSignals/${playerId}_to_${peerId}`
      : `clashRooms/${roomId}/voiceSignals/${peerId}_to_${playerId}`;

    // تنظيف بيانات signaling القديمة قبل البدء
    if (isInitiator) {
      await remove(ref(database, signalingBase)).catch(() => {});
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const candPath = isInitiator
          ? `${signalingBase}/callerCandidates`
          : `${signalingBase}/receiverCandidates`;
        const listRef = ref(database, candPath);
        const newRef = push(listRef);
        set(newRef, event.candidate.toJSON());
      }
    };

    if (isInitiator) {
      // المبادر بالاتصال
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await set(ref(database, `${signalingBase}/offer`), { sdp: offer.sdp, type: offer.type });

        // استمع للرد
        addDbListener(peerId, `${signalingBase}/answer`, (snapshot: DataSnapshot) => {
          if (!snapshot.exists()) return;
          if (pc.signalingState !== "have-local-offer") return;

          const answer = snapshot.val();
          pc.setRemoteDescription(new RTCSessionDescription(answer))
            .then(() => {
              remoteDescSetRef.current[peerId] = true;
              flushPendingCandidates(peerId);
            })
            .catch(console.error);
        });

        // استمع لمرشحي المستقبِل
        const addedCands = new Set<string>();
        addDbListener(peerId, `${signalingBase}/receiverCandidates`, (snapshot: DataSnapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.val();
          if (!data) return;
          Object.values(data).forEach((val) => {
            const candidate = val as RTCIceCandidateInit;
            const str = JSON.stringify(candidate);
            if (!addedCands.has(str)) {
              addedCands.add(str);
              safeAddIceCandidate(peerId, candidate);
            }
          });
        });
      } catch (err) {
        console.error("Error initiating connection to", peerId, err);
      }
    } else {
      // المستقبِل
      addDbListener(peerId, `${signalingBase}/offer`, async (snapshot: DataSnapshot) => {
        if (!snapshot.exists()) return;
        // قبول العرض حتى لو لم يكن stable (إعادة negotiation)
        if (pc.signalingState !== "stable" && pc.signalingState !== "have-local-offer") return;

        const offer = snapshot.val();
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          remoteDescSetRef.current[peerId] = true;
          flushPendingCandidates(peerId);

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await set(ref(database, `${signalingBase}/answer`), { sdp: answer.sdp, type: answer.type });
        } catch (err) {
          console.error("Error answering WebRTC call:", err);
        }
      });

      // استمع لمرشحي المبادر
      const addedCands = new Set<string>();
      addDbListener(peerId, `${signalingBase}/callerCandidates`, (snapshot: DataSnapshot) => {
        if (!snapshot.exists()) return;
        const data = snapshot.val();
        if (!data) return;
        Object.values(data).forEach((val) => {
          const candidate = val as RTCIceCandidateInit;
          const str = JSON.stringify(candidate);
          if (!addedCands.has(str)) {
            addedCands.add(str);
            safeAddIceCandidate(peerId, candidate);
          }
        });
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, roomId, database, handleTrack, cleanupPeer, safeAddIceCandidate, flushPendingCandidates]);

  useEffect(() => {
    connectToPeerRef.current = connectToPeer;
  }, [connectToPeer]);

  // بناء وكسر الـ peer connections مع اللاعبين الآخرين
  useEffect(() => {
    if (!voiceActive || !players || !database) return;

    const alivePeers = Object.keys(players)
      .filter((pid) => pid !== playerId && !players[pid].isZombie)
      .sort();

    const peerIdsStr = alivePeers.join(",");

    // تجنب إعادة التنفيذ إذا لم تتغير قائمة اللاعبين
    if (peerIdsStr === prevPeerIdsRef.current) return;
    prevPeerIdsRef.current = peerIdsStr;

    // 1. تنظيف الاتصالات مع لاعبين رحلوا
    Object.keys(pcsRef.current).forEach((peerId) => {
      if (!alivePeers.includes(peerId)) {
        cleanupPeer(peerId);
      }
    });

    // 2. إنشاء اتصالات مع اللاعبين الجدد
    alivePeers.forEach((peerId) => {
      if (pcsRef.current[peerId]) return; // الاتصال موجود بالفعل
      connectToPeer(peerId).catch(console.error);
    });
  }, [voiceActive, players, roomId, playerId, database, cleanupPeer, connectToPeer]);

  // تنظيف عند إلغاء التحميل أو مغادرة الجلسة
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;
      }
      Object.keys(pcsRef.current).forEach((peerId) => {
        pcsRef.current[peerId].close();
        clearDbListeners(peerId);
        const el = document.getElementById(`audio-peer-${peerId}`);
        if (el) el.remove();
      });
      pcsRef.current = {};
      pendingCandidatesRef.current = {};
      remoteDescSetRef.current = {};
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    voiceActive,
    isMuted,
    isDeafened,
    error,
    initVoice,
    toggleMute,
    toggleDeafen,
  };
}
