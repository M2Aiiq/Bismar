"use client";

import { WORD_CATEGORY_LABELS } from "../lib/words";
import type { Difficulty, RoomSettings, TeamCount, WordCategory } from "../types/game";

export interface CodenamesSettingsDraft {
  teamCount: TeamCount;
  wordCategory: WordCategory;
  roundTimerSeconds: string;
  lossCardCount: 1 | 2 | 3 | 4;
  extraRows: 0 | 1 | 2 | 3;
  difficulty: Difficulty;
}

const TEAM_COUNT_OPTIONS: TeamCount[] = [2, 3, 4];
const WORD_CATEGORY_OPTIONS: WordCategory[] = ["General", "Cities", "Animals"];
const LOSS_CARD_OPTIONS = [1, 2, 3, 4] as const;
const EXTRA_ROWS_OPTIONS = [0, 1, 2, 3] as const;
const DIFFICULTY_OPTIONS: Difficulty[] = ["Normal", "Medium", "Hard"];

function difficultyLabel(level: Difficulty) {
  if (level === "Medium") {
    return "متوسط";
  }

  if (level === "Hard") {
    return "صعب";
  }

  return "عادي";
}

export function difficultySelectedClass(level: Difficulty) {
  if (level === "Hard") {
    return "bg-[#DC2626] text-[#F8FAFC]";
  }

  if (level === "Medium") {
    return "bg-[#D97706] text-[#F8FAFC]";
  }

  return "bg-[#2563EB] text-[#F8FAFC]";
}

interface CodenamesSettingsFormProps {
  settings: RoomSettings;
  draft: CodenamesSettingsDraft | null;
  disabled: boolean;
  onChange: (patch: Partial<CodenamesSettingsDraft>) => void;
}

export function CodenamesSettingsForm({ settings, draft, disabled, onChange }: CodenamesSettingsFormProps) {
  const roundTimerValue = draft?.roundTimerSeconds ?? String(settings.roundTimerSeconds);

  return (
    <div className="grid gap-5">
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#F8FAFC]">عدد الفرق</p>
          <span className="text-xs font-bold text-[#F8FAFC]/60">فرق نشطة</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {TEAM_COUNT_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onChange({ teamCount: count })}
              disabled={disabled}
              className={`rounded-2xl px-4 py-3 text-sm font-bold transition ${(draft?.teamCount ?? settings.teamCount) === count
                ? "bg-[#2563EB] text-[#F8FAFC]"
                : "border border-white/15 bg-[#0F172A] text-[#F8FAFC]/85 hover:bg-[#111d34]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {count} فرق
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#F8FAFC]">نوع الكلمات</p>
          <span className="text-xs font-bold text-[#F8FAFC]/60">القائمة المستخدمة</span>
        </div>
        <div className="mt-3">
          <select
            value={draft?.wordCategory ?? settings.wordCategory}
            onChange={(event) => onChange({ wordCategory: event.target.value as WordCategory })}
            disabled={disabled}
            className="h-12 w-full rounded-2xl border border-white/15 bg-[#0F172A] px-4 text-base font-bold text-[#F8FAFC] outline-none transition focus:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {WORD_CATEGORY_OPTIONS.map((category) => (
              <option key={category} value={category} className="bg-[#0F172A] text-[#F8FAFC]">
                {WORD_CATEGORY_LABELS[category]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[#F8FAFC]">مؤقت الجولة</p>
          <span className="text-xs font-bold text-[#F8FAFC]/60">بالثواني</span>
        </div>
        <input
          type="number"
          min={15}
          max={600}
          step={5}
          value={roundTimerValue}
          onChange={(event) => onChange({ roundTimerSeconds: event.target.value.replace(/\D/g, "").slice(0, 3) })}
          onBlur={() => {
            const trimmed = (draft?.roundTimerSeconds ?? "").trim();
            if (!trimmed) {
              onChange({ roundTimerSeconds: String(settings.roundTimerSeconds) });
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          disabled={disabled}
          className="mt-3 h-12 w-full rounded-2xl border border-white/15 bg-[#0F172A] px-4 text-base font-bold text-[#F8FAFC] outline-none transition focus:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>

      <div>
        <p className="text-sm font-bold text-[#F8FAFC]">عدد كلمات الخسارة</p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {LOSS_CARD_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onChange({ lossCardCount: count })}
              disabled={disabled}
              className={`rounded-2xl px-4 py-3 text-sm font-bold transition ${(draft?.lossCardCount ?? settings.lossCardCount) === count
                ? "bg-[#DC2626] text-[#F8FAFC]"
                : "border border-white/15 bg-[#0F172A] text-[#F8FAFC]/85 hover:bg-[#221523]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {count}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-bold text-[#F8FAFC]">اسطر اضافية</p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {EXTRA_ROWS_OPTIONS.map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => onChange({ extraRows: count })}
              disabled={disabled}
              className={`rounded-2xl px-4 py-3 text-sm font-bold transition ${(draft?.extraRows ?? settings.extraRows ?? 0) === count
                ? "bg-[#2563EB] text-[#F8FAFC]"
                : "border border-white/15 bg-[#0F172A] text-[#F8FAFC]/85 hover:bg-[#111d34]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {count}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-bold text-[#F8FAFC]">مستوى الصعوبة</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {DIFFICULTY_OPTIONS.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => onChange({ difficulty: level })}
              disabled={disabled}
              className={`rounded-2xl px-4 py-3 text-sm font-bold transition ${(draft?.difficulty ?? settings.difficulty ?? "Normal") === level
                ? difficultySelectedClass(level)
                : "border border-white/15 bg-[#0F172A] text-[#F8FAFC]/85 hover:bg-[#111d34]"
                } disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {difficultyLabel(level)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
