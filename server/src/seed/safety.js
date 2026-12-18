// The demo admin password (Admin@1234) is PUBLIC (it is in the README and tests).
// On a deployed site that would hand the admin panel to every visitor, so we refuse to
// seed any non-local database unless a private admin password is provided.
export const PUBLIC_DEMO_ADMIN_PASSWORD = 'Admin@1234';

export const isLocalMongoUri = (uri) => /^mongodb:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i.test(uri ?? '');

export function resolveAdminPassword({ mongoUri, envPassword }) {
  if (envPassword) {
    if (envPassword.length < 12 || envPassword === PUBLIC_DEMO_ADMIN_PASSWORD) {
      throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters and not the public demo password.');
    }
    return { password: envPassword, isPublic: false };
  }
  if (isLocalMongoUri(mongoUri)) return { password: PUBLIC_DEMO_ADMIN_PASSWORD, isPublic: true };
  throw new Error(
    'Refusing to seed a non-local database with the PUBLIC demo admin password. ' +
      'Set SEED_ADMIN_PASSWORD (12+ characters, private) and try again.'
  );
}
