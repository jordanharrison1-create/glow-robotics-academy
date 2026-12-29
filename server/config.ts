// Every setting comes from environment variables, so the same build runs on a laptop, in a test and
// on the EU host. docs/BACKEND_SETUP.md says what each one is for.
const env = process.env
const list = (v?: string) => (v ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)

export const config = {
  port: Number(env.PORT ?? 8787),
  /** Public address, such as https://robotics.example.ie. Used for sign-in. */
  publicUrl: (env.PUBLIC_URL ?? `http://localhost:${env.PORT ?? 8787}`).replace(/\/$/, ''),
  databasePath: env.DATABASE_PATH ?? './data/glow.db',
  staticDir: env.STATIC_DIR ?? './dist',
  google: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } : null,
  microsoft: env.MS_CLIENT_ID && env.MS_CLIENT_SECRET ? { clientId: env.MS_CLIENT_ID, clientSecret: env.MS_CLIENT_SECRET, tenant: env.MS_TENANT || 'organizations' } : null,
  /** People at Glow Group who approve teachers and record licences. */
  adminEmails: list(env.ADMIN_EMAILS),
  /** How many trusted proxies sit in front of the server. Render has one. Used to find the real address for rate limits. */
  proxies: Number(env.TRUST_PROXY ?? 0),
  /** A header our host sets itself and visitors can't fake, such as cf-connecting-ip on Render. Used before the count above. */
  ipHeader: (env.CLIENT_IP_HEADER ?? '').toLowerCase(),
  /** Local testing only: sign in as a teacher without Google or Microsoft. It refuses to start on a public address. */
  devLogin: env.DEV_LOGIN === '1',
  sessionDays: Number(env.SESSION_DAYS ?? 30),
}
export type Config = typeof config
