import type { DateSubmission } from "@/types/database";

export interface OverlapWindow {
  start: string; // YYYY-MM-DD
  end: string;
  memberIds: string[];
  headcount: number;
  days: number;
}

function dateToKey(d: Date): string {
  return d.toISOString().split("T")[0];
}

function isNextDay(a: string, b: string): boolean {
  const da = new Date(a + "T00:00:00");
  const db = new Date(b + "T00:00:00");
  return db.getTime() - da.getTime() === 86400000;
}

function buildDayMap(
  submissions: DateSubmission[]
): Map<string, Set<string>> {
  const dayMap = new Map<string, Set<string>>();

  for (const sub of submissions) {
    const end = new Date(sub.available_end + "T00:00:00");
    for (
      const current = new Date(sub.available_start + "T00:00:00");
      current <= end;
      current.setDate(current.getDate() + 1)
    ) {
      const key = dateToKey(current);
      if (!dayMap.has(key)) dayMap.set(key, new Set());
      dayMap.get(key)!.add(sub.member_id);
    }
  }

  return dayMap;
}

function suppressSubsetWindows(sorted: OverlapWindow[]): OverlapWindow[] {
  const kept: OverlapWindow[] = [];
  for (const w of sorted) {
    const isSubset = kept.some(
      (k) => k.headcount >= w.headcount && k.start <= w.start && k.end >= w.end
    );
    if (!isSubset) kept.push(w);
  }
  return kept;
}

export function computeOverlaps(
  submissions: DateSubmission[],
  minDays: number = 2
): OverlapWindow[] {
  if (submissions.length === 0) return [];

  const dayMap = buildDayMap(submissions);
  const sortedDays = Array.from(dayMap.keys()).sort();

  if (sortedDays.length === 0) return [];

  const windows: OverlapWindow[] = [];

  for (let i = 0; i < sortedDays.length; i++) {
    let currentMembers = new Set(dayMap.get(sortedDays[i])!);

    for (let j = i; j < sortedDays.length; j++) {
      // Check days are contiguous
      if (j > i && !isNextDay(sortedDays[j - 1], sortedDays[j])) break;

      // Intersect with this day's available members
      const dayMembers = dayMap.get(sortedDays[j])!;
      currentMembers = new Set(
        Array.from(currentMembers).filter((m) => dayMembers.has(m))
      );

      if (currentMembers.size < 1) break;

      const duration = j - i + 1;
      if (duration >= minDays) {
        windows.push({
          start: sortedDays[i],
          end: sortedDays[j],
          memberIds: Array.from(currentMembers),
          headcount: currentMembers.size,
          days: duration,
        });
      }
    }
  }

  // Deduplicate: for windows with same start+end, keep only the one (they're identical)
  // Then keep top windows by headcount, breaking ties by duration
  const unique = new Map<string, OverlapWindow>();
  for (const w of windows) {
    const key = `${w.start}_${w.end}`;
    if (!unique.has(key) || unique.get(key)!.headcount < w.headcount) {
      unique.set(key, w);
    }
  }

  const sorted = Array.from(unique.values()).sort((a, b) => {
    if (b.headcount !== a.headcount) return b.headcount - a.headcount;
    return b.days - a.days;
  });

  // Remove subset windows, return top 5 distinct windows
  return suppressSubsetWindows(sorted).slice(0, 5);
}

export function formatDateRange(start: string, end: string): string {
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  const sMonth = s.toLocaleDateString("en-IN", { month: "short" });
  const eMonth = e.toLocaleDateString("en-IN", { month: "short" });

  if (sMonth === eMonth) {
    return `${sMonth} ${s.getDate()}–${e.getDate()}`;
  }
  return `${sMonth} ${s.getDate()} – ${eMonth} ${e.getDate()}`;
}
