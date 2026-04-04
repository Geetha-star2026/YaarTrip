"use client";

import { useState, useMemo } from "react";

interface Props {
  windowStart: string; // YYYY-MM-DD
  windowEnd: string;
  initialSelected?: string[]; // YYYY-MM-DD[]
  onSelectionChange: (dates: string[]) => void;
}

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface MonthData {
  year: number;
  month: number;
  monthName: string;
  daysInMonth: number;
  startDay: number;
}

export default function DateCalendar({
  windowStart,
  windowEnd,
  initialSelected = [],
  onSelectionChange,
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(
    new Set(initialSelected)
  );

  const ws = new Date(windowStart + "T00:00:00");
  const we = new Date(windowEnd + "T00:00:00");

  // Generate all months that the window spans
  const months = useMemo(() => {
    const result: MonthData[] = [];
    const startMonth = new Date(ws.getFullYear(), ws.getMonth(), 1);
    const endMonth = new Date(we.getFullYear(), we.getMonth(), 1);

    const current = new Date(startMonth);
    while (current <= endMonth) {
      const y = current.getFullYear();
      const m = current.getMonth();
      result.push({
        year: y,
        month: m,
        monthName: current.toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        }),
        daysInMonth: new Date(y, m + 1, 0).getDate(),
        startDay: new Date(y, m, 1).getDay(),
      });
      current.setMonth(current.getMonth() + 1);
    }

    if (result.length === 0) {
      // Fallback: at least show the start month
      const y = ws.getFullYear();
      const m = ws.getMonth();
      result.push({
        year: y,
        month: m,
        monthName: ws.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
        daysInMonth: new Date(y, m + 1, 0).getDate(),
        startDay: new Date(y, m, 1).getDay(),
      });
    }

    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowStart, windowEnd]);

  function toggleDate(year: number, month: number, day: number) {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const next = new Set(selected);
    if (next.has(dateStr)) {
      next.delete(dateStr);
    } else {
      next.add(dateStr);
    }
    setSelected(next);
    onSelectionChange(Array.from(next).sort());
  }

  function isInWindow(year: number, month: number, day: number): boolean {
    const d = new Date(year, month, day);
    return d >= ws && d <= we;
  }

  function isSelected(year: number, month: number, day: number): boolean {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return selected.has(dateStr);
  }

  const selectedArr = Array.from(selected).sort();
  const selectionLabel =
    selectedArr.length > 0
      ? (() => {
          const first = new Date(selectedArr[0] + "T00:00:00");
          const last = new Date(
            selectedArr[selectedArr.length - 1] + "T00:00:00"
          );
          const fmtOpts: Intl.DateTimeFormatOptions = {
            month: "short",
            day: "numeric",
          };
          return `${first.toLocaleDateString("en-IN", fmtOpts)}–${last.toLocaleDateString("en-IN", fmtOpts)} · ${selectedArr.length} days`;
        })()
      : "Tap dates to select";

  return (
    <div className="space-y-3">
      {/* Month header with window info */}
      <div className="flex items-center justify-between px-0.5">
        <div className="text-[10px] text-yt-text-muted">
          Window:{" "}
          {ws.toLocaleDateString("en-IN", { month: "short", day: "numeric" })}–
          {we.toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
        </div>
      </div>

      {/* Calendar months */}
      {months.map((m) => (
        <div key={`${m.year}-${m.month}`} className="bg-white rounded-card border border-yt-border overflow-hidden">
          {/* Month header */}
          <div className="px-4 py-3 border-b border-yt-border">
            <div className="text-sm font-medium text-yt-text">{m.monthName}</div>
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-px px-3 py-3">
            {/* Day headers */}
            {DAYS.map((d) => (
              <div
                key={d}
                className="text-center text-[10px] font-medium text-yt-text-subtle py-1.5"
              >
                {d}
              </div>
            ))}

            {/* Empty cells for start offset */}
            {Array.from({ length: m.startDay }).map((_, i) => (
              <div key={`e-${i}`} className="aspect-square" />
            ))}

            {/* Day cells */}
            {Array.from({ length: m.daysInMonth }, (_, i) => {
              const day = i + 1;
              const inWindow = isInWindow(m.year, m.month, day);
              const sel = isSelected(m.year, m.month, day);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => inWindow && toggleDate(m.year, m.month, day)}
                  className={`aspect-square rounded-[7px] flex items-center justify-center text-sm min-h-touch transition-colors ${
                    sel
                      ? "bg-yt-purple text-white font-medium"
                      : inWindow
                        ? "bg-yt-purple-light text-yt-purple hover:bg-yt-purple/20"
                        : "text-yt-text-subtle"
                  } ${!inWindow ? "pointer-events-none" : "cursor-pointer active:scale-95"}`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {/* Legend */}
      <div className="flex gap-4 px-0.5">
        <div className="flex items-center gap-1.5 text-[10px] text-yt-text-muted">
          <div className="w-3 h-3 rounded bg-yt-purple" />
          Your pick
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-yt-text-muted">
          <div className="w-3 h-3 rounded bg-yt-purple-light border border-yt-purple/20" />
          Window
        </div>
      </div>

      {/* Selection summary */}
      <div className="bg-yt-purple-light rounded-card border border-yt-purple/15 px-4 py-3">
        <div className="text-[10px] font-medium text-yt-purple-dark mb-0.5">
          Your selection
        </div>
        <div className="text-base font-medium text-yt-purple">
          {selectionLabel}
        </div>
      </div>
    </div>
  );
}
