import bcrypt from "bcryptjs";
import crypto from "crypto";
import passport from "passport";
import { Strategy as GoogleStrategy, Profile } from "passport-google-oauth20";
import config from "../config";
import db from "../db";
import { provisionIndividualWorkspace } from "./individual-workspace";

interface OAuthUserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
}

// Serialize / deserialize only for the transient OAuth dance session
passport.serializeUser((user, done) => {
  done(null, (user as OAuthUserRow).id);
});

passport.deserializeUser((id: string, done) => {
  const user = db
    .prepare(
      "SELECT id, email, name, role, school_id, individual_account_id FROM users WHERE id = ?",
    )
    .get(id) as OAuthUserRow | undefined;
  done(null, user ?? false);
});

/**
 * Find an existing user by email or create a new personal individual workspace.
 * Used by both Google and Microsoft OAuth callbacks.
 */
export async function findOrCreateOAuthUser(
  email: string,
  displayName: string,
): Promise<OAuthUserRow> {
  const existing = db
    .prepare(
      "SELECT id, email, name, role, school_id, individual_account_id FROM users WHERE email = ?",
    )
    .get(email) as OAuthUserRow | undefined;
  if (existing) {
    if (existing.role === "individual" && existing.school_id !== null) {
      db.prepare("UPDATE users SET school_id = NULL WHERE id = ?").run(
        existing.id,
      );
      return { ...existing, school_id: null };
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(32).toString("hex"),
    12,
  );

  return await provisionIndividualWorkspace({
    email,
    name: displayName || email,
    password: passwordHash,
    emailVerified: true,
    source: "oauth",
  });
}

// Register Google strategy only when credentials are provided
if (config.googleClientId && config.googleClientSecret) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: config.googleClientId,
        clientSecret: config.googleClientSecret,
        callbackURL: `${config.oauthRedirectBase}/api/auth/google/callback`,
      },
      (
        _accessToken: string,
        _refreshToken: string,
        profile: Profile,
        done: (error: Error | null, user?: OAuthUserRow | false) => void,
      ) => {
        try {
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error("No email address returned from Google"));
          }
          findOrCreateOAuthUser(email, profile.displayName || email)
            .then((user) => done(null, user))
            .catch((err) =>
              done(err instanceof Error ? err : new Error(String(err))),
            );
        } catch (err) {
          done(err instanceof Error ? err : new Error(String(err)));
        }
      },
    ),
  );
}

export default passport;
