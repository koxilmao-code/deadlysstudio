export type PublicProfile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  services?: string | null;
  is_public: boolean;
};

export type TalentProfile = {
  user_id: string;
  headline: string;
  skills: string[];
  tools: string[];
  portfolio_url: string | null;
  rate: string | null;
  available: boolean;
  availability: "open" | "full_time" | "busy";
  contact_method: "discord" | "x" | "email" | "website" | null;
  contact_value: string | null;
  roblox_username: string | null;
  roblox_user_id: number | null;
  verified_at: string | null;
  verified_by: string | null;
  updated_at: string;
  profiles?: PublicProfile | null;
};

export type TalentJob = {
  id: string;
  owner_id: string;
  studio_name: string;
  title: string;
  role: string;
  description: string;
  budget: string | null;
  status: "open" | "closed";
  payment_method: "USD" | "Robux" | "DevEx" | "Percentage";
  minimum_budget: number;
  tools: string[];
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ProfileSnapshot = {
  name?: string;
  headline?: string;
  skills?: string[];
  tools?: string[];
  rate?: string;
  contact_method?: string | null;
  contact_value?: string | null;
  portfolio?: { id: string; title: string; kind: string; external_url: string | null }[];
};

export type TalentApplication = {
  id: string;
  job_id: string;
  applicant_id: string;
  message: string;
  portfolio_url: string | null;
  rate: string | null;
  status: "pending" | "shortlisted" | "declined" | "hired";
  created_at: string;
  profile_snapshot: ProfileSnapshot;
  talent_jobs?: Pick<TalentJob, "title" | "status" | "owner_id" | "studio_name"> | null;
};

export type StudioReview = {
  id: string;
  job_id: string;
  reviewer_id: string;
  studio_id: string;
  rating: number;
  communication: number;
  pays_on_time: boolean;
  comment: string;
  created_at: string;
};
