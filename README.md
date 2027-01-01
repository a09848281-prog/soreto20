# Access Monitor

A minimal white visitor page with a small live counter in the top-right corner, plus a private admin dashboard.

## What it does

- Keeps the visitor page almost entirely white.
- Shows total visitor sessions and currently active sessions in the top-right corner.
- Counts one visit per browser tab session. Refreshing the same tab does not add another visit.
- Sends a small heartbeat every 25 seconds. A visitor is considered active for 90 seconds after the latest heartbeat.
- Provides a separate administrator page at `/admin.html`.
- Shows a partially masked IP address, approximate country/region/city, first access time, and latest activity.
- Uses Supabase Realtime to refresh the admin dashboard as new visits arrive.
- Uses row-level security so only accounts explicitly added to the `admins` table can read visitor records.

## Privacy and accuracy

This project does **not** save a full IP address. IPv4 addresses are stored with the final octet hidden (example: `203.0.113.×`); IPv6 addresses are reduced to a short network prefix.

The Edge Function temporarily uses the incoming IP address to request an approximate area from [ipwho.is](https://ipwho.is/). The IP address is sent to that geolocation provider for the lookup, but the full address is not written to the Supabase database. Approximate location can be wrong, especially for mobile networks, VPNs, proxies, and corporate networks. It does not identify a person's exact address or live physical location.

The visitor page displays a small notice that access analytics are active. Before using this on a public or commercial site, publish a privacy notice that explains the analytics and third-party geolocation lookup, and make sure your use complies with applicable laws and the expectations of visitors.

## Files

- `index.html` — blank white visitor page and compact counter.
- `admin.html` — administrator sign-in and live access dashboard.
- `config.js` — public Supabase URL and anon key placeholders.
- `supabase/migrations/001_init.sql` — database tables and admin-only read policies.
- `supabase/functions/track/index.ts` — server-side visit collection and approximate geolocation.
- `.github/workflows/pages.yml` — GitHub Pages deployment workflow.

## Setup

### 1. Create a Supabase project

Connect a Supabase account, create a project, and open its SQL Editor. Run the complete contents of:

`supabase/migrations/001_init.sql`

This creates the visit table, the admin allowlist, row-level security policies, and the Realtime publication entry.

### 2. Deploy the Edge Function

Using the Supabase CLI:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy track
```

The function is configured with `verify_jwt = false` because the public visitor page must be able to register a visit without an account. It uses the server-side `SUPABASE_SERVICE_ROLE_KEY` secret to write records. That secret must remain on the server and must never be placed in `config.js` or committed to GitHub.

### 3. Set the public browser configuration

In Supabase Project Settings → API, copy the Project URL and the public anon/publishable key. Put them into `config.js`:

```js
window.ACCESS_MONITOR_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT_REF.supabase.co",
  supabaseAnonKey: "YOUR_PUBLIC_ANON_KEY"
};
```

The anon/publishable key is intended to be used in a browser. Never use the service-role key here.

### 4. Create the administrator account

In Supabase Authentication, create an email/password user for the site administrator. Then copy the user's UUID from the Authentication users list and run this SQL:

```sql
insert into public.admins (user_id)
values ('YOUR_AUTH_USER_UUID')
on conflict do nothing;
```

Only users listed in `public.admins` can read the access records. Do not enable public sign-up for the dashboard.

### 5. Publish with GitHub Pages

In the GitHub repository:

1. Open **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. Open **Actions** and run the workflow named **Deploy Access Monitor to GitHub Pages** (or push a new commit).

The public page will be at:

`https://a09848281-prog.github.io/soreto20/`

The private login page will be at:

`https://a09848281-prog.github.io/soreto20/admin.html`

The Pages deployment cannot finish until GitHub Pages is enabled for this repository.

## Notes

- The source IP header depends on the hosting/network path. If the hosting layer does not forward a client IP, the dashboard shows `取得不可`.
- The area is an IP-based estimate, not GPS.
- The dashboard shows the latest 50 sessions. The total is the number of unique browser-tab sessions recorded by this project.
- The public visitor page only displays aggregate counts. IP and area records are available only after administrator login.
