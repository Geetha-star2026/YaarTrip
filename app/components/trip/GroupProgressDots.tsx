import type { TripMember } from "@/types/database";

interface Props {
  members: TripMember[];
}

export default function GroupProgressDots({ members }: Props) {
  return (
    <div className="flex gap-1.5">
      {members.map((m) => {
        const responded =
          m.status === "dates_submitted" || m.status === "voted";
        return (
          <div
            key={m.id}
            className="w-2.5 h-2.5 rounded-full"
            style={{
              border: `1.5px solid ${responded ? m.avatar_color : "#C5C3D6"}`,
              backgroundColor: responded ? m.avatar_color : "transparent",
            }}
            title={`${m.display_name} — ${responded ? "responded" : "pending"}`}
          />
        );
      })}
    </div>
  );
}
