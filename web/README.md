# Dayfule web

The Next.js App Router landing page lives here. The product walkthrough uses React and CSS to render the app screens inside a phone frame. The interactive previews use sample data held in the browser for the current visit.

## Run locally

From the repository root:

```powershell
cd web
npm ci
npm run dev
```

Open http://localhost:3000. Scroll through the features, tap a day in the calendar, and try checking off a task. On smaller screens, the previews appear inline with each feature.

Use `npm run build` to create a production build. When deploying, set the project root to `web`.

## Review email

Set these server environment variables in Vercel or in `.env.local` for local development:

- `RESEND_API_KEY` is a Resend sending key.
- `DAYFULE_REVIEW_FROM` is a sender on a domain verified in Resend.
- `DAYFULE_REVIEW_TO` is the private inbox that receives reviews.

The visitor’s email is used as the reply address.
