# Putting the Academy online

You need three things: a web address, a hosting account, and a Google or Microsoft sign-in app. Do this once.

## 1. Web address
Buy the address from any registrar. Leave LEGO and SPIKE out of the name.

## 2. Hosting
`render.yaml` is ready for Render, in their Frankfurt (EU) region.
1. Sign up at render.com and connect the GitHub repository.
2. Choose **New**, then **Blueprint**, and pick this repository.
3. Fill in the settings below. Render charges monthly for the server and its disk, so check the price on their site first.
4. Under **Custom Domains**, add your address and follow the DNS steps shown.

Any host that runs a Docker container with a permanent disk in the EU will also work. Run one copy only, because the database is a single file.

| Setting | What to put |
| --- | --- |
| `PUBLIC_URL` | Your full address, such as `https://robotics.example.ie`, with no slash at the end |
| `ADMIN_EMAILS` | The email addresses that may approve teachers, separated by commas |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From step 3 |
| `MS_CLIENT_ID`, `MS_CLIENT_SECRET` | From step 4 |
| `MS_TENANT` | Leave empty for school accounts only. Use `common` if an admin signs in with Hotmail or Outlook |
| `CLIENT_IP_HEADER` | `cf-connecting-ip` on Render, which `render.yaml` sets for you. Leave it out on other hosts |
| `TRUST_PROXY` | `1` on most hosts. Only used when the setting above is missing |
| `BREVO_API_KEY`, `MAIL_FROM`, `MAIL_TO` | Email alerts, from step 5. Without them nothing is sent, and requests only show on the Admin page |
| `BACKUP_DIR` | A folder on the disk for hourly copies. `render.yaml` sets `/data/backups` |
| `BACKUP_S3_ENDPOINT`, `BACKUP_S3_BUCKET`, `BACKUP_S3_REGION`, `BACKUP_S3_ID`, `BACKUP_S3_SECRET`, `BACKUP_KEY` | A locked copy of each backup somewhere else, from step 6 |

Never set `DEV_LOGIN` on a public server. The server refuses to start if you do.

## 3. Google sign-in
1. Open console.cloud.google.com and make a new project, separate from AI Unleashed.
2. Set up the consent screen. Audience: External. Scopes: `openid`, `email`, `profile`.
3. Create an **OAuth client ID** of type **Web application**.
4. Redirect address: `PUBLIC_URL` followed by `/auth/google/callback`.

## 4. Microsoft sign-in
1. Open entra.microsoft.com, then **App registrations**, then **New registration**.
2. Choose accounts in any organisational directory. Add personal accounts if you set `MS_TENANT` to `common`.
3. Redirect address (type **Web**): `PUBLIC_URL` followed by `/auth/microsoft/callback`.
4. Make a client secret and note when it runs out.

Students can use the same two buttons with their class code. They need no extra set-up or redirect address. Only school accounts are accepted for them, and only a keyed hash of the account is kept. Some schools block new apps for students: the school's IT person allows it once in Google Admin or Microsoft Entra. The class code and printed cards work without any of this.

## 5. Email alerts
The Academy emails you when a teacher asks for access, a school asks for an invoice, a backup fails or many pages crash. It emails a teacher when they are approved. No email ever holds a student's name or work.
1. Open an account at brevo.com (a French company) and verify the address you will send from.
2. Make an API key and put it in `BREVO_API_KEY`. Put the verified address in `MAIL_FROM`.
3. Put the addresses that should get alerts in `MAIL_TO`, separated by commas. Left empty, they go to `ADMIN_EMAILS`.

## 6. A second copy of the backups
A copy on the same disk does not help if the disk is lost. Any storage that speaks S3 will do. Choose one with an EU region.
1. Make a private bucket, and a key that can only read and write that bucket.
2. Fill in the five `BACKUP_S3_` settings.
3. Make up a long random `BACKUP_KEY` and keep it in a password manager as well. Every copy is locked with it, and without it nobody can open one, you included.
4. Wait an hour and check that a file has arrived. Then try putting it back on your own computer, as described under Backups.

## 7. A watch on the site
Use any uptime service to open `PUBLIC_URL` followed by `/api/health` every few minutes and tell you if it stops answering.

## 8. First day
1. Sign in with an `ADMIN_EMAILS` account and open **Teacher**, then **Admin**.
2. Add a school with its places and dates.
3. Under the school, paste the email addresses of the teachers you expect. They are let in the first time they sign in.
4. When any other teacher asks for access, check who they are, choose their school and approve them.

5. On the same Admin page, compare the address at the bottom with what an address-checking website shows you. They should match. If they don't, the limits on wrong class codes count everybody as one visitor. Fix the two address settings before a school joins.

To delete a teacher and everything in their classes, use **Delete account** beside their name.

## Backups
The whole database is one file, `/data/glow.db`. The server makes a copy every hour: the last 24 are kept, then one a day for seven days. If step 6 is filled in, each copy also goes to the second store.
To put one back: `node scripts/restore.ts`, which explains itself. Practise once before a school joins.
If your host also takes disk snapshots, set them to be deleted within 30 days so that deleted student data does not linger.

## Updates
An update restarts the server for a few seconds. Do it outside school hours, and never between 8:30 and 16:00 on a school day. Turn off automatic deploys on the host and press the button yourself. Screens that are open keep working and catch up.

## On your own computer
```
npm install
npm run dev:server   # accounts and league, with a test sign-in
npm run dev          # the site, in a second window
```
