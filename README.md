# BeyondMatrix Fitness

BeyondMatrix is the Gymatrix member frontend. Linked profiles, gym passes, assigned workouts, and orders use local mock data.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. First-time visitors reach **Get started**. Choose **Explore demo** to open the linked family profiles, or use **Member sign in** with one of the numbers below. Returning members open the dashboard.

| Demo phone (+91) | Code | Linked members |
| --- | --- | --- |
| 98765 43210 | 123456 | Alex, Jamie, and Riley Morgan |
| 91234 56780 | 123456 | Taylor Brooks |

Each profile keeps its own gym assignments, saved and custom workouts, resumable session, daily logs, bag, and order history in browser storage. The exercise library includes eight locally hosted animated MP4 demonstrations.

Mock passes expire relative to the first sign-in date. The final seven days show as expiring soon. Eligible passes can be renewed for 30 days through demo checkout. Frozen passes show a front-desk message. Phone verification, gym data, shop checkout, and renewal payments are simulated.

Run `npm run typecheck` for TypeScript checks and `npm run build` to create a static export in `out/`.

## Artwork

The built-in ImageGen tool created the source artwork for [public/assets](public/assets). The prompt set requested editorial gym photography for the sign-in portrait, membership cards and workout covers, a transparent strip of five lime-and-graphite 3D navigation icons, and a three-tile studio product shoot for the shaker, whey protein, and resistance bands. The app uses cropped, compressed WebP assets.
