export type TripStage = "dates_open" | "voting_open" | "confirmed";

export type MemberStatus = "joined" | "dates_submitted" | "voted" | "window_conflict";

export interface Trip {
  id: string;
  slug: string;
  name: string;
  organizer_id: string;
  date_window_start: string;
  date_window_end: string;
  group_size: number;
  origin_city: string | null;
  stage: TripStage;
  locked_date_start: string | null;
  locked_date_end: string | null;
  confirmed_destination_id: string | null;
  voting_open_at: string | null;
  voting_started_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TripMember {
  id: string;
  trip_id: string;
  display_name: string;
  member_token: string;
  is_organizer: boolean;
  avatar_color: string;
  status: MemberStatus;
  submission_rank: number | null;
  flight_booked: boolean;
  hotel_booked: boolean;
  passed_on_proposing: boolean;
  joined_at: string;
  dates_submitted_at: string | null;
  voted_at: string | null;
}

export interface DateSubmission {
  id: string;
  trip_id: string;
  member_id: string;
  available_start: string;
  available_end: string;
  created_at: string;
}

export interface DestinationOption {
  id: string;
  trip_id: string;
  name: string;
  vibe: string | null;
  type: string | null;
  type_bg: string | null;
  type_color: string | null;
  image_url: string | null;
  cost_estimate: string | null;
  travel_time: string | null;
  weather: string | null;
  display_order: number;
  added_by_member_id: string | null;
  member_pitch: string | null;
  created_at: string;
}

export interface DestinationVote {
  id: string;
  trip_id: string;
  member_id: string;
  destination_id: string;
  created_at: string;
}
