import type { Trip } from "@/types/database";

function formatDateRange(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${s.toLocaleDateString("en-IN", opts)}–${e.toLocaleDateString("en-IN", opts)}`;
}

function getTripUrl(slug: string): string {
  const base =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://yaartrip.in";
  return `${base}/trip/${slug}`;
}

export function getWhatsAppShareUrl(
  trip: Trip,
  variant: "invite" | "dates_locked" | "confirmed" = "invite"
): string {
  const url = getTripUrl(trip.slug);

  let text: string;
  switch (variant) {
    case "dates_locked":
      text =
        `${trip.name} dates confirmed: ${formatDateRange(trip.locked_date_start!, trip.locked_date_end!)}! ` +
        `Vote for destination now:\n${url}`;
      break;
    case "confirmed":
      text = `We're going! ${trip.name} is confirmed.\n${url}`;
      break;
    default:
      text =
        `Join "${trip.name}" on YaarTrip!\n` +
        `Dates: ${formatDateRange(trip.date_window_start, trip.date_window_end)}\n` +
        `Submit your available dates here:\n${url}`;
  }

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
