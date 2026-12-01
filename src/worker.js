// Serves the partner landing pages on their own subdomains.
// Every other request (the main site, images, event.json) is served from the static files as before.
const PAGES = {
  'vendors.wowlakenona.com': '/vendors',
  'sponsors.wowlakenona.com': '/sponsors',
  'partners.wowlakenona.com': '/partners',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const page = PAGES[url.hostname];
    if (page && url.pathname === '/') {
      url.pathname = page;
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  },
};
