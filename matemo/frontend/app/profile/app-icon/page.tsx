"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TopBar } from "@/components/game/GameParts";
import { CheckIcon, CrownIcon } from "@/components/icons";
import { APP_ICONS, canChangeIcon, currentIcon, setIcon, type AppIcon } from "@/lib/app-icon";
import { t, type MessageKey } from "@/lib/i18n";
import { iconNeedsPremium, usePremium } from "@/lib/premium";
import { useHydrated } from "@/lib/storage";

/**
 * The launcher icon (Kotlin's IconSelectorActivity): its four icons, the robot and space ones with Premium; the icon
 * already on stays even without it. A tap changes it at once. On the web there is no launcher: the page says so.
 */
export default function AppIconPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const premium = usePremium();
  const native = hydrated && canChangeIcon();
  const [current, setCurrent] = useState<AppIcon | null>(null);
  const [result, setResult] = useState<"done" | "failed" | null>(null);

  useEffect(() => {
    if (native) void currentIcon().then(setCurrent);
  }, [native]);

  const pick = async (icon: AppIcon) => {
    if (!native || icon === current) return;
    if (iconNeedsPremium(icon) && !premium) {
      router.push("/premium");
      return;
    }
    const ok = await setIcon(icon);
    setResult(ok ? "done" : "failed");
    if (ok) setCurrent(icon);
  };

  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-10">
        <TopBar title={t("appIcon.title")} back="/profile" />
        {hydrated && !native && <p className="mb-4 text-center font-bold text-ink-soft">{t("appIcon.phoneOnly")}</p>}
        <ul role="radiogroup" aria-label={t("appIcon.title")} className="grid grid-cols-2 gap-3">
          {APP_ICONS.map((icon) => {
            const chosen = icon === current;
            const locked = hydrated && iconNeedsPremium(icon) && !premium && !chosen;
            return (
              <li key={icon}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  disabled={!native}
                  onClick={() => void pick(icon)}
                  className={`press flex w-full flex-col items-center gap-2 rounded-2xl border-2 p-4 ${chosen ? "border-gold bg-chosen" : "border-line bg-card"}`}
                >
                  <span className="relative">
                    <IconPicture icon={icon} />
                    {chosen && (
                      <span className="absolute -right-1.5 -bottom-1.5 flex size-7 items-center justify-center rounded-full bg-gold text-[#4a2c05]">
                        <CheckIcon size={18} />
                      </span>
                    )}
                    {locked && (
                      <span className="absolute -right-1.5 -bottom-1.5 flex size-7 items-center justify-center rounded-full bg-[#fcd34d] text-[#4a2c05]">
                        <CrownIcon size={16} />
                        <span className="sr-only">{t("premium.locked")}</span>
                      </span>
                    )}
                  </span>
                  <span className="text-center font-extrabold leading-tight">{t(`appIcon.${icon}` as MessageKey)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {result && <p className="mt-4 text-center font-bold text-ink-soft">{t(`appIcon.${result}` as MessageKey)}</p>}
      </div>
    </main>
  );
}

/** The icon as a launcher shows it: the adaptive icon's middle, in the rounded square Android draws. */
function IconPicture({ icon }: { icon: AppIcon }) {
  const shape = "block size-20 overflow-hidden rounded-[22px]";
  if (icon === "brand")
    return (
      <span className={`${shape} bg-[#0E1E36]`}>
        {/* The picture fills the middle 72 of the 108 canvas, which is what the launcher shows. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/app-icons/brand-mark.webp" alt="" className="block size-full object-cover" />
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/app-icons/${icon}.svg`} alt="" className={shape} />
  );
}
