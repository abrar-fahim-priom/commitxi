const dayMs = 86400000;
export function form(calendar: [string, number][]) {
  const days = [...new Map(calendar)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({
      date,
      count,
      day: Date.parse(date + "T00:00:00Z") / dayMs,
    }))
    .filter((d) => Number.isFinite(d.day));
  if (!days.length) return null;
  const end = days[days.length - 1].day;
  const weekday = Array<number>(7).fill(0);
  let current = 0,
    longest = 0,
    total = 0,
    active = 0,
    peak = days[0],
    recent = 0,
    before = 0;
  const weeks = new Map<number, number>();
  for (const [i, d] of days.entries()) {
    const dow = new Date(d.day * dayMs).getUTCDay();
    weekday[dow] += d.count;
    const monday = d.day - ((dow + 6) % 7);
    weeks.set(monday, (weeks.get(monday) || 0) + d.count);
    total += d.count;
    if (d.count > 0) active++;
    current =
      d.count > 0 ? (d.day === days[i - 1]?.day + 1 ? current + 1 : 1) : 0;
    longest = Math.max(longest, current);
    if (d.count > peak.count) peak = d;
    if (end - d.day < 28) recent += d.count;
    else if (end - d.day < 56) before += d.count;
  }
  const labels = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  return {
    total,
    active,
    longest,
    peak,
    weekday,
    labels,
    day: labels[weekday.indexOf(Math.max(...weekday))],
    recent,
    before,
    complete: days.filter((d) => end - d.day < 56).length === 56,
    mean: active ? total / active : 0,
    weeks: [...weeks].map(([day, value]) => ({
      label: new Date(day * dayMs).toLocaleDateString("en-GB", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }),
      value,
    })),
  };
}
