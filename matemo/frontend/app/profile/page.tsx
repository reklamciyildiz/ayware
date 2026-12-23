"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { GAMES, gameName, GameTile, useGameStats, type GameId, type GameStats } from "@/components/games";
import {
  AppsIcon,
  BellIcon,
  ChevronRightIcon,
  CrownIcon,
  EditIcon,
  FavoriteIcon,
  GamepadIcon,
  MusicIcon,
  PersonIcon,
  ShieldIcon,
  StarIcon,
  TimerIcon,
  VibrationIcon,
  VolumeIcon,
} from "@/components/icons";
import { applyOtaNow, checkOtaNow, useOtaStatus } from "@/components/OtaUpdater";
import { Sheet } from "@/components/Sheet";
import { TabBar } from "@/components/TabBar";
import { useAccount } from "@/lib/account";
import { canChangeIcon } from "@/lib/app-icon";
import { accountOffered } from "@/lib/ayware";
import { styleOf } from "@/lib/avatar-style";
import { t } from "@/lib/i18n";
import { canNotify, notifyPermission, syncReminders } from "@/lib/notify";
import { usePremium, usePremiumHidden } from "@/lib/premium";
import { REMINDER_HOURS, saveReminders, useReminders, type ReminderSettings } from "@/lib/reminders";
import { GRADES, NAME_MAX, setGrade, setName, totalStars, useAvatar, useGrade, useName, useStarBook, useStyleBook } from "@/lib/profile";
import { setAudio, sounds, useAudio } from "@/lib/sound";
import { useHydrated } from "@/lib/storage";

/**
 * The profile, our own layout (the Kotlin app's content, in the app's shell): the identity card (the chosen character
 * moving, name, grade, stars to spend), the avatar gallery and the sound switches, the name and grade (one row; the
 * grade sheet opens on a tap), the game statistics, each opening its per-game list. Saved on the device as it is
 * changed. The avatars, their workshop and the sounds are the Kotlin app's own (`/profile/avatars`, `lib/sound.ts`).
 */
type Stat = "stars" | "time" | "runs" | "favourite";

