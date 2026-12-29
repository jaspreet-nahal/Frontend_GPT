
## Sticker wall

The Vercel function at `api/stickers.js` uses an Upstash Redis database. Copy
`.env.example` to `.env.local` and fill in your Upstash REST URL and token. From
the repository root, start the full app and API with:

```sh
npm run dev
```

The dev launcher reads and trims those two values from `.env.local` before
starting Vercel Dev at `http://localhost:3002`. The API also reads the local
file as a fallback in case Vercel Dev does not pass them to its function
runtime. Neither path prints the values.

Visitors can search and filter the curated sticker set, then drag or use the
arrow keys to reposition any sticker. The set includes locally bundled color
SVGs from OpenMoji 17.0.0, so the picker does not depend on a third-party image
service at runtime. OpenMoji artwork is licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); its attribution
is provided here: "All emojis designed by OpenMoji – the open-source emoji and
icon project." Redis stores each sticker and its percentage position in
the `visitor-wall:sticker-board:v2` hash without an expiry or size cap, so the
shared board persists until stickers are moved. Existing entries in the old
`visitor-wall:stickers` list are copied into the hash on the first request and
left intact. The board does not store names, messages, or IP addresses. Pin/list
requests are limited to 10 per minute and move requests to 60 per minute, per
random browser token.
