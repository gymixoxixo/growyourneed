export interface ParentChild {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  class_name: string | null;
  photo_url: string | null;
  card_number: string | null;
  academic_year: string | null;
  status: string;
  date_of_birth: string | null;
  address: string | null;
  parent_name: string | null;
  parent_email: string | null;
  parent_phone: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
}

export interface ParentChildrenListResponse {
  status: "success";
  data: ParentChild[];
}
