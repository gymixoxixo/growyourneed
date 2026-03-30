import { Edit2, Loader2, Mail, Save, Shield, UserCircle } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useTeacherProfile,
  useUpdateTeacherProfile,
} from "../../../../hooks/teacher/useTeacherProfile";

export default function MyProfile() {
  const { data: profile, isLoading } = useTeacherProfile();
  const updateProfile = useUpdateTeacherProfile();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    if (profile?.name) setName(profile.name);
  }, [profile?.name]);

  function save() {
    if (!name.trim()) {
      toast.error("Name cannot be empty");
      return;
    }
    updateProfile.mutate(
      { name: name.trim() },
      {
        onSuccess: () => {
          toast.success("Profile updated");
          setEditing(false);
        },
        onError: () => toast.error("Failed to update profile"),
      },
    );
  }

  const displayName = (profile?.name ?? name) || "Teacher";
  const displayEmail = profile?.email ?? "";
  const displayRole = profile?.role ?? "teacher";

  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-5">
        {/* Profile header card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="h-24 bg-linear-to-r from-indigo-500 via-purple-500 to-pink-400 relative">
            <div className="absolute -bottom-10 start-1/2 -translate-x-1/2">
              <div className="w-20 h-20 rounded-2xl bg-white p-1 shadow-lg">
                <div className="w-full h-full rounded-xl bg-linear-to-br from-indigo-400 to-purple-500 flex items-center justify-center">
                  <span className="text-2xl font-bold text-white">
                    {initials}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="pt-14 pb-6 text-center">
            <div className="font-bold text-gray-900 text-lg">{displayName}</div>
            <span className="inline-flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-indigo-50 text-indigo-600 text-xs font-semibold">
              <Shield className="w-3 h-3" />
              <span className="capitalize">{displayRole}</span>
            </span>
          </div>
        </div>

        {/* Profile details card */}
        <div className="bg-linear-to-br from-indigo-50/50 to-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
            <UserCircle className="w-4 h-4 text-indigo-400" />
            Account Details
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Full Name
              </label>
              {editing ? (
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border border-indigo-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                />
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-xl text-sm text-gray-800">
                  <UserCircle className="w-4 h-4 text-gray-400" />
                  {displayName}
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Email
              </label>
              <div className="flex items-center gap-2 px-3 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-800 border border-gray-100">
                <Mail className="w-4 h-4 text-indigo-400" />
                {displayEmail}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Role
              </label>
              <div className="flex items-center gap-2 px-3 py-2.5 bg-gray-50 rounded-xl text-sm text-gray-800 border border-gray-100">
                <Shield className="w-4 h-4 text-indigo-400" />
                <span className="capitalize">{displayRole}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              {editing ? (
                <>
                  <button
                    onClick={save}
                    disabled={updateProfile.isPending}
                    className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 shadow-sm transition-colors"
                  >
                    {updateProfile.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {updateProfile.isPending ? "Saving…" : "Save Changes"}
                  </button>
                  <button
                    onClick={() => {
                      setName(displayName);
                      setEditing(false);
                    }}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setEditing(true)}
                  className="flex-1 py-2 bg-gray-100 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-200 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit Profile
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
