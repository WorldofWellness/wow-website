# WOW World of Wellness website

Static site for WOW (World of Wellness): `index.html` plus photos, video and logos in `img/`.
Ticket buttons use the SweatPals checkout widget for WOW Winter Park, Nov 22.

Hosted on Cloudflare: no build step, output directory `/`.

## Partner landing pages

| Page | Subdomain | Also at |
| --- | --- | --- |
| `vendors.html` | vendors.wowlakenona.com | wowlakenona.com/vendors |
| `sponsors.html` | sponsors.wowlakenona.com | wowlakenona.com/sponsors |
| `partners.html` | partners.wowlakenona.com | wowlakenona.com/partners |

`src/worker.js` sends each subdomain to its page. Each subdomain is added once in Cloudflare
(Workers & Pages → wow-website → Settings → Domains & Routes → Add → Custom domain), which creates its DNS record.

Package buttons go to Square checkout links. Event date, time and place are off on these pages:
set `SHOW_EVENT_DETAILS` to `true` near the bottom of each file to show them from `event.json`.
