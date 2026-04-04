import type { TripMember } from "@/types/database";
import { getInitials } from "@/lib/utils/colors";

interface Props {
  members: TripMember[];
  bookingGated: boolean;
}

export default function ActivityBoard({ members, bookingGated }: Props) {
  return (
    <div>
      {/* Column headers */}
      <div className="flex items-center gap-2 pb-2 border-b border-yt-border mb-0.5">
        <div className="w-[22px]" />
        <div className="w-7" />
        <div className="flex-1" />
        <div className="flex gap-1">
          {[CalendarIcon, PlaneIcon, HotelIcon].map((Icon, i) => (
            <div
              key={i}
              className="w-6 h-6 flex items-center justify-center text-yt-text-subtle"
            >
              <Icon />
            </div>
          ))}
        </div>
      </div>

      {/* Member rows */}
      {members.map((m, i) => {
        const isLast = i === members.length - 1;
        const isFirst = m.submission_rank === 1;

        return (
          <div
            key={m.id}
            className={`flex items-center gap-2 py-2.5 ${!isLast ? "border-b border-yt-border" : ""} ${isFirst ? "border-l-[2.5px] border-l-[#EF9F27] pl-2 bg-[#FEFDF7]" : ""}`}
          >
            {/* Rank badge */}
            <RankBadge member={m} />

            {/* Avatar */}
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-[9px] font-medium text-white flex-shrink-0"
              style={{ backgroundColor: m.avatar_color }}
            >
              {getInitials(m.display_name)}
            </div>

            {/* Name + subtitle */}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-yt-text truncate">
                {m.display_name}
              </div>
              <div className="text-[9px] text-yt-text-muted mt-0.5">
                {m.is_organizer
                  ? "Organizer · created trip"
                  : m.submission_rank
                    ? `${ordinal(m.submission_rank)} to respond`
                    : m.status === "joined"
                      ? "Joined · no action yet"
                      : m.status === "dates_submitted"
                        ? "Dates submitted"
                        : "Voted"}
              </div>
            </div>

            {/* Status icons */}
            <div className="flex gap-1">
              <IconBox
                done={m.status === "dates_submitted" || m.status === "voted"}
                gated={false}
                green={false}
              >
                <CalendarIcon />
              </IconBox>
              <IconBox done={m.flight_booked} gated={bookingGated} green={false}>
                <PlaneIcon />
              </IconBox>
              <IconBox done={m.hotel_booked} gated={bookingGated} green={true}>
                <HotelIcon />
              </IconBox>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RankBadge({ member }: { member: TripMember }) {
  if (member.is_organizer) {
    return (
      <div className="w-[22px] h-[22px] rounded-md bg-yt-gold-light flex items-center justify-center text-xs text-yt-text-gold flex-shrink-0">
        ★
      </div>
    );
  }
  if (!member.submission_rank) {
    return (
      <div className="w-[22px] h-[22px] rounded-md bg-[#F1EFE8] flex items-center justify-center text-[9px] text-yt-text-subtle flex-shrink-0">
        —
      </div>
    );
  }
  const isFirst = member.submission_rank === 1;
  return (
    <div
      className={`w-[22px] h-[22px] rounded-md flex items-center justify-center text-[9px] font-semibold flex-shrink-0 ${isFirst ? "bg-yt-gold-light text-yt-text-gold" : "bg-yt-purple-light text-yt-purple-dark"}`}
    >
      {member.submission_rank}
    </div>
  );
}

function IconBox({
  done,
  gated,
  green,
  children,
}: {
  done: boolean;
  gated: boolean;
  green: boolean;
  children: React.ReactNode;
}) {
  const isGated = gated && !done;
  const bg = isGated
    ? "#F1EFE8"
    : done
      ? green
        ? "#E1F5EE"
        : "#EEEDFE"
      : "#F1EFE8";
  const color = isGated
    ? "#C5C3D6"
    : done
      ? green
        ? "#0F6E56"
        : "#534AB7"
      : "#B4B2A9";

  return (
    <div
      className={`w-6 h-6 rounded-md flex items-center justify-center ${isGated ? "opacity-30" : ""}`}
      style={{ backgroundColor: bg, color }}
    >
      {children}
    </div>
  );
}

function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function CalendarIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="1.5" y="2.5" width="9" height="8.5" rx="1" />
      <path d="M1.5 5.5h9" />
      <path d="M4 1.5v2.5M8 1.5v2.5" strokeLinecap="round" />
    </svg>
  );
}

function PlaneIcon() {
  return <span className="text-xs leading-none">✈</span>;
}

function HotelIcon() {
  return <span className="text-xs leading-none">⌂</span>;
}