export default function ProfilePage() {
  const hydrated = useHydrated();
  const grade = useGrade();
  const savedName = useName();
  const earned = totalStars(useStarBook());
  const avatar = useAvatar();
  const premium = usePremium();
  // Where Premium is hidden (the iPhone, until it is sold there) the Premium row isn't shown.
  const premiumHidden = usePremiumHidden();
  const style = styleOf(useStyleBook(), avatar);
  const stats = useGameStats();
  const audio = useAudio();
  const [open, setOpen] = useState<Stat | null>(null);
  const [editing, setEditing] = useState(false);

  const all = GAMES.map((g) => stats[g.id]);
  const seconds = all.reduce((n, s) => n + s.seconds, 0);
  const runs = all.reduce((n, s) => n + s.runs, 0);
  const favourite = favouriteOf(stats);

  return (
    <main className="world flex h-dvh flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="pt-safe-6 mx-auto max-w-md px-4 pb-8">
          <h1 className="sr-only">{t("profile.title")}</h1>
          <section className="flex items-center gap-5">
            <Link href="/profile/avatars" className="press relative shrink-0 rounded-full" aria-label={t("profile.avatarEdit")}>
              <Avatar id={hydrated ? avatar : null} style={style} size={92} ring={3} animate />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="truncate text-2xl font-black">{(hydrated && savedName) || t("profile.defaultName")}</p>
              <p className="mt-1 text-lg font-bold text-ink-soft">
                {hydrated && grade !== null ? t("grade.label", { grade }) : t("grade.pick")}
              </p>
            </div>
          </section>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="press mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-card font-extrabold"
          >
            <EditIcon size={18} />
            {t("profile.edit")}
          </button>

          {!premiumHidden && (
            <Link href="/premium" className="press mt-4 flex min-h-16 items-center gap-3 rounded-2xl border border-[#fcd34d]/40 bg-card px-3.5 py-2.5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#fcd34d] text-[#4a2c05]">
                <CrownIcon size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{t("profile.premium")}</span>
                <span className="block text-sm text-ink-soft">{hydrated && premium ? t("profile.premiumOn") : t("profile.premiumHint")}</span>
              </span>
              <ChevronRightIcon size={20} className="text-ink-soft" />
            </Link>
          )}

          {hydrated && accountOffered() && <AccountRow />}

          <h2 className="mt-7 mb-2 text-lg font-black">{t("profile.personal")}</h2>
          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <Link href="/profile/avatars" className="press flex min-h-16 items-center gap-3 px-3.5 py-2.5">
              <Avatar id={hydrated ? avatar : null} style={style} size={40} ring={2} />
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{t("profile.gallery")}</span>
                <span className="block text-sm text-ink-soft">{t("profile.galleryHint")}</span>
              </span>
              <ChevronRightIcon size={20} className="text-ink-soft" />
            </Link>
            <Toggle
              icon={<MusicIcon size={22} />}
              label={t("profile.music")}
              on={hydrated && audio.music}
              onChange={() => {
                setAudio({ music: !audio.music });
                if (!audio.music) sounds.unlock();
              }}
              level={{ value: audio.musicVolume, label: t("profile.musicLevel"), onChange: (musicVolume) => setAudio({ musicVolume }) }}
            />
            <Toggle
              icon={<VolumeIcon size={22} />}
              label={t("profile.effects")}
              on={hydrated && audio.effects}
              onChange={() => setAudio({ effects: !audio.effects })}
              level={{
                value: audio.effectsVolume,
                label: t("profile.effectsLevel"),
                onChange: (effectsVolume) => setAudio({ effectsVolume }),
                // A sample at the new level when the finger lifts, as Kotlin's "try the sounds" buttons.
                onRelease: () => sounds.correct(),
              }}
            />
            <Toggle
              icon={<VibrationIcon size={22} />}
              label={t("profile.vibration")}
              on={hydrated && audio.vibration}
              onChange={() => setAudio({ vibration: !audio.vibration })}
            />
            <PhoneRows />
          </div>

          <h2 className="mt-7 text-lg font-black">{t("profile.stats")}</h2>
          <p className="mb-2 text-sm text-ink-soft">{t("profile.statsHint")}</p>
          <div className="grid grid-cols-2 gap-2.5">
            <StatTile icon={<StarIcon size={22} />} tint="#fbbf24" label={t("profile.stat.stars")} value={hydrated ? String(earned) : ""} onClick={() => setOpen("stars")} />
            <StatTile icon={<TimerIcon size={22} />} tint="#38bdf8" label={t("profile.stat.time")} value={hydrated ? duration(seconds) : ""} onClick={() => setOpen("time")} />
            <StatTile icon={<GamepadIcon size={22} />} tint="#34d399" label={t("profile.stat.runs")} value={hydrated ? String(runs) : ""} onClick={() => setOpen("runs")} />
            <StatTile
              icon={<FavoriteIcon size={22} />}
              tint="#f472b6"
              label={t("profile.stat.favourite")}
              value={hydrated ? (favourite ? gameName(favourite) : t("profile.none")) : ""}
              onClick={() => setOpen("favourite")}
            />
          </div>

          {/* About: the app, its version (support asks for it, `landing/copy.ts`), who makes it, the privacy policy
              (Play's Families policy wants it reachable in the app) and the update. */}
          <h2 className="mt-7 mb-2 text-lg font-black">{t("profile.about")}</h2>
          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <div className="px-3.5 py-3">
              <p className="font-extrabold">{t("profile.appName")}</p>
              <p className="text-sm text-ink-soft tabular-nums">
                <VersionText />
              </p>
              <p className="text-sm text-ink-soft">{t("profile.developer")}</p>
            </div>
            <Link href="/privacy" className="press flex min-h-12 items-center gap-3 border-t border-line px-3.5 py-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-tone text-ink-soft">
                <ShieldIcon size={20} />
              </span>
              <span className="flex-1 font-bold">{t("privacy.link")}</span>
              <ChevronRightIcon size={20} className="text-ink-soft" />
            </Link>
            <UpdateRow />
          </div>
        </div>
      </div>
      <TabBar current="/profile" />
      {editing && <EditSheet name={savedName} grade={grade} onClose={() => setEditing(false)} />}
      {open && <StatSheet stat={open} stats={stats} onClose={() => setOpen(null)} />}
    </main>
  );
}

/**
 * The account (`/profile/account`: a grown-up's, or a school pupil's from its card). Shown only where an account can be
 * opened (`lib/ayware.ts`); the e-mail once a grown-up is signed in on this device, "Okul hesabı" for a pupil.
 */
function AccountRow() {
  const { user } = useAccount();
  return (
    <Link href="/profile/account" className="press mt-2.5 flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-2.5">
      <span className="flex size-10 items-center justify-center rounded-xl bg-tone text-ink-soft">
        <PersonIcon size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{t("account.row")}</span>
        <span className="block truncate text-sm text-ink-soft">
          {user?.pupil ? t("account.pupilRow") : (user?.email ?? t("account.rowHint"))}
        </span>
      </span>
      <ChevronRightIcon size={20} className="text-ink-soft" />
    </Link>
  );
}

/**
 * "Sürüm 2.1.8 (45)", as phones write it: in the app the running bundle's (an update changes both), on the web the
 * site's own version.
 */
