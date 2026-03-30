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
export function findOrCreateOAuthUser(
  email: string,
  displayName: string,
): OAuthUserRow {
  const existing = db
    .prepare(
      "SELECT id, email, name, role, school_id, individual_account_id FROM users WHERE email = ?",
    )
    .get(email) as OAuthUserRow | undefined;
  if (existing) return existing;

  return provisionIndividualWorkspace({
    email,
    name: displayName || email,
    password: "oauth_no_password",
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
          const user = findOrCreateOAuthUser(
            email,
            profile.displayName || email,
          );
          done(null, user);
        } catch (err) {
          done(err instanceof Error ? err : new Error(String(err)));
        }
      },
    ),
  );
}

export default passport;
