# Fleet Pulse

Team-private Cursor App for triaging a large local SEO domain fleet: search/filter domains, assign owners, snooze items, import CSV, and preview integration signals.

## Local development

```bash
npm install
npm run dev
```

Without `DATABASE_URL`, the app uses in-memory sample rows (marked in the header badge).

## CSV import

Headers:

`domain, client_label, niche, vercel_project, github_repo, status, assignee, notes`

## Optional live integrations (App Secrets)

| Secret | Purpose |
| --- | --- |
| `WATCHDOG_API_BASE` + `WATCHDOG_API_TOKEN` | Live uptime/status |
| `ANALYTICS_API_BASE` + `ANALYTICS_API_TOKEN` | 7-day traffic metrics |
| `BACKLNK_API_BASE` + `BACKLNK_API_TOKEN` | Open issue summary |

When unset, domain detail shows deterministic sample signals.

## Auth

Private/team apps use Cursor sign-in. Admins can mutate domains; members are read-only.