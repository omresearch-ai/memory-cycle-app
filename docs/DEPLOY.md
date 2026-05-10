# Deploy Guide (Phase O10-O11)

## Vercel deploy

### One-time setup

1. Push the repo to GitHub:
   ```bash
   git remote add origin git@github.com:<your-org>/memory-cycle-app.git
   git push -u origin main
   git push origin v1.0.0
   ```
2. Connect the GitHub repo at vercel.com/new.
3. Configure env vars (optional):
   - `AUTH_SECRET` — `openssl rand -base64 32` (only if enabling auth)
   - `AUTH_ENABLED` — `"true"` to gate access via NextAuth (default off)
   - `NEXT_PUBLIC_ANALYTICS_DOMAIN` — plausible.io domain
   - `KV_REST_API_URL` / `KV_REST_API_TOKEN` — Vercel KV (if multi-tenant snapshots)

### Optional: Vercel KV for shared snapshots (Phase O8)

Free tier KV provisions in Vercel dashboard → Storage. Set the four `KV_*` env vars and `lib/collab.ts` will route snapshots / comments to KV instead of localStorage when `KV_ENABLED=true` (feature flag added; default off).

### Optional: NextAuth magic-link auth (Phase O9)

Scaffolded behind `AUTH_ENABLED=true`. Requires `AUTH_SECRET` + magic-link provider creds (Resend / SendGrid / Postmark). Without `AUTH_ENABLED`, app is open-access (single user / shared trust).

### Lighthouse audit

Manual after deploy:
```bash
npx lighthouse https://<your-deploy>.vercel.app --view
```

Target: Performance ≥ 85, Accessibility ≥ 90.

### Service worker (offline)

Phase O10 deferred — add `next-pwa` package + register service worker. Localstorage-backed snapshots already cover most offline use cases.

## GitHub push (Phase O11)

This Phase O run wrote ~28 commits across phases F-O locally. **Repository has no remote configured at the time of this commit.** To push:

```bash
git remote add origin <your-remote-url>
git push -u origin main
git tag -a v1.0.0 -m "Memory Cycle Model — Phase O production release"
git push origin v1.0.0
```

The `v1.0.0` tag corresponds to the final Phase O commit.
