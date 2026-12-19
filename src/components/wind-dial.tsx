const TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

type Props = { degrees: number | null; speedLabel: string; label: string; cardinals: Record<string, string> };

/** Rounded so server and browser print the same attribute (float math differs in the last digits). */
const round = (value: number) => Math.round(value * 100) / 100;

/** SVG coordinates of the point at `angle` degrees (clockwise from north) and `radius` from the centre. */
function point(angle: number, radius: number) {
  const r = (angle * Math.PI) / 180;
  return [round(200 + Math.sin(r) * radius), round(200 - Math.cos(r) * radius)];
}

/** Longest ticks on the cardinals, medium every 30°, short every 10°. */
function tickLength(angle: number) {
  if (angle % 90 === 0) return 18;
  if (angle % 30 === 0) return 12;
  return 7;
}

/** Wind rose; the needle points to where the wind comes from. */
export function WindDial({ degrees, speedLabel, label, cardinals }: Props) {
  return (
    <svg className="dial" viewBox="0 0 400 400" role="img" aria-label={label}>
      <circle cx="200" cy="200" r="186" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="200" cy="200" r="150" fill="none" stroke="currentColor" strokeOpacity=".25" />
      <g stroke="currentColor">
        {TICKS.map((angle) => {
          const [x1, y1] = point(angle, 186);
          const [x2, y2] = point(angle, 186 - tickLength(angle));
          return <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={angle % 30 ? 1 : 2} />;
        })}
      </g>
      <g fontWeight="800" fontSize="20" textAnchor="middle" fill="currentColor">
        <text x="200" y="44">{cardinals.N}</text>
        <text x="362" y="207">{cardinals.E}</text>
        <text x="200" y="372">{cardinals.S}</text>
        <text x="38" y="207">{cardinals.W}</text>
        <g fontSize="14" fontWeight="600">
          <text x="320" y="92">{cardinals.NE}</text>
          <text x="320" y="320">{cardinals.SE}</text>
          <text x="80" y="320">{cardinals.SW}</text>
          <text x="80" y="92">{cardinals.NW}</text>
        </g>
      </g>
      {degrees !== null && (
        <g className="needle" style={{ transform: `rotate(${degrees}deg)` }}>
          <path d="M200 22 L214 70 L200 62 L186 70 Z" fill="currentColor" />
          <line x1="200" y1="62" x2="200" y2="150" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 10" />
        </g>
      )}
      <text x="200" y="212" textAnchor="middle" fontWeight="850" fontStretch="70%" fontSize="78" fill="currentColor">{speedLabel}</text>
      <text x="200" y="244" textAnchor="middle" fontWeight="600" fontSize="18" fill="currentColor">m/s</text>
    </svg>
  );
}
