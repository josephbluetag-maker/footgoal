export type AdminOverview = { openReports: number; flagged: number; sampleProfiles: number };

export type AdminPerson = {
  user_id: string;
  display_name: string;
  age: number | null;
  city: string;
  bio: string;
  photo_url: string | null;
  is_sample: boolean;
  suspended: boolean;
  suspended_reason: string | null;
  /** False when the profile has since been deleted and only the saved copy is left. */
  exists: boolean;
};

export type ChatLine = { from: "reporter" | "reported"; body: string; at: string };

export type AdminReport = {
  id: string;
  created_at: string;
  reason: string;
  details: string;
  status: "open" | "dismissed" | "actioned";
  resolution: string | null;
  resolved_at: string | null;
  reporter_name: string;
  reported: AdminPerson;
  reports_against: number;
  blocked_items: number;
  chat: ChatLine[];
};

export type AdminFlag = {
  id: string;
  created_at: string;
  kind: "photo" | "message";
  outcome: "blocked" | "unchecked";
  category: string;
  excerpt: string;
  person: AdminPerson;
  blocked_items: number;
};

export const REPORT_ACTIONS = ["dismiss", "remove_photo", "suspend"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];
