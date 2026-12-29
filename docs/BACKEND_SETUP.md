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

## 5. First day
1. Sign in with an `ADMIN_EMAILS` account and open **Teacher**, then **Admin**.
2. Add a school with its places and dates.
3. Under the school, paste the email addresses of the teachers you expect. They are let in the first time they sign in.
4. When any other teacher asks for access, check who they are, choose their school and approve them.

5. On the same Admin page, compare the address at the bottom with what an address-checking website shows you. They should match. If they don't, the limits on wrong class codes count everybody as one visitor. Fix the two address settings before a school joins.

To delete a teacher and everything in their classes, use **Delete account** beside their name.

## Backups
The whole database is one file, `/data/glow.db`. Turn on daily disk snapshots with your host. Set old snapshots to be deleted within 30 days, so that deleted student data does not linger.

## On your own computer
```
npm install
npm run dev:server   # accounts and league, with a test sign-in
npm run dev          # the site, in a second window
```
