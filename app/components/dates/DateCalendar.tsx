"use client";

import { useState, useMemo } from "react";

interface Props {
  windowStart: string; // YYYY-MM-DD — in availability mode, the selectable window; in range mode, the visible span lower bound
  windowEnd: string;
  initialSelected?: string[];
  onSelectionChange: (dates: string[]) => void;
  mode?: "availability" | "range";
  minDate?: string; // YYYY-MM-DD — earliest tappable date (range mode usually sets this to today)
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
  mode = "availability",
  minDate,
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(
    new Set(initialSelected)
  );

  const ws = new Date(windowStart + "T00:00:00");
  const we = new Date(windowEnd + "T00:00:00");
  const md = minDate ? new Date(minDate + "T00:00:00") : null;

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

    if (mode === "range") {
      const current = Array.from(selected).sort();
      let next: string[];

      if (current.length === 0 || current.length === 2) {
        next = [dateStr];
      } else {
        const first = current[0];
        if (dateStr === first) {
          next = [dateStr];
        } else if (dateStr < first) {
          next = [dateStr, first];
        } else {
          next = [first, dateStr];
        }
      }

      setSelected(new Set(next));
      onSelectionChange(next);
      return;
    }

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

  function isPast(year: number, month: number, day: number): boolean {
    if (!md) return false;
    const d = new Date(year, month, day);
    return d < md;
  }

  function isSelected(year: number, month: number, day: number): boolean {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (selected.has(dateStr)) return true;
    if (mode === "range" && selected.size === 2) {
      const sorted = Array.from(selected).sort();
      return dateStr > sorted[0] && dateStr < sorted[1];
    }
    return false;
  }

  const selectedArr = Array.from(selected).sort();
  const selectionLabel = (() => {
    if (selectedArr.length === 0) {
      return mode === "range" ? "Tap the earliest possible date" : "Tap dates to select";
    }
    if (mode === "range" && selectedArr.length === 1) {
      return "Now tap the latest possible date";
    }
    const first = new Date(selectedArr[0] + "T00:00:00");
    const last = new Date(selectedArr[selectedArr.length - 1] + "T00:00:00");
    const fmtOpts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
    const label = `${first.toLocaleDateString("en-IN", fmtOpts)}–${last.toLocaleDateString("en-IN", fmtOpts)}`;
    if (mode === "range") {
      const days = Math.round((last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      return `${label} · ${days}-day window`;
    }
    return `${label} · ${selectedArr.length} days`;
  })();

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
              const past = isPast(m.year, m.month, day);
              const tappable = inWindow && !past;
              const sel = isSelected(m.year, m.month, day);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => tappable && toggleDate(m.year, m.month, day)}
                  disabled={!tappable}
                  className={`aspect-square rounded-[7px] flex items-center justify-center text-sm min-h-touch transition-colors ${
                    sel
                      ? "bg-yt-purple text-white font-medium"
                      : tappable
                        ? "bg-yt-purple-light text-yt-purple hover:bg-yt-purple/20"
                        : "text-yt-text-subtle opacity-50"
                  } ${!tappable ? "pointer-events-none" : "cursor-pointer active:scale-95"}`}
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
          {mode === "range" ? "Your window" : "Your pick"}
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-yt-text-muted">
          <div className="w-3 h-3 rounded bg-yt-purple-light border border-yt-purple/20" />
          {mode === "range" ? "Available" : "Window"}
        </div>
      </div>

      {mode === "range" && selected.size > 0 && (
        <button
          type="button"
          onClick={() => {
            setSelected(new Set());
            onSelectionChange([]);
          }}
          className="text-xs text-yt-purple underline px-1"
        >
          Reset
        </button>
      )}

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
