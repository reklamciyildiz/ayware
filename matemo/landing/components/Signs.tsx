/**
 * The app's own material behind a section: + − × ÷ = big and faint, a little turned, scattered the same way every time
 * for a seed (as on the store images, `store/store-images.html` → `deco`).
 */
export function Signs({ seed, cols = 6, rows = 4 }: { seed: number; cols?: number; rows?: number }) {
  const W = 1200;
  const H = 800;
  let r = seed * 9301 + 49297;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;

  const sign = (t: number, s: number, key: string) => {
    const b = s * 0.22;
    const bar = (y: number) => <rect x={-s / 2} y={y - b / 2} width={s} height={b} rx={b / 2} />;
    const post = <rect x={-b / 2} y={-s / 2} width={b} height={s} rx={b / 2} />;
    if (t === 0)
      return (
        <g key={key}>
          {bar(0)}
          {post}
        </g>
      );
    if (t === 1) return <g key={key}>{bar(0)}</g>;
    if (t === 2)
      return (
        <g key={key} transform="rotate(45)">
          {bar(0)}
          {post}
        </g>
      );
    if (t === 3)
      return (
        <g key={key}>
          {bar(0)}
          <circle cy={-s * 0.34} r={b * 0.7} />
          <circle cy={s * 0.34} r={b * 0.7} />
        </g>
      );
    return (
      <g key={key}>
        {bar(-s * 0.2)}
        {bar(s * 0.2)}
      </g>
    );
  };

  const items = [];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = ((i + 0.2 + rand() * 0.6) * W) / cols;
      const y = ((j + 0.2 + rand() * 0.6) * H) / rows;
      const s = 800 * (0.05 + rand() * 0.05);
      const t = Math.floor(rand() * 5);
      const turn = (rand() - 0.5) * 40;
      items.push(
        <g key={`${i}-${j}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`}>
          {sign(t, s, "s")}
        </g>,
      );
    }
  }

  return (
    <svg className="signs" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="#fff" fillOpacity=".07">
        {items}
      </g>
    </svg>
  );
}
