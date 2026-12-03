// Canonical units: psi, kg for metals and yd³ for concrete.
export function units(mode, metric) {
  const metal = mode === "metals";
  return {
    stress: metric ? 0.006894757293168 : 1,
    amount: metal
      ? metric
        ? 1
        : 2.2046226218487757
      : metric
        ? 0.764554857984
        : 1,
    label: metal ? (metric ? "kg" : "lb") : metric ? "m³" : "yd³",
    pressure: metric ? "MPa" : "psi",
  };
}
