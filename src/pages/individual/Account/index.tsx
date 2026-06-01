import { zodResolver } from "@hookform/resolvers/zod";
import {
  Camera,
  Loader2,
  Lock,
  Save,
  Shield,
  User2,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  FormField,
  FormSection,
} from "../../../components/individual";
import {
  useChangeIndividualPassword,
  useIndividualAccountStats,
  useIndividualProfile,
  useIndividualSecuritySessions,
  useRevokeIndividualSecuritySession,
  useUpdateIndividualProfile,
  useUploadIndividualAvatar,
} from "../../../hooks/individual";
import {
  EmptyState,
  MetricCard,
  SectionCard,
  SectionHeader,
  StatusPill,
  formatDateTime,
  formatRelativeTime,
} from "../ui";

type AccountTab = "profile" | "security";

const getTab = (): AccountTab => {
  const slug = window.location.pathname.split("/").filter(Boolean)[2];
  return slug === "security" ? "security" : "profile";
};

const profileSchema = z.object({
  name: z.string().min(2, "Display name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "New password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Password confirmation does not match",
    path: ["confirmPassword"],
  });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

export default function IndividualAccountPage() {
  const tab = getTab();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data, isLoading, isError } = useIndividualProfile();
  const { data: stats } = useIndividualAccountStats();
  const { data: securitySessions = [] } = useIndividualSecuritySessions();
  const revokeSession = useRevokeIndividualSecuritySession();
  const updateProfile = useUpdateIndividualProfile();
  const uploadAvatar = useUploadIndividualAvatar();
  const changePassword = useChangeIndividualPassword();
  const activeSessionCount = securitySessions.filter(
    (session) => session.status === "active",
  ).length;

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  useEffect(() => {
    if (!data) return;
    profileForm.reset({
      name: data.name || "",
      email: data.email,
      phone: data.phone || "",
    });
  }, [data, profileForm]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <EmptyState
          title="Account settings are unavailable"
          description="We couldn't load your account details right now."
        />
      </div>
    );
  }

  if (tab === "security") {
    return (
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={Shield}
            label="Active Sessions"
            value={activeSessionCount}
            hint="Devices currently signed in"
            tone="indigo"
          />
          <MetricCard
            icon={Lock}
            label="Days Active"
            value={stats?.days_active ?? 0}
            hint="How long this workspace has existed"
            tone="emerald"
          />
          <MetricCard
            icon={Save}
            label="Documents"
            value={stats?.documents ?? 0}
            hint="Files protected by this account"
            tone="amber"
          />
          <MetricCard
            icon={User2}
            label="Completion"
            value={`${stats?.completion_rate ?? 0}%`}
            hint="Workspace completion signal"
            tone="rose"
          />
        </div>

        <FormSection
          title="Security"
          description="Update the password used to access this individual workspace."
        >
          <form
            className="grid grid-cols-1 gap-4 lg:max-w-2xl"
            onSubmit={passwordForm.handleSubmit(async (values) => {
              await changePassword.mutateAsync({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
              });
              passwordForm.reset();
            })}
          >
            <FormField
              label="Current password"
              error={passwordForm.formState.errors.currentPassword?.message}
            >
              <input
                type="password"
                {...passwordForm.register("currentPassword")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              />
            </FormField>

            <FormField
              label="New password"
              error={passwordForm.formState.errors.newPassword?.message}
            >
              <input
                type="password"
                {...passwordForm.register("newPassword")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              />
            </FormField>

            <FormField
              label="Confirm new password"
              error={passwordForm.formState.errors.confirmPassword?.message}
            >
              <input
                type="password"
                {...passwordForm.register("confirmPassword")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              />
            </FormField>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={changePassword.isPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {changePassword.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Shield className="h-4 w-4" />
                )}
                Update password
              </button>
            </div>
          </form>
        </FormSection>

        <SectionCard>
          <SectionHeader
            title="Active Sessions"
            subtitle="Review active devices and revoke any session that no longer belongs in this workspace."
          />

          {securitySessions.length === 0 ? (
            <EmptyState
              title="No active sessions found"
              description="Sessions will appear here after you sign in."
            />
          ) : (
            <div className="space-y-3">
              {securitySessions.map((session) => (
                <div
                  key={session.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill
                          label={session.is_current_session ? "current" : session.status}
                          tone={
                            session.is_current_session || session.status === "active"
                              ? "emerald"
                              : session.status === "expired"
                                ? "amber"
                                : "slate"
                          }
                        />
                        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                          {formatRelativeTime(session.last_seen_at || session.created_at)}
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-bold text-slate-900">
                        {session.user_agent || "Unknown device"}
                      </p>
                      <div className="mt-2 space-y-1 text-sm text-slate-600">
                        <p>IP: {session.ip_address || "Unknown"}</p>
                        <p>Created: {formatDateTime(session.created_at)}</p>
                        <p>
                          Last active:{" "}
                          {formatDateTime(session.last_seen_at || session.created_at)}
                        </p>
                      </div>
                    </div>

                    {session.is_current_session ? (
                      <span className="text-xs font-black uppercase tracking-[0.16em] text-emerald-600">
                        This device
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => revokeSession.mutate(session.id)}
                        disabled={
                          revokeSession.isPending &&
                          revokeSession.variables === session.id
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        {revokeSession.isPending &&
                        revokeSession.variables === session.id
                          ? "Revoking..."
                          : "Revoke"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard>
          <SectionHeader
            title="Security Guidance"
            subtitle="A few reminders for keeping your self-service account safe."
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {[
              "Use a unique password that you do not reuse elsewhere.",
              "Keep your billing and support email current so account recovery remains straightforward.",
              "Remove outdated documents and knowledge files that no longer belong in your workspace.",
            ].map((item) => (
              <div
                key={item}
                className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-sm text-slate-600"
              >
                <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-2 text-indigo-600">
                  <Lock className="h-4 w-4" />
                </div>
                <p>{item}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={Shield}
          label="Active Sessions"
          value={activeSessionCount}
          hint="Devices currently signed in"
          tone="indigo"
        />
        <MetricCard
          icon={Save}
          label="Documents"
          value={stats?.documents ?? 0}
          hint="Stored files in your workspace"
          tone="emerald"
        />
        <MetricCard
          icon={Lock}
          label="Days Active"
          value={stats?.days_active ?? 0}
          hint="Workspace membership age"
          tone="amber"
        />
        <MetricCard
          icon={User2}
          label="Completion"
          value={`${stats?.completion_rate ?? 0}%`}
          hint="General workspace completion signal"
          tone="rose"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[300px,1fr]">
        <SectionCard>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void uploadAvatar.mutateAsync(file);
              }
            }}
          />

          <div className="flex flex-col items-center text-center">
            <div className="relative">
              <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-3xl bg-indigo-600 text-3xl font-black text-white">
                {data.avatar_url ? (
                  <img
                    src={data.avatar_url}
                    alt={data.name || data.email}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (data.name || data.email).slice(0, 1).toUpperCase()
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-2 -right-2 rounded-2xl bg-white p-3 text-indigo-600 shadow-md transition hover:bg-indigo-50"
              >
                {uploadAvatar.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
              </button>
            </div>

            <h3 className="mt-4 text-lg font-black tracking-tight text-slate-900">
              {data.name || data.email}
            </h3>
            <p className="mt-1 text-sm text-slate-500">{data.email}</p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-black uppercase tracking-[0.18em] text-indigo-600">
              <User2 className="h-3.5 w-3.5" />
              {data.role}
            </div>
          </div>
        </SectionCard>

        <FormSection
          title="Profile"
          description="Manage your name, contact details, and avatar."
        >
          <form
            className="grid grid-cols-1 gap-4"
            onSubmit={profileForm.handleSubmit(async (values) => {
              await updateProfile.mutateAsync({
                name: values.name,
                email: values.email,
                phone: values.phone || undefined,
              });
            })}
          >
            <FormField
              label="Display name"
              error={profileForm.formState.errors.name?.message}
            >
              <input
                {...profileForm.register("name")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              />
            </FormField>

            <FormField
              label="Email"
              error={profileForm.formState.errors.email?.message}
            >
              <input
                type="email"
                {...profileForm.register("email")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
              />
            </FormField>

            <FormField
              label="Phone"
              error={profileForm.formState.errors.phone?.message}
            >
              <input
                {...profileForm.register("phone")}
                className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-300 focus:ring-4 focus:ring-indigo-100"
                placeholder="+1 555 000 0000"
              />
            </FormField>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                {updateProfile.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save profile
              </button>
            </div>
          </form>
        </FormSection>
      </div>

      <SectionCard>
        <SectionHeader
          title="Account Safety"
          subtitle="Useful reminders for a healthy self-service workspace."
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[
            "Use a dedicated workspace email so billing, help, and AI activity stay in one place.",
            "Upload a recognizable avatar if multiple household members help manage the same personal workspace.",
            "Review the security tab regularly if you change your password or account recovery details.",
          ].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-sm text-slate-600"
            >
              <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-2 text-indigo-600">
                <Lock className="h-4 w-4" />
              </div>
              <p>{item}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
