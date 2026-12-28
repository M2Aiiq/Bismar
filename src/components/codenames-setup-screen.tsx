"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useGameRoom } from "../context/game-room-context";
import { getActiveTeams, teamBadgeClass, teamLabel, type ActiveTeam } from "../lib/teams";
import { CodenamesSettingsForm, type CodenamesSettingsDraft } from "./codenames-settings-form";
import type { Player, Role } from "../types/game";

const ROLE_HINTS: Record<Role, string> = {
  Spymaster: "مرشد الشفرة",
  Operative: "المحققون",
};

function presenceDotClass(isOnline: boolean) {
  return isOnline
    ? "bg-[#22C55E] shadow-[0_0_6px_rgba(34,197,94,0.92)]"
    : "bg-[#EF4444] shadow-[0_0_6px_rgba(239,68,68,0.85)]";
}

function TeamMemberRow({
  entry,
  isSelf,
  canKick,
  canMakeHost,
  isOnline,
  onKick,
  onMakeHost,
  disabled,
  moveControl,
}: {
  entry: Player;
  isSelf: boolean;
  canKick: boolean;
  canMakeHost?: boolean;
  isOnline: boolean;
  onKick: () => void;
  onMakeHost?: () => void;
  disabled: boolean;
  moveControl?: ReactNode;
}) {
  return (
    <li className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0F172A] px-3 py-2">
      <span className="flex min-w-0 items-center gap-2">
        <span className={`h-2 w-2 shrink-0 rounded-full ${presenceDotClass(isOnline)}`} aria-hidden="true" />
        <span className="truncate text-sm font-bold text-[#F8FAFC]">
          {entry.name}
          {isSelf ? " (أنت)" : ""}
        </span>
        {entry.isHost ? (
          <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#F8FAFC]/80">
            المضيف
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {canMakeHost && onMakeHost ? (
          <button
            type="button"
            onClick={onMakeHost}
            disabled={disabled}
            aria-label={`نقل المضيف إلى ${entry.name}`}
            title={`نقل المضيف إلى ${entry.name}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#FBBF24]/45 text-[#FDE68A] transition hover:bg-[#FBBF24]/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
              <path d="M3 8l4.2 3.8L12 5l4.8 6.8L21 8l-1.4 10.5H4.4L3 8z" />
            </svg>
          </button>
        ) : null}
        {moveControl}
        {canKick ? (
          <button
            type="button"
            onClick={onKick}
            disabled={disabled}
            aria-label={`طرد ${entry.name}`}
            title={`طرد ${entry.name}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#DC2626]/45 text-sm font-black leading-none text-[#FCA5A5] transition hover:bg-[#DC2626]/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ×
          </button>
        ) : null}
      </span>
    </li>
  );
}

function HostMoveSelect({
  entry,
  activeTeams,
  isBusy,
  onChange,
}: {
  entry: Player;
  activeTeams: ActiveTeam[];
  isBusy: boolean;
  onChange: (destination: { team: ActiveTeam; role: Role } | "Unassigned") => void;
}) {
  const value = entry.team === "Unassigned" ? "Unassigned" : `${entry.team}:${entry.role}`;

  return (
    <select
      aria-label={`نقل ${entry.name}`}
      title="نقل اللاعب"
      value={value}
      disabled={isBusy}
      onChange={(event) => {
        const nextValue = event.target.value;
        if (nextValue === "Unassigned") {
          onChange("Unassigned");
          return;
        }
        const [team, role] = nextValue.split(":") as [ActiveTeam, Role];
        onChange({ team, role });
      }}
      className="h-7 shrink-0 rounded-lg border border-white/15 bg-[#0F172A] px-1.5 text-[11px] font-bold text-[#F8FAFC] outline-none transition focus:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <option value="Unassigned">مشاهد</option>
      {activeTeams.map((team) => (
        <optgroup key={team} label={teamLabel(team)}>
          <option value={`${team}:Spymaster`}>{teamLabel(team)} — قائد</option>
          <option value={`${team}:Operative`}>{teamLabel(team)} — عضو</option>
        </optgroup>
      ))}
    </select>
  );
}

function EmptySlot() {
  return (
    <li className="rounded-xl border border-dashed border-white/10 px-3 py-2 text-xs font-bold text-[#F8FAFC]/40">
      لا يوجد
    </li>
  );
}

export function CodenamesSetupScreen() {
  const {
    room,
    player,
    playerId,
    roomId,
    isBusy,
    joinTeamAs,
    joinAsSpectator,
    movePlayer,
    transferHost,
    closeRoom,
    kickPlayer,
    leaveRoom,
    savePlayerName,
    launchGameWithSettings,
  } = useGameRoom();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [draftSettings, setDraftSettings] = useState<CodenamesSettingsDraft | null>(null);
  const [copiedValue, setCopiedValue] = useState<"code" | "link" | null>(null);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const syncedSettingsRef = useRef("");
  const playerName = player?.name;

  useEffect(() => {
    if (playerName === undefined) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- مزامنة حقل الاسم مع الاسم المحفوظ في الغرفة
    setNameDraft(playerName);
  }, [playerName]);

  useEffect(() => {
    if (!room) {
      return;
    }

    const settingsKey = JSON.stringify(room.settings);
    if (syncedSettingsRef.current === settingsKey) {
      return;
    }
    syncedSettingsRef.current = settingsKey;

    setDraftSettings({
      teamCount: room.settings.teamCount,
      wordCategory: room.settings.wordCategory,
      roundTimerSeconds: String(room.settings.roundTimerSeconds),
      lossCardCount: room.settings.lossCardCount,
      extraRows: room.settings.extraRows ?? 0,
      difficulty: room.settings.difficulty ?? "Normal",
    });
  }, [room]);

  if (!room || !player) {
    return null;
  }

  const activeTeams = getActiveTeams(draftSettings?.teamCount ?? room.settings.teamCount);
  const isHost = player.isHost;
  const isSelfSpectator = player.team === "Unassigned";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const inviteLink = origin ? `${origin}/codenames/${roomId}` : "";

  const teamMembers = (team: ActiveTeam) => room.players.filter((entry) => entry.team === team);
  const isTeamReady = (team: ActiveTeam) => {
    const members = teamMembers(team);
    return members.some((entry) => entry.role === "Spymaster") && members.some((entry) => entry.role === "Operative");
  };
  const teamsNeedingSetup = activeTeams.filter((team) => !isTeamReady(team));
  const isAllReady = teamsNeedingSetup.length === 0;
  const unassignedPlayers = room.players.filter((entry) => entry.team === "Unassigned");

  const settingsToUse = draftSettings
    ? {
      teamCount: draftSettings.teamCount,
      wordCategory: draftSettings.wordCategory,
      roundTimerSeconds: Number(draftSettings.roundTimerSeconds) || room.settings.roundTimerSeconds,
      lossCardCount: draftSettings.lossCardCount,
      extraRows: draftSettings.extraRows,
      difficulty: draftSettings.difficulty,
    }
    : room.settings;

  async function copyValue(value: string, type: "code" | "link") {
    await navigator.clipboard.writeText(value);
    setCopiedValue(type);
    window.setTimeout(() => setCopiedValue((current) => (current === type ? null : current)), 2000);
  }

  async function handleStartGame() {
    try {
      await launchGameWithSettings(settingsToUse);
    } catch {
      // الأخطاء تظهر في شريط التنبيه أعلى الصفحة
    }
  }

  async function handleNameSave() {
    try {
      await savePlayerName(nameDraft);
      setNameError(null);
      setIsRenameOpen(false);
    } catch (error) {
      setNameError(error instanceof Error ? error.message : "تعذر تحديث الاسم.");
    }
  }

  return (
    <section className="flex w-full flex-col gap-4 text-[#F8FAFC]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.28em] text-[#60A5FA]/75">كود نيمز</p>
          <h1 className="mt-1 text-2xl font-black md:text-3xl">تجهيز الفرق</h1>
        </div>
        <button
          type="button"
          onClick={() => setIsSettingsOpen((current) => !current)}
          aria-expanded={isSettingsOpen}
          className={`rounded-2xl border px-5 py-2.5 text-sm font-black transition active:scale-95 ${isSettingsOpen
            ? "border-[#2563EB]/70 bg-[#2563EB]/25 text-[#DBEAFE]"
            : "border-white/15 bg-[#1E293B] text-[#F8FAFC] hover:bg-[#243247]"
            }`}
        >
          الإعدادات
        </button>
      </header>

      {isSettingsOpen ? (
        <div className="rounded-[2rem] border border-white/10 bg-[#1E293B] p-5 shadow-2xl md:p-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-black text-[#F8FAFC]">إعدادات الغرفة</h2>
            <span className="rounded-full bg-[#0F172A] px-3 py-1 text-xs font-bold text-[#F8FAFC]/80">
              {isHost ? "أنت المضيف" : "للقراءة فقط"}
            </span>
          </div>
          <div className="mt-5 md:max-w-2xl">
            <CodenamesSettingsForm
              settings={room.settings}
              draft={draftSettings}
              disabled={isBusy || !isHost}
              onChange={(patch) =>
                setDraftSettings((current) => (current ? { ...current, ...patch } : current))
              }
            />
          </div>
          <div className="mt-5 rounded-2xl bg-[#0F172A] p-4 text-sm leading-7 text-[#F8FAFC]/74">
            تحتاج كل فرقة نشطة إلى قائد ومحقق على الأقل. عند تقليل عدد الفرق سيتم إعادة أي لاعب على فريق غير نشط إلى
            حالة غير محدد. تُطبق التغييرات عند بدء اللعبة.
          </div>
        </div>
      ) : null}

      <div className="rounded-[2rem] border border-white/10 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-xs font-bold tracking-[0.28em] text-[#F8FAFC]/55">رمز الغرفة</p>
          <p dir="ltr" className="text-4xl font-black tracking-[0.35em] text-[#2563EB] md:text-5xl">{roomId}</p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void copyValue(roomId, "code")}
              className="rounded-2xl border border-white/15 px-4 py-2 text-sm font-bold text-[#F8FAFC] transition hover:bg-[#2563EB]/15"
            >
              {copiedValue === "code" ? "تم نسخ الرمز" : "نسخ الرمز"}
            </button>
            <button
              type="button"
              onClick={() => void copyValue(inviteLink, "link")}
              disabled={!inviteLink}
              className="rounded-2xl border border-white/15 px-4 py-2 text-sm font-bold text-[#F8FAFC] transition hover:bg-[#2563EB]/15 disabled:cursor-not-allowed disabled:text-[#F8FAFC]/40"
            >
              {copiedValue === "link" ? "تم نسخ الرابط" : "نسخ الرابط"}
            </button>
            <button
              type="button"
              onClick={() => {
                setNameDraft(player.name);
                setNameError(null);
                setIsRenameOpen((current) => !current);
              }}
              className="rounded-2xl border border-white/15 px-4 py-2 text-sm font-bold text-[#F8FAFC] transition hover:bg-[#2563EB]/15"
            >
              تغيير الاسم
            </button>
            <button
              type="button"
              onClick={() => void leaveRoom()}
              disabled={isBusy}
              className="rounded-2xl border border-[#DC2626]/50 px-4 py-2 text-sm font-bold text-[#F8FAFC] transition hover:bg-[#DC2626]/15 disabled:cursor-not-allowed disabled:opacity-60"
            >
              مغادرة الغرفة
            </button>
            {isHost ? (
              <button
                type="button"
                onClick={() => setIsCloseConfirmOpen((current) => !current)}
                disabled={isBusy}
                className="rounded-2xl bg-[#DC2626]/85 px-4 py-2 text-sm font-black text-[#F8FAFC] transition hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:opacity-60"
              >
                إغلاق الغرفة
              </button>
            ) : null}
          </div>
          {isCloseConfirmOpen && isHost ? (
            <div className="mt-2 flex w-full max-w-md flex-col gap-2 rounded-3xl border border-[#DC2626]/40 bg-[#26151E] p-3 text-sm font-bold">
              <p className="text-[#FECACA]">إغلاق الغرفة يحذفها ويُخرج جميع اللاعبين منها نهائياً.</p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsCloseConfirmOpen(false);
                    void closeRoom();
                  }}
                  disabled={isBusy}
                  className="rounded-2xl bg-[#DC2626] px-4 py-2 text-sm font-black text-[#F8FAFC] transition hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  تأكيد الإغلاق
                </button>
                <button
                  type="button"
                  onClick={() => setIsCloseConfirmOpen(false)}
                  className="rounded-2xl border border-white/15 px-4 py-2 text-sm font-bold text-[#F8FAFC]/85 transition hover:bg-white/5"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : null}
          {isRenameOpen ? (
            <div className="mt-2 w-full max-w-md rounded-3xl border border-white/10 bg-[#152033] p-3">
              <input
                type="text"
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value.slice(0, 24))}
                placeholder="اسمك داخل اللعبة"
                className="h-11 w-full rounded-2xl border border-white/15 bg-[#0F172A] px-4 text-base font-bold text-[#F8FAFC] outline-none transition focus:border-[#2563EB]"
              />
              {nameError ? <p className="mt-2 text-xs font-bold text-[#FCA5A5]">{nameError}</p> : null}
              <div className="mt-3 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={handleNameSave}
                  className="rounded-2xl bg-[#2563EB] px-4 py-2 text-sm font-black text-[#F8FAFC] transition hover:bg-[#1D4ED8]"
                >
                  حفظ الاسم
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRenameOpen(false);
                    setNameError(null);
                    setNameDraft(player.name);
                  }}
                  className="rounded-2xl border border-white/15 px-4 py-2 text-sm font-bold text-[#F8FAFC]/85 transition hover:bg-white/5"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {activeTeams.map((team) => {
          const members = teamMembers(team);
          const spymasters = members.filter((entry) => entry.role === "Spymaster");
          const operatives = members.filter((entry) => entry.role === "Operative");
          const selfInTeam = player.team === team;
          const selfIsSpymaster = selfInTeam && player.role === "Spymaster";
          const selfIsOperative = selfInTeam && player.role === "Operative";

          return (
            <div key={team} className="flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-[#1E293B] p-4 shadow-lg md:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-black ${teamBadgeClass(team, true)}`}>
                  {teamLabel(team)}
                </span>
                <span className="text-[11px] font-bold text-[#F8FAFC]/55">{members.length} لاعب</span>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-black text-[#F8FAFC]">
                    القائد <span className="text-[11px] font-bold text-[#F8FAFC]/45">({ROLE_HINTS.Spymaster})</span>
                  </p>
                  {selfIsSpymaster ? (
                    <span className="rounded-full border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 py-1 text-[10px] font-bold text-[#86EFAC]">
                      أنت القائد
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void joinTeamAs(team, "Spymaster")}
                      disabled={isBusy}
                      className="rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-black text-[#F8FAFC] transition hover:bg-[#1D4ED8] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#2563EB]/40"
                    >
                      كن القائد
                    </button>
                  )}
                </div>
                <ul className="mt-2 grid gap-1.5">
                  {spymasters.length === 0 ? <EmptySlot /> : null}
                  {spymasters.map((entry) => (
                    <TeamMemberRow
                      key={entry.id}
                      entry={entry}
                      isSelf={entry.id === playerId}
                      canKick={isHost && entry.id !== playerId}
                      canMakeHost={isHost && entry.id !== playerId && !entry.isHost}
                      onMakeHost={() => void transferHost(entry.id)}
                      isOnline={Boolean(room.presence[entry.id])}
                      onKick={() => void kickPlayer(entry.id)}
                      disabled={isBusy}
                      moveControl={isHost ? (
                        <HostMoveSelect
                          entry={entry}
                          activeTeams={activeTeams}
                          isBusy={isBusy}
                          onChange={(destination) => void movePlayer(entry.id, destination)}
                        />
                      ) : undefined}
                    />
                  ))}
                </ul>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-black text-[#F8FAFC]">
                    الأعضاء <span className="text-[11px] font-bold text-[#F8FAFC]/45">({ROLE_HINTS.Operative})</span>
                  </p>
                  {selfIsOperative ? (
                    <span className="rounded-full border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 py-1 text-[10px] font-bold text-[#86EFAC]">
                      أنت عضو
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void joinTeamAs(team, "Operative")}
                      disabled={isBusy}
                      className="rounded-xl border border-[#2563EB]/60 bg-[#2563EB]/15 px-3 py-1.5 text-xs font-black text-[#DBEAFE] transition hover:bg-[#2563EB]/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      انضم كعضو
                    </button>
                  )}
                </div>
                <ul className="mt-2 grid gap-1.5">
                  {operatives.length === 0 ? <EmptySlot /> : null}
                  {operatives.map((entry) => (
                    <TeamMemberRow
                      key={entry.id}
                      entry={entry}
                      isSelf={entry.id === playerId}
                      canKick={isHost && entry.id !== playerId}
                      canMakeHost={isHost && entry.id !== playerId && !entry.isHost}
                      onMakeHost={() => void transferHost(entry.id)}
                      isOnline={Boolean(room.presence[entry.id])}
                      onKick={() => void kickPlayer(entry.id)}
                      disabled={isBusy}
                      moveControl={isHost ? (
                        <HostMoveSelect
                          entry={entry}
                          activeTeams={activeTeams}
                          isBusy={isBusy}
                          onChange={(destination) => void movePlayer(entry.id, destination)}
                        />
                      ) : undefined}
                    />
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-[2rem] border border-white/10 bg-[#1E293B] p-4 shadow-lg md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className="text-sm font-black text-[#F8FAFC]">المشاهدون</p>
            <span className="text-[11px] font-bold text-[#F8FAFC]/55">{unassignedPlayers.length} لاعب</span>
          </div>
          {isSelfSpectator ? (
            <span className="rounded-full border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 py-1 text-[10px] font-bold text-[#86EFAC]">
              أنت تشاهد
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void joinAsSpectator()}
              disabled={isBusy}
              className="rounded-xl border border-white/15 bg-[#0F172A] px-3 py-1.5 text-xs font-black text-[#F8FAFC] transition hover:bg-white/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              الدخول كمشاهد
            </button>
          )}
        </div>
        <p className="mt-1 text-[11px] font-bold leading-5 text-[#F8FAFC]/45">
          من ليس في فريق يبقى في وضع المشاهدة فقط، ويمكنه الانضمام لأي فريق قبل بدء اللعبة.
        </p>
        {unassignedPlayers.length > 0 ? (
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {unassignedPlayers.map((entry) => (
              <TeamMemberRow
                key={entry.id}
                entry={entry}
                isSelf={entry.id === playerId}
                canKick={isHost && entry.id !== playerId}
                canMakeHost={isHost && entry.id !== playerId && !entry.isHost}
                onMakeHost={() => void transferHost(entry.id)}
                isOnline={Boolean(room.presence[entry.id])}
                onKick={() => void kickPlayer(entry.id)}
                disabled={isBusy}
                moveControl={isHost ? (
                  <HostMoveSelect
                    entry={entry}
                    activeTeams={activeTeams}
                    isBusy={isBusy}
                    onChange={(destination) => void movePlayer(entry.id, destination)}
                  />
                ) : undefined}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs font-bold text-[#F8FAFC]/40">لا يوجد مشاهدون حالياً.</p>
        )}
      </div>

      <div className="rounded-[2rem] border border-white/10 bg-[#1E293B] p-5 shadow-2xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="text-sm font-bold">
            {isAllReady ? (
              <p className="text-[#86EFAC]">كل الفرق جاهزة: لكل فريق قائد ومحقق.</p>
            ) : (
              <p className="text-[#F8FAFC]/80">
                بانتظار تجهيز:{" "}
                <span className="text-[#FBBF24]">{teamsNeedingSetup.map((team) => teamLabel(team)).join("، ")}</span>
                <span className="block text-xs font-bold text-[#F8FAFC]/50 md:mt-1">
                  كل فريق يحتاج قائداً واحداً ومحققاً واحداً على الأقل.
                </span>
              </p>
            )}
          </div>
          {isHost ? (
            <button
              type="button"
              onClick={() => void handleStartGame()}
              disabled={isBusy || !isAllReady}
              className="w-full rounded-2xl bg-[#2563EB] px-6 py-3.5 text-base font-black text-[#F8FAFC] transition hover:bg-[#1D4ED8] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#2563EB]/40 md:w-auto"
            >
              بدء اللعبة
            </button>
          ) : (
            <span className="rounded-2xl border border-white/15 bg-[#0F172A] px-6 py-3.5 text-center text-sm font-bold text-[#F8FAFC]/70">
              بانتظار المضيف
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