function VersionText() {
  const ota = useOtaStatus();
  return ota.native
    ? t("profile.versionBuild", { v: ota.version, build: ota.build })
    : t("profile.version", { v: process.env.NEXT_PUBLIC_APP_VERSION ?? "" });
}

/**
 * The over-the-air update under the version (`components/OtaUpdater.tsx`), as Ajanda's Settings: what is going on, one
 * button (check, or put the downloaded one in now) and the log's page. Only in the phone app.
 */
function UpdateRow() {
  const ota = useOtaStatus();
  if (!ota.native) return null;
  const busy = ota.state === "checking" || ota.state === "downloading";
  const said = ota.pendingBuild
    ? t("update.pending")
    : ota.state === "checking"
      ? t("update.checking")
      : ota.state === "downloading"
        ? t("update.downloading")
        : ota.state === "failed"
          ? t("update.failed")
          : ota.state === "upToDate"
            ? t("update.upToDate")
            : null;
  return (
    <div className="border-t border-line px-3.5 py-3">
      {said && <p className={`text-sm font-bold ${ota.state === "failed" ? "text-[#fca5a5]" : ""}`}>{said}</p>}
      <Button kind="quiet" size="md" className={`${said ? "mt-2.5 " : ""}w-full`} disabled={busy} onClick={() => void (ota.pendingBuild ? applyOtaNow() : checkOtaNow())}>
        {ota.pendingBuild ? t("update.applyNow") : t("update.check")}
      </Button>
    </div>
  );
}

/**
 * What only the phone app has, under the sound switches (Kotlin's settings): the day's reminder and its hour
 * (`lib/reminders.ts`), and the launcher icon (`/profile/app-icon`). Nothing on the web.
 */
function PhoneRows() {
  const hydrated = useHydrated();
  const reminders = useReminders();
  const [permission, setPermission] = useState<string | null>(null);
  useEffect(() => {
    if (hydrated && canNotify()) void notifyPermission().then(setPermission);
  }, [hydrated, reminders.on]);
  if (!hydrated || !canNotify()) return null;
  const save = (next: ReminderSettings) => {
    saveReminders(next);
    void syncReminders().then(() => notifyPermission().then(setPermission));
  };
  return (
    <>
      <Toggle icon={<BellIcon size={22} />} label={t("profile.reminders")} on={reminders.on} onChange={() => save({ ...reminders, on: !reminders.on })} />
      {reminders.on && (
        <div className="px-3.5 pb-3 pl-16.5">
          <div role="radiogroup" aria-label={t("profile.reminderHour")} className="flex gap-1.5">
            {REMINDER_HOURS.map((hour) => (
              <button
                key={hour}
                type="button"
                role="radio"
                aria-checked={reminders.hour === hour}
                onClick={() => save({ ...reminders, hour })}
                className={`press min-h-10 flex-1 rounded-xl text-sm font-extrabold tabular-nums ${reminders.hour === hour ? "bg-accent text-accent-ink" : "bg-tone"}`}
              >
                {`${hour}.00`}
              </button>
            ))}
          </div>
          {permission === "denied" && <p className="mt-2 text-sm text-ink-soft">{t("profile.reminderDenied")}</p>}
        </div>
      )}
      {canChangeIcon() && (
        <Link href="/profile/app-icon" className="press flex min-h-14 items-center gap-3 border-t border-line px-3.5 py-2">
          <span className="flex size-10 items-center justify-center text-ink-soft">
            <AppsIcon size={22} />
          </span>
          <span className="flex-1 font-extrabold">{t("profile.appIcon")}</span>
          <ChevronRightIcon size={20} className="text-ink-soft" />
        </Link>
      )}
    </>
  );
}

/** The game played to the end most often; time breaks a tie. None before any game is finished. */
function favouriteOf(stats: Record<GameId, GameStats>): GameId | null {
  let best: GameId | null = null;
  for (const { id } of GAMES) {
    const s = stats[id];
    if (s.runs === 0) continue;
    if (!best || s.runs > stats[best].runs || (s.runs === stats[best].runs && s.seconds > stats[best].seconds)) best = id;
  }
  return best;
}

/** "2 sa 5 dk", "12 dk"; under a minute counts as one once something was played. */
function duration(seconds: number): string {
  const minutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? t("profile.hours", { h: hours, m: minutes % 60 }) : t("profile.minutes", { m: minutes });
}

interface Level {
  value: number;
  label: string;
  onChange: (value: number) => void;
  onRelease?: () => void;
}

