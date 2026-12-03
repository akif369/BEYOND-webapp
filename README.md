# BeyondMatrix Fitness

A frontend-only Next.js app with local mock data.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. The home route starts in the demo account for a first visit. Use **Sign in with a phone** from the member menu or go to http://localhost:3000/login/.

| Demo phone (+91) | Code | Linked members |
| --- | --- | --- |
| 98765 43210 | 123456 | Alex, Jamie, and Riley Morgan |
| 91234 56780 | 123456 | Taylor Brooks |

Member selection, saved workouts, workout logs, and shop bags persist in the browser. Phone verification, gym memberships, and checkout are simulated.

Run `npm run typecheck` for TypeScript checks and `npm run build` to create a static export in `out/`.

## Artwork

The built-in ImageGen tool created the source artwork for [public/assets](public/assets). The prompt set requested editorial gym photography for the sign-in portrait, membership cards and workout covers, a transparent strip of five lime-and-graphite 3D navigation icons, and a three-tile studio product shoot for the shaker, whey protein, and resistance bands. The app uses cropped, compressed WebP assets.
