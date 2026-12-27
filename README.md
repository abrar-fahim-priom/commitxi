# Commit XI

Turn a GitHub profile into a football collectible. [Open the Studio](https://gitfut-dun.vercel.app/).

Guests can customize five designs, export artwork and compare profiles. Personal photos and crests stay in the browser until you save. GitHub sign-in unlocks a private Vault. Saved editions freeze both sides of the card. Publish selected cards to a Showcase or share an unlisted edition with anyone who has its link. Switching back to private prevents new reads but cannot recall downloads.

## Local development

Use Node 22 or newer. Run `npm ci`, copy .env.example to .env.local and run `npm run dev`. Without a GitHub token the app uses sample profiles. Use a server-only GitHub token for public data. Redis is optional.

## Deploy on Vercel

1. Import the repository with the Next.js preset. Set GITHUB_TOKEN and optionally NEXT_PUBLIC_SITE_URL to the production origin.
2. Apply the SQL in supabase/migrations to a fresh Supabase project. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY in Vercel. The secret key is server-only.
3. Configure GitHub OAuth in Supabase. Set the GitHub application's callback to the Supabase provider callback URL, the Supabase site URL to your deployment origin and allow the exact /auth/return URL on that origin.
4. Redeploy. Check /vault and save a private card. Use separate credentials for development or preview environments.

Live cards use /username and /username.png. Try ?style=Signature&number=10&country=bd or add &side=back. Old /u/username links and /username/vs/opponent remain available.

Run `npm run lint`, `npm test` and `npm run build` before publishing.

Derived from [GitFut](https://github.com/Younesfdj/gitfut). See LICENSE for the original MIT notice.
