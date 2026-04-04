import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";

export const runtime = "edge";

export async function GET(
  request: Request,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: trip } = await supabase
    .from("trips")
    .select("name, stage, origin_city, group_size, date_window_start, date_window_end, locked_date_start, locked_date_end, confirmed_destination_id")
    .eq("slug", slug)
    .single();

  if (!trip) {
    return new Response("Trip not found", { status: 404 });
  }

  let destName = "";
  if (trip.confirmed_destination_id) {
    const { data: dest } = await supabase
      .from("destination_options")
      .select("name")
      .eq("id", trip.confirmed_destination_id)
      .single();
    if (dest) destName = dest.name;
  }

  const subtitle =
    trip.stage === "confirmed" && destName
      ? `Going to ${destName}!`
      : trip.stage === "voting_open"
        ? "Vote for the destination"
        : "Submit your available dates";

  const dateRange = trip.locked_date_start && trip.locked_date_end
    ? formatRange(trip.locked_date_start, trip.locked_date_end)
    : formatRange(trip.date_window_start, trip.date_window_end);

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFFBF5",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "40px 60px",
          }}
        >
          {/* Logo */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "24px",
            }}
          >
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                backgroundColor: "#534AB7",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "white",
                fontSize: "18px",
                fontWeight: 700,
              }}
            >
              Y
            </div>
            <span style={{ fontSize: "24px", fontWeight: 600, color: "#534AB7" }}>
              YaarTrip
            </span>
          </div>

          {/* Trip name */}
          <div
            style={{
              fontSize: "48px",
              fontWeight: 700,
              color: "#1a1a2e",
              textAlign: "center",
              lineHeight: 1.2,
              marginBottom: "12px",
            }}
          >
            {trip.name}
          </div>

          {/* Subtitle */}
          <div
            style={{
              fontSize: "22px",
              color: "#534AB7",
              fontWeight: 500,
              marginBottom: "16px",
            }}
          >
            {subtitle}
          </div>

          {/* Date range pill */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 20px",
              borderRadius: "20px",
              backgroundColor: "#EEEDFE",
              color: "#3C3489",
              fontSize: "18px",
              fontWeight: 500,
            }}
          >
            📅 {dateRange}
          </div>

          {/* Group size */}
          {trip.group_size && (
            <div
              style={{
                marginTop: "12px",
                fontSize: "16px",
                color: "#9B99AF",
              }}
            >
              {trip.group_size} yaars · No app needed
            </div>
          )}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}

function formatRange(start: string, end: string): string {
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  return `${s.toLocaleDateString("en-US", opts)} – ${e.toLocaleDateString("en-US", opts)}`;
}
