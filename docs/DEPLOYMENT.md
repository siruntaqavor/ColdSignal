# Standalone deployment

## Cloudflare Pages

The review build is static. No secrets or paid APIs are required. Use the repository root and Node 24. In Pages, connect the GitHub repository, choose the branch containing the review, set the build command to `npm run build` and set the output directory to `dist`. Alternatively, after authenticating with the Cloudflare CLI, run the following from the project root.

```sh
npm ci
npm test
npm run build
npx wrangler pages deploy dist --project-name cold-signal
```

The CLI command publishes the output. Check the project name and account before using it. The included `wrangler.jsonc` describes a Pages project. This project expects its own HTTPS origin, mounted at the root path. Publish only the build directory. Serve HTML at `/` and return the actual binary files under `/assets/`. Preserve `_headers` so the browser checks the service worker for changes.

## Install on a phone or PC

1. Open the HTTPS site while online. Let the yard finish loading.
2. In Safari on iPhone or iPad, use Share → Add to Home Screen, enable Open as Web App if offered, then tap Add. On Android or desktop Chrome, use Install from the browser menu when offered.
3. Launch the installed app once online, wait for the environment and then reopen it in airplane mode to check the cache. Browsers may remove stored data to reclaim space.

The service worker caches the app shell and successful same-origin asset requests. Its cache version is derived from build contents. A new release needs an online visit and may need another reload. A private preview can require sign-in and may stop being reachable when its workspace expires. Use a stable Pages URL for long-term installation. No App Store distribution is involved.

## Render and Colyseus

There is no backend in this review build. Do not deploy a web service for it. After map approval, the planned server is a separate Node.js Colyseus service on Render with server-owned movement and match state, public and private rooms and WebSocket connections over TLS. A Render blueprint, production URL, reconnect rules and two-client tests belong to that stage. No Render project, account plan, or Cloudflare deployment was created during this review.
