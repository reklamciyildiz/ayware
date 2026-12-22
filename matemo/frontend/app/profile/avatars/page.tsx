"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { avatarLine, avatarName, CharacterStage } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { Segmented, TopBar } from "@/components/game/GameParts";
import { CheckIcon, CloseIcon, CrownIcon, LockIcon, StarFilledIcon } from "@/components/icons";
import { Dialog, Popup } from "@/components/Sheet";
import { ACCESSORIES, EFFECTS, LOOKS, PLAIN, styleOf, type AvatarStyle } from "@/lib/avatar-style";
import { AVATARS, balance, owns, priceOf } from "@/lib/avatars";
import { t, type MessageKey } from "@/lib/i18n";
import { buyAvatar, recordPreview, saveStyle, setAvatar, totalStars, useAvatar, useStarBook, useStyleBook, useWallet } from "@/lib/profile";
import { avatarNeedsPremium, premiumPath, usePremium, usePremiumHidden } from "@/lib/premium";
import { sounds } from "@/lib/sound";
import { useHydrated } from "@/lib/storage";

/**
 * The avatar store: the Kotlin app's Avatar 3.0 (characters, looks, accessories, effects, badges, buying with stars) in
 * the app's own look, the profile's world and cards. The character being looked at on top, the filter, the cards; a
 * card opens the workshop, and buying goes through its own question, so a stray tap never spends a star.
 */
type Filter = "all" | "mine" | "locked";
const cost = (id: number) => priceOf(id) ?? 0;
const FILTERS = ["all", "mine", "locked"] as const;

export default function AvatarStorePage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const wallet = useWallet();
  const equipped = useAvatar();
  const styles = useStyleBook();
  const stars = balance(wallet, totalStars(useStarBook()));
  const premium = usePremium();
  // Characters 7-15 need Premium as well as their stars (as in Kotlin).
  const premiumOnly = (id: number) => hydrated && !premium && avatarNeedsPremium(id) && !owns(wallet, id);
  // Where Premium is hidden (the iPhone) those characters aren't in the store at all.
  const hidden = usePremiumHidden();
  const offered = AVATARS.filter(({ id }) => !(hidden && premiumOnly(id)));
  const [filter, setFilter] = useState<Filter>("all");
  const [preview, setPreview] = useState<number | null>(null);
  const [detail, setDetail] = useState<number | null>(null);
  const [ask, setAsk] = useState<{ kind: "need" | "confirm"; id: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  const shown = offered.filter(({ id }) => (filter === "all" ? true : filter === "mine" ? owns(wallet, id) : !owns(wallet, id)));
  const heroId = preview ?? equipped;
  const open = (id: number) => {
    setPreview(id);
    setDetail(id);
  };
  const unlock = (id: number) => {
    setDetail(null);
    if (premiumOnly(id)) {
      router.push(premiumPath("/profile/avatars"));
      return;
    }
    setAsk({ kind: stars < cost(id) ? "need" : "confirm", id });
  };
  const equip = (id: number) => {
    setAvatar(id);
    setToast(t("avatar.chosen", { name: avatarName(id) }));
  };

  return (
    <main className="world min-h-dvh">
      <div className="pb-safe-6 mx-auto max-w-md px-4">
        <TopBar
          title={t("avatar.title")}
          back="/profile"
          right={
            <span className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-card px-3 font-extrabold" aria-label={t("home.stars", { n: stars })}>
              <span className="text-gold">
                <StarFilledIcon size={20} />
              </span>
              {hydrated ? stars : ""}
            </span>
          }
        />

        {hydrated && (
          <Hero
            id={heroId}
            style={styleOf(styles, heroId)}
            on={owns(wallet, heroId) && heroId === equipped}
            mine={owns(wallet, heroId)}
            unlocked={AVATARS.filter((a) => owns(wallet, a.id)).length}
            of={offered.length}
            premiumOnly={premiumOnly(heroId)}
            onAction={() => (owns(wallet, heroId) ? equip(heroId) : unlock(heroId))}
            onOpen={() => open(heroId)}
          />
        )}

        <div className="mt-5">
          <Segmented label={t("avatar.filter.label")} options={FILTERS} value={filter} onChange={setFilter} name={(f) => t(`avatar.filter.${f}` as MessageKey)} />
        </div>

        <ul className="mt-3 grid grid-cols-3 gap-2.5">
          {shown.map(({ id, price }) => (
            <li key={id}>
              <Card
                id={id}
                price={price}
                style={styleOf(styles, id)}
                on={hydrated && id === equipped}
                mine={hydrated && owns(wallet, id)}
                premiumOnly={premiumOnly(id)}
                onClick={() => open(id)}
              />
            </li>
          ))}
        </ul>
        {hydrated && shown.length === 0 && <p className="py-6 text-center text-ink-soft">{t("avatar.empty")}</p>}
      </div>

      {detail !== null && (
        <Workshop
          id={detail}
          equipped={equipped}
          stars={stars}
          mine={owns(wallet, detail)}
          saved={styleOf(styles, detail)}
          onClose={() => setDetail(null)}
          premiumOnly={premiumOnly(detail)}
          onUnlock={() => unlock(detail)}
          onEquip={() => equip(detail)}
        />
      )}

      <Dialog
        open={ask?.kind === "need"}
        title={t("avatar.need.title")}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button
              onClick={() => {
                setAsk(null);
                router.push("/games");
              }}
            >
              {t("avatar.need.play")}
            </Button>
            <Button kind="quiet" onClick={() => setAsk(null)}>
              {t("avatar.later")}
            </Button>
          </>
        }
      >
        {ask && <Price id={ask.id} stars={stars} text={t("avatar.need.more", { n: Math.max(0, cost(ask.id) - stars) })} />}
      </Dialog>

      <Dialog
        open={ask?.kind === "confirm"}
        title={t("avatar.confirm.title")}
        onClose={() => setAsk(null)}
        actions={
          <>
            <Button
              onClick={() => {
                if (!ask) return;
                const id = ask.id;
                setAsk(null);
                if (buyAvatar(id)) {
                  sounds.coin();
                  setPreview(id);
                  setToast(t("avatar.unlocked", { name: avatarName(id) }));
                }
              }}
            >
              {ask ? t("avatar.confirm.ok", { n: cost(ask.id) }) : ""}
            </Button>
            <Button kind="quiet" onClick={() => setAsk(null)}>
              {t("avatar.cancel")}
            </Button>
          </>
        }
      >
        {ask && <Price id={ask.id} stars={stars} text={t("avatar.confirm.note", { n: stars - cost(ask.id) })} />}
      </Dialog>

      {toast && (
        <p role="status" className="anim-fade pb-safe-6 pointer-events-none fixed inset-x-0 bottom-0 z-60 flex justify-center px-6">
          <span className="rounded-2xl border border-line bg-card px-4 py-2.5 font-bold shadow-lg">{toast}</span>
        </p>
      )}
    </main>
  );
}

