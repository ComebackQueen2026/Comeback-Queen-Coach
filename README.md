# Comeback Queen Coach

Member app for The Comeback Queen Project: email sign-in, the AI accountability coach (Claude API), tier-aware, with an admin page for Andrea.

## How it fits together
- **Next.js** app hosted on **Vercel**, at a subdomain such as coach.comebackqueen.ca.
- **Supabase** stores members and chat history and sends the email sign-in links.
- **Claude API** (`claude-opus-5-5`, effort `low` by default) powers the coach. Its instructions live in `content/coach-instructions.md`; `npm run build` turns them into `src/lib/coach/instructions.generated.ts`.
- Only emails listed in the `members` table (or in `ADMIN_EMAILS`) can sign in. Admins manage members at `/admin`.

## Setup
1. Supabase: create a project, run `supabase/schema.sql` in the SQL Editor. In Authentication > URL Configuration set Site URL to the app URL and add `https://<app-url>/auth/callback` to Redirect URLs.
2. Vercel: import the GitHub repo, add the variables from `.env.example`, deploy.
3. Domain: add `coach.comebackqueen.ca` in Vercel > Domains and add the CNAME it shows at the domain's DNS host.
4. Sign in at the app with an admin email, open `/admin`, add members.

## Editing the coach
Change `content/coach-instructions.md`, commit, and Vercel redeploys.
