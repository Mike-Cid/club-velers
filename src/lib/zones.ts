/** The club's rule: the slope in use depends only on where the wind comes from (degrees, clockwise from north). */
export const ZONES = [
  { name: "Xiprers", from: 200, to: 260 },
  { name: "Pedrera", from: 90, to: 155 },
];

export const zoneForDirection = (degrees: number) =>
  ZONES.find(({ from, to }) => degrees >= from && degrees <= to)?.name ?? null;