/** The character being looked at: moving, its name and line, and the one thing to do with it. */
function Hero({
  id,
  style,
  on,
  mine,
  unlocked,
  of,
  premiumOnly,
  onAction,
  onOpen,
}: {
  id: number;
  style: AvatarStyle;
  on: boolean;
  mine: boolean;
  unlocked: number;
  /** The characters in the store here (all of them, or without Premium's where it is hidden). */
  of: number;
  /** Needs Premium before its stars: the button opens Premium. */
  premiumOnly: boolean;
  onAction: () => void;
  onOpen: () => void;
}) {
  const price = cost(id);
  return (
    <section className="mt-2 rounded-3xl border-2 border-[#ffd47b] bg-[#12476d] p-4">
      <div className="flex items-center gap-4">
        <button type="button" onClick={onOpen} className="press shrink-0 rounded-full" aria-label={t("avatar.workshop")}>
          <CharacterStage id={id} style={mine ? style : PLAIN} size={104} ring={on ? "#ffd700" : undefined} animate />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[#ffd47b]">{t("avatar.collection", { n: unlocked, of })}</p>
          <h2 className="mt-0.5 line-clamp-2 text-xl leading-tight font-black">{avatarName(id)}</h2>
          <p className="mt-1 line-clamp-3 text-sm text-ink-soft">{avatarLine(id) || t("avatar.heroFallback")}</p>
        </div>
      </div>
      <Button kind={on ? "quiet" : "main"} disabled={on} onClick={onAction} className="mt-4 w-full">
        {on ? (
          <>
            <CheckIcon size={20} />
            {t("avatar.inUse")}
          </>
        ) : mine ? (
          t("avatar.choose")
        ) : premiumOnly ? (
          <>
            <CrownIcon size={20} />
            {t("premium.unlock")}
          </>
        ) : price === 0 ? (
          t("avatar.freeOpen")
        ) : (
          <>
            <StarFilledIcon size={20} />
            {t("avatar.openFor", { n: price })}
          </>
        )}
      </Button>
    </section>
  );
}

/** A still character, its name and its state; the worn one with the gold line. */
function Card({
  id,
  price,
  style,
  on,
  mine,
  premiumOnly,
  onClick,
}: {
  id: number;
  price: number;
  style: AvatarStyle;
  on: boolean;
  mine: boolean;
  premiumOnly: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`press flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border-2 px-1.5 pt-3 pb-2.5 ${on ? "border-gold bg-chosen" : "border-line bg-card"}`}
    >
      <span className="relative">
        <CharacterStage id={id} style={mine ? style : PLAIN} size={72} />
        {!mine && (
          <span
            className={`absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full border-2 ${premiumOnly ? "border-[#fcd34d]/60 bg-[#0d2b4f] text-[#fcd34d]" : "border-line bg-tone text-ink-soft"}`}
          >
            {premiumOnly ? <CrownIcon size={14} /> : <LockIcon size={14} />}
          </span>
        )}
      </span>
      <span className="line-clamp-2 min-h-[2.5em] text-center text-sm leading-tight font-extrabold">{avatarName(id)}</span>
      <span className={`inline-flex items-center gap-0.5 text-xs font-bold ${mine && !on ? "text-ink-soft" : "text-gold"}`}>
        {on ? (
          t("avatar.card.on")
        ) : mine ? (
          t("avatar.card.open")
        ) : price === 0 ? (
          t("avatar.freeOpen")
        ) : (
          <>
            <StarFilledIcon size={13} />
            {price}
          </>
        )}
      </span>
    </button>
  );
}