/** A switch row; with `level`, its volume slider shows under it while it is on. */
function Toggle({ icon, label, on, onChange, level }: { icon: React.ReactNode; label: string; on: boolean; onChange: () => void; level?: Level }) {
  return (
    <div className="border-t border-line">
      <button type="button" role="switch" aria-checked={on} onClick={onChange} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left">
        <span className="flex size-10 items-center justify-center text-ink-soft">{icon}</span>
        <span className="flex-1 font-extrabold">{label}</span>
        <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-[#22c55e]" : "bg-tone"}`}>
          <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-[left] ${on ? "left-6" : "left-1"}`} />
        </span>
      </button>
      {level && on && (
        <label className="flex items-center gap-3 px-3.5 pb-3 pl-16.5">
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(level.value * 100)}
            aria-label={level.label}
            onChange={(e) => level.onChange(Number(e.target.value) / 100)}
            onPointerUp={level.onRelease}
            onKeyUp={level.onRelease}
            className="level min-w-0 flex-1"
            style={{ "--fill": `${Math.round(level.value * 100)}%` } as React.CSSProperties}
          />
          <span className="w-11 text-right text-sm font-bold text-ink-soft tabular-nums">%{Math.round(level.value * 100)}</span>
        </label>
      )}
    </div>
  );
}

function StatTile({ icon, tint, label, value, onClick }: { icon: React.ReactNode; tint: string; label: string; value: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press flex min-h-28 flex-col items-start rounded-2xl border border-line bg-card p-3.5 text-left">
      <span style={{ color: tint }}>{icon}</span>
      <span className="mt-auto block w-full truncate pt-2 text-xl font-black">{value}</span>
      <span className="block text-sm font-bold text-ink-soft">{label}</span>
    </button>
  );
}

const SHEET_TITLE = {
  stars: "profile.sheet.stars",
  time: "profile.sheet.time",
  runs: "profile.sheet.runs",
  favourite: "profile.sheet.favourite",
} as const;

/** One statistic, game by game, biggest first. Stars list every game against its most; the others only played ones. */
function StatSheet({ stat, stats, onClose }: { stat: Stat; stats: Record<GameId, GameStats>; onClose: () => void }) {
  const key = (id: GameId) => (stat === "stars" ? stats[id].stars : stat === "time" ? stats[id].seconds : stats[id].runs);
  const rows = GAMES.filter((g) => stat === "stars" || key(g.id) > 0).sort((a, b) => key(b.id) - key(a.id));
  const shown = stat === "favourite" ? rows.slice(0, 5) : rows;
  const value = (game: (typeof GAMES)[number]) =>
    stat === "stars"
      ? `${stats[game.id].stars}/${game.levels * 3}`
      : stat === "time"
        ? duration(stats[game.id].seconds)
        : t("profile.times", { n: stats[game.id].runs });
  return (
    <Sheet open onClose={onClose} title={t(SHEET_TITLE[stat])}>
      {shown.length === 0 ? (
        <p className="py-4 text-ink-soft">{t("profile.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {shown.map((game, i) => (
            <li key={game.id} className="flex items-center gap-3">
              {stat === "favourite" && <span className="w-4 text-center font-black text-ink-soft">{i + 1}</span>}
              <GameTile id={game.id} className="size-9 shrink-0 rounded-[9px]" />
              <span className="min-w-0 flex-1 truncate font-bold">{gameName(game.id)}</span>
              <span className="inline-flex shrink-0 items-center gap-1 font-extrabold">
                {stat === "stars" && <StarIcon size={15} filled={stats[game.id].stars > 0} />}
                {value(game)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

/** Name and grade together, from the button under the head; saved with the one button. */
function EditSheet({ name, grade, onClose }: { name: string; grade: number | null; onClose: () => void }) {
  const [draft, setDraft] = useState(name);
  const [chosen, setChosen] = useState(grade);
  const save = () => {
    setName(draft);
    if (chosen !== null) setGrade(chosen);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={t("profile.edit")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-ink-soft">{t("profile.name")}</span>
          <input
            value={draft}
            maxLength={NAME_MAX}
            placeholder={t("profile.defaultName")}
            onChange={(e) => setDraft(e.target.value)}
            className="min-h-12 w-full rounded-2xl border border-line bg-tone px-4 text-lg font-bold outline-none placeholder:text-muted focus:border-white/40"
          />
        </label>
        <p className="mt-5 mb-2 text-sm font-bold text-ink-soft">{t("profile.grade")}</p>
        <div role="radiogroup" aria-label={t("profile.grade")} className="flex justify-between gap-1 rounded-2xl bg-tone p-1">
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={chosen === g}
              aria-label={t("grade.label", { grade: g })}
              onClick={() => setChosen(g)}
              className={`min-h-11 flex-1 rounded-xl border text-lg font-black ${chosen === g ? "border-white/15 bg-chosen text-ink" : "border-transparent text-ink-soft"}`}
            >
              {g}
            </button>
          ))}
        </div>
        <Button type="submit" className="mt-6 w-full">
          {t("profile.save")}
        </Button>
      </form>
    </Sheet>
  );
}
