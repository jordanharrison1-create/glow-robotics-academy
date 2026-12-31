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
  /** Alerts by email, through Brevo (an EU company). Without a key nothing is sent, and requests only show on the Admin page. */
  mail: env.BREVO_API_KEY && env.MAIL_FROM ? { key: env.BREVO_API_KEY, from: env.MAIL_FROM, to: list(env.MAIL_TO).length ? list(env.MAIL_TO) : list(env.ADMIN_EMAILS) } : null,
  /** Hourly copies of the database. The second set of settings also sends each one, locked with BACKUP_KEY, to storage somewhere else in the EU. */
  backupDir: env.BACKUP_DIR ?? '',
  offsite: env.BACKUP_S3_ENDPOINT && env.BACKUP_S3_BUCKET && env.BACKUP_S3_ID && env.BACKUP_S3_SECRET && env.BACKUP_KEY
    ? { endpoint: env.BACKUP_S3_ENDPOINT.replace(/\/$/, ''), bucket: env.BACKUP_S3_BUCKET, region: env.BACKUP_S3_REGION ?? 'auto', id: env.BACKUP_S3_ID, secret: env.BACKUP_S3_SECRET, lock: env.BACKUP_KEY } : null,
}
export type Config = typeof config