/** The price against what the child has, for the two questions. */
function Price({ id, stars, text }: { id: number; stars: number; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 pt-2 text-center">
      <CharacterStage id={id} size={112} animate />
      <p className="text-lg font-black text-ink">{avatarName(id)}</p>
      <div className="grid w-full grid-cols-2 gap-2">
        <span className="rounded-2xl bg-tone py-2.5">
          <span className="block text-xs font-bold">{t("avatar.need.have")}</span>
          <span className="inline-flex items-center gap-1 text-xl font-black text-ink">
            <StarFilledIcon size={18} />
            {stars}
          </span>
        </span>
        <span className="rounded-2xl bg-tone py-2.5">
          <span className="block text-xs font-bold">{t("avatar.need.want")}</span>
          <span className="inline-flex items-center gap-1 text-xl font-black text-gold">
            <StarFilledIcon size={18} />
            {cost(id)}
          </span>
        </span>
      </div>
      <p className="text-sm">{text}</p>
    </div>
  );
}

const lookName = (id: number, look: number) => t(`avatar.${id}.look.${look}` as MessageKey);
const TABS = ["looks", "accessories", "effects", "badges"] as const;

/** Preview any look, accessory or effect; keep them once the character is owned. */
function Workshop({
  id,
  equipped,
  stars,
  mine,
  saved,
  onClose,
  onUnlock,
  onEquip,
  premiumOnly,
}: {
  id: number;
  equipped: number;
  stars: number;
  mine: boolean;
  saved: AvatarStyle;
  onClose: () => void;
  onUnlock: () => void;
  onEquip: () => void;
  premiumOnly: boolean;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("looks");
  const [look, setLook] = useState(saved.look);
  const [accessory, setAccessory] = useState(saved.accessory);
  const [effect, setEffect] = useState(saved.effect);
  const [lottieExplorer, setLottieExplorer] = useState(false);
  const price = cost(id);
  const tried = new Set([...saved.previews, 0, look]).size;
  const lookChanged = mine && saved.look !== look;

  useEffect(() => recordPreview(id, 0), [id]);

  const badges: [string, string, boolean][] = [
    [t("avatar.badge.visit"), t("avatar.badge.visitHint"), true],
    [t("avatar.badge.style"), t("avatar.badge.styleHint", { n: Math.min(2, tried) }), tried >= 2],
    [t("avatar.badge.owner"), t("avatar.badge.ownerHint"), mine],
    [t("avatar.badge.galaxy"), id === 6 ? t("avatar.badge.galaxyHintExplorer") : t("avatar.badge.galaxyHint"), mine && saved.look === 2],
  ];

  return (
    <Popup label={avatarName(id)} onClose={onClose} className="rounded-3xl border border-line bg-[#0a2540] text-ink">
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-xl leading-tight font-black">{avatarName(id)}</h2>
            <p className={`mt-0.5 text-sm font-bold ${mine ? "text-ink-soft" : "text-gold"}`}>
              {mine ? t("avatar.state.mine") : t("avatar.state.locked")}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("avatar.close")} className="press -mt-1 -mr-1 flex size-11 items-center justify-center rounded-xl text-ink-soft">
            <CloseIcon size={22} />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <CharacterStage id={id} style={{ look, accessory, effect }} size={id === 6 ? 180 : 148} animate lottieExplorer={lottieExplorer} />
          {id === 6 && (
            <button type="button" onClick={() => setLottieExplorer((v) => !v)} className="press min-h-10 rounded-xl bg-tone px-3.5 text-sm font-bold text-ink-soft">
              {lottieExplorer ? t("avatar.explorerArt") : t("avatar.explorerLottie")}
            </button>
          )}
        </div>

        <div role="tablist" className="flex rounded-2xl bg-card p-1">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              onClick={() => setTab(name)}
              className={`min-h-11 flex-1 rounded-xl border px-1 text-sm font-bold ${tab === name ? "border-white/15 bg-chosen text-ink" : "border-transparent text-ink-soft"}`}
            >
              {t(`avatar.tab.${name}` as MessageKey)}
            </button>
          ))}
        </div>

        {tab === "looks" && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {LOOKS.map((l) => {
                const active = look === l;
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setLook(l);
                      recordPreview(id, l);
                    }}
                    className={`press flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2 ${active ? "border-gold bg-chosen" : "border-line bg-card"}`}
                  >
                    <CharacterStage id={id} style={{ look: l, accessory, effect }} size={68} />
                    <span className="line-clamp-2 text-center text-xs leading-tight font-bold">{lookName(id, l)}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-ink-soft">{id === 6 ? t("avatar.look.noteExplorer") : t("avatar.look.note")}</p>
          </>
        )}
        {tab === "accessories" && (
          <Choices
            names={ACCESSORIES.map((a) => t(`avatar.accessory.${a}` as MessageKey))}
            selected={accessory}
            mine={mine}
            onSelect={(v) => {
              setAccessory(v);
              saveStyle(id, { accessory: v });
            }}
          />
        )}
        {tab === "effects" && (
          <Choices
            names={EFFECTS.map((e) => t(`avatar.effect.${e}` as MessageKey))}
            selected={effect}
            mine={mine}
            onSelect={(v) => {
              setEffect(v);
              saveStyle(id, { effect: v });
            }}
          />
        )}
        {tab === "badges" && (
          <ul className="overflow-hidden rounded-2xl border border-line bg-card">
            {badges.map(([name, hint, done]) => (
              <li key={name} className="flex items-center gap-3 border-t border-line px-3.5 py-3 first:border-t-0">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${done ? "bg-[#22c55e] text-white" : "bg-tone text-ink-soft"}`}>
                  {done ? <CheckIcon size={18} /> : <LockIcon size={16} />}
                </span>
                <span className="min-w-0">
                  <span className="block font-extrabold">{name}</span>
                  <span className="block text-sm text-ink-soft">{hint}</span>
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2.5">
          {!mine && premiumOnly ? (
            <Button onClick={onUnlock}>
              <CrownIcon size={20} />
              {t("premium.unlock")}
            </Button>
          ) : !mine ? (
            <Button onClick={onUnlock}>
              <StarFilledIcon size={20} />
              {price === 0 ? t("avatar.freeOpen") : t("avatar.openFor", { n: price })}
              <span className="font-semibold opacity-80">· {t("avatar.have", { n: stars })}</span>
            </Button>
          ) : (
            <>
              {lookChanged && <Button onClick={() => saveStyle(id, { look })}>{t("avatar.action.useLook")}</Button>}
              {equipped !== id && (
                <Button kind={lookChanged ? "quiet" : "main"} onClick={onEquip}>
                  {t("avatar.action.use")}
                </Button>
              )}
              <Button kind="quiet" onClick={onClose}>
                {t("avatar.done")}
              </Button>
            </>
          )}
        </div>
      </div>
    </Popup>
  );
}

/** One option per row, the chosen one ticked; saved at once when the character is owned. */
function Choices({ names, selected, mine, onSelect }: { names: string[]; selected: number; mine: boolean; onSelect: (v: number) => void }) {
  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-line bg-card">
        {names.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={selected === i}
            onClick={() => onSelect(i)}
            className={`flex min-h-13 w-full items-center gap-3 border-t border-line px-3.5 text-left font-bold first:border-t-0 ${selected === i ? "bg-chosen" : ""}`}
          >
            <span className="flex-1">{name}</span>
            {selected === i && (
              <span className="text-gold">
                <CheckIcon size={20} />
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-soft">{mine ? t("avatar.free.saved") : t("avatar.free.preview")}</p>
    </div>
  );
}
