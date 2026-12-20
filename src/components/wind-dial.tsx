import { ZONES } from "@/lib/zones";
import type { WindAverages } from "@/lib/wind-history";

const TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

type Props = { degrees: number | null; averages?: WindAverages; speedLabel: string; label: string; cardinals: Record<string, string> };

/** Small inward arrows just outside the ring, one per average, stacked so that equal directions stay readable. */
const AVERAGE_MARKERS = [
  { key: "last3", path: "M200 11 L208 -3 L192 -3 Z" },
  { key: "last6", path: "M200 -5 L208 -19 L192 -19 Z" },
] as const;

/** Rounded so server and browser print the same attribute (float math differs in the last digits). */
const round = (value: number) => Math.round(value * 100) / 100;

/** SVG coordinates of the point at `angle` degrees (clockwise from north) and `radius` from the centre. */
function point(angle: number, radius: number) {
  const r = (angle * Math.PI) / 180;
  return [round(200 + Math.sin(r) * radius), round(200 - Math.cos(r) * radius)];
}

/** Pie slice from the centre to the outer ring, covering the directions from `from` to `to`. */
function sector(from: number, to: number) {
  const [x1, y1] = point(from, 186);
  const [x2, y2] = point(to, 186);
  return `M200 200 L${x1} ${y1} A186 186 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
}

/** How close (degrees) the needle's line may come to a site name before the name moves, and how far it moves. */
const LABEL_CLEARANCE = 18;
const LABEL_SHIFT = 20;

/** Angle of a site name: the middle of its sector, or moved aside within it when the needle's line would cross it. */
function labelAngle(from: number, to: number, needle: number | null) {
  const middle = (from + to) / 2;
  if (needle === null) return middle;
  const offset = ((needle - middle + 540) % 360) - 180; // signed, -180..180
  if (Math.abs(offset) >= LABEL_CLEARANCE) return middle;
  return offset > 0 ? middle - LABEL_SHIFT : middle + LABEL_SHIFT;
}

/** Longest ticks on the cardinals, medium every 30°, short every 10°. */
function tickLength(angle: number) {
  if (angle % 90 === 0) return 18;
  if (angle % 30 === 0) return 12;
  return 7;
}

/** Wind rose; the needle points to where the wind comes from, over the shaded sectors where the club flies.
 * The small coloured arrows outside the ring mark the 30-minute and 1-hour averages. */
export function WindDial({ degrees, averages, speedLabel, label, cardinals }: Props) {
  return (
    <svg className="dial" viewBox="-24 -24 448 448" role="img" aria-label={label}>
      <g fill="currentColor">
        {ZONES.map(({ name, from, to }) => {
          const [x, y] = point(labelAngle(from, to, degrees), 122);
          return (
            <g key={name}>
              <path d={sector(from, to)} fillOpacity=".14" />
              <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fillOpacity=".7">{name}</text>
            </g>
          );
        })}
      </g>
      <circle cx="200" cy="200" r="186" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="200" cy="200" r="138" fill="none" stroke="currentColor" strokeOpacity=".25" />
      <g stroke="currentColor">
        {TICKS.map((angle) => {
          const [x1, y1] = point(angle, 186);
          const [x2, y2] = point(angle, 186 - tickLength(angle));
          return <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={angle % 30 ? 1 : 2} />;
        })}
      </g>
      <g fontWeight="800" fontSize="20" textAnchor="middle" fill="currentColor">
        {/* Between the cardinal ticks and the inner circle, clear of both. */}
        <text x="200" y="51">{cardinals.N}</text>
        <text x="354" y="207">{cardinals.E}</text>
        <text x="200" y="363">{cardinals.S}</text>
        <text x="46" y="207">{cardinals.W}</text>
        <g fontSize="14" fontWeight="600">
          <text x="320" y="92">{cardinals.NE}</text>
          <text x="320" y="320">{cardinals.SE}</text>
          <text x="80" y="320">{cardinals.SW}</text>
          <text x="80" y="92">{cardinals.NW}</text>
        </g>
      </g>
      {AVERAGE_MARKERS.map(({ key, path }) => {
        const average = averages?.[key];
        return average && (
          <g key={key} className={`needle avg-${key}`} style={{ transform: `rotate(${average.degrees}deg)` }}>
            <path d={path} fill="currentColor" />
          </g>
        );
      })}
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
