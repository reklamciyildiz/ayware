"use client";

import { TopBar } from "@/components/game/GameParts";
import { t, type MessageKey } from "@/lib/i18n";

/**
 * The privacy policy (`locales/privacy.ts`). Public: Play Console links to https://matematik.speys.site/privacy, the
 * app links to it from Premium and Profile → Uygulama hakkında.
 */
const SECTIONS = Array.from({ length: 11 }, (_, i) => i + 1);

function Body({ text }: { text: string }) {
  return (
    <>
      {text.split("\n\n").map((block, i) =>
        block.startsWith("- ") ? (
          <ul key={i} className="mt-2 flex list-disc flex-col gap-1.5 pl-5">
            {block.split("\n").map((line) => (
              <li key={line}>{line.replace(/^- /, "")}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="mt-2">
            {block.split("\n").map((line, j) => (
              <span key={j} className="block">
                {line}
              </span>
            ))}
          </p>
        ),
      )}
    </>
  );
}

export default function PrivacyPage() {
  return (
    <main className="world min-h-dvh">
      <div className="mx-auto max-w-md px-4 pb-12">
        <TopBar title={t("privacy.title")} back="/profile" />
        <p className="text-sm text-ink-soft">{t("privacy.updated")}</p>
        <div className="leading-relaxed">
          <Body text={t("privacy.intro")} />
        </div>
        {SECTIONS.map((n) => (
          <section key={n} className="mt-6 leading-relaxed">
            <h2 className="text-lg font-black">{t(`privacy.${n}.title` as MessageKey)}</h2>
            <div className="text-ink-soft">
              <Body text={t(`privacy.${n}.body` as MessageKey)} />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
