# Submit Nook now

Use the Vercel dashboard. No provider CLI is needed.

1. Commit and push the current app files to your GitHub repository using your usual Git application. Vercel builds the source in GitHub, not unsent local files.
2. Open the existing Nook project in Vercel. If it is not connected yet, choose Add New → Project, import your Nook repository, use the Next.js preset and the repository root, and deploy.
3. Settings → Environment Variables: keep NEXT_PUBLIC_NOOK_MODE=demo. Optional sign-in and real visitor reports use NEXT_PUBLIC_SUPABASE_URL=https://ggiqtygcxerqbwzjmmqk.supabase.co and your project's publishable key. Use Production. Never use a secret/service-role key. Those two features require the public Supabase variables; browsing and browser preferences work without them.
4. Push the updated source to the production branch (usually main). If only environment variables changed, use Deployments → latest production deployment → Redeploy. Redeploying an old commit does not upload local edits.
5. Wait for Ready. Open Settings → Domains and copy the stable production domain ending in .vercel.app. Do not submit a dashboard URL or generated preview URL.
6. Settings → Deployment Protection: disable Vercel Authentication for this public submission and save. Check any password or trusted-network protection is not blocking the production domain.
7. Open that exact URL in an incognito/private window while signed out of Vercel, ideally also on your phone using mobile data. It must open without a Vercel login/request-access screen. Preferences should work without a Nook account. Scroll below the app to the project description.
8. Submit that URL and your public GitHub repository yourself. Keep the project/domain active; a deployed Vercel site stays hosted when your laptop sleeps. No hosting service guarantees uninterrupted availability.

The 202-venue master update is prepared separately but is NOT applied to Supabase and is not the submission catalogue yet. The stable app still includes 134 real venues, 14 licensed photos, simple mug/book graphics, location, comparison, browser-first preferences and optional visitor reports.
