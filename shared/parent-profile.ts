export interface ParentProfile {
  id: string;
  name: string;
  email: string;
  role: "parent";
  phone: string | null;
  avatar_url: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface UpdateParentProfilePayload {
  name?: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface ParentProfileResponse {
  status: "success";
  data: ParentProfile;
}
