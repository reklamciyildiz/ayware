/**
 * A value of the forest as a book writes it: a fraction stacked (numerator over a bar over the denominator), a mixed
 * number with its whole part beside; anything else (12,5, 2⁻³, 3 < √12 < 4) as it is.
 */
export function Num({ v, className = "" }: { v: string; className?: string }) {
  const m = /^(−?)(?:(\d+) )?(\d+)\/(\d+)$/.exec(v);
  if (!m) return <span className={`whitespace-nowrap ${className}`}>{v}</span>;
  const [, sign, whole, top, bottom] = m;
  return (
    <span className={`inline-flex items-center gap-[0.15em] whitespace-nowrap ${className}`} aria-label={v}>
      {sign && <span>{sign}</span>}
      {whole && <span>{whole}</span>}
      <span className="inline-flex flex-col items-center text-[0.68em] leading-[1.05]" aria-hidden>
        <span>{top}</span>
        <span className="my-[0.08em] h-[0.12em] min-h-0.5 w-full rounded-full bg-current" />
        <span>{bottom}</span>
      </span>
    </span>
  );
}

/**
 * Text with the forest's values in it: every fraction and mixed number inside is stacked (a = b + c, 3/4 + 1/4 = 1),
 * and a missing exponent (`3^□`) is a small raised box.
 */
export function NumText({ text, className = "" }: { text: string; className?: string }) {
  const parts = text.split(/((?:−?\d+ )?\d+\/\d+|\^□)/g);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        i % 2 === 0 ? (
          p
        ) : p === "^□" ? (
          <span key={i} className="relative top-[-0.55em] ml-[0.06em] inline-block size-[0.62em] rounded-[0.12em] border-[0.09em] border-current align-baseline" aria-label="□" />
        ) : (
          <Num key={i} v={p} className="align-middle" />
        ),
      )}
    </span>
  );
}
