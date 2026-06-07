import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ParentProfile,
  ParentProfileResponse,
  UpdateParentProfilePayload,
} from "../../../shared/parent-profile";
import apiClient from "../../lib/api-client";
import { mergeStoredUser } from "../../lib/auth-session";
import type { StoredAuthUser } from "../../lib/auth-routing";

export type {
  ParentProfile,
  ParentProfileResponse,
  UpdateParentProfilePayload,
} from "../../../shared/parent-profile";

export type ParentUser = ParentProfile;

export const PARENT_PROFILE_QUERY_KEY = ["parent-profile"] as const;

export function buildParentProfileAuthUserPatch(
  profile: ParentUser,
): Partial<StoredAuthUser> {
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    role: profile.role,
    school_id: profile.school_id,
    avatar_url: profile.avatar_url,
  };
}

export function syncParentProfileAuthSession(profile: ParentUser) {
  mergeStoredUser(buildParentProfileAuthUserPatch(profile));
}

export function useParentProfile() {
  return useQuery<ParentUser>({
    queryKey: PARENT_PROFILE_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<ParentProfileResponse>("/parent/profile");
      return data.data;
    },
  });
}

export function useUpdateParentProfile() {
  const queryClient = useQueryClient();
  return useMutation<ParentUser, Error, UpdateParentProfilePayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.put<ParentProfileResponse>(
        "/parent/profile",
        payload,
      );
      return data.data;
    },
    onSuccess: (profile) => {
      queryClient.setQueryData(PARENT_PROFILE_QUERY_KEY, profile);
      syncParentProfileAuthSession(profile);
      queryClient.invalidateQueries({ queryKey: PARENT_PROFILE_QUERY_KEY });
    },
  });
}
