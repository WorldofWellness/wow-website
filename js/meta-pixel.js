// @ts-check
/*
 * Meta Pixel for WOW World of Wellness (pixel 1845429376710918).
 *
 * This is the only place the pixel is set up. Every page loads this file with one plain
 * <script src="/js/meta-pixel.js"></script> in its <head>. Keep it synchronous (no async/defer):
 * it must run before the SweatPals checkout script, see "SweatPals relay" below.
 *
 * What fires, and where:
 *   PageView          every page load (below), plus each route change in the index.html app
 *                     (wowPixel.page, called from route()). Never twice for one load.
 *   ViewContent       once each time the event page (index.html, home route) is shown, after
 *                     event.json loads (wowPixel.setEvent + wowPixel.page).
 *   InitiateCheckout  once per page load, on the first of: a click on any "Get tickets" link
 *                     (href="#tickets"), the SweatPals Buy Ticket button opening checkout, or a
 *                     click on a link to sweatpals.com.
 *   Lead / CompleteRegistration
 *                     not fired anywhere: the site's forms only open an email draft, so there is
 *                     no confirmed submission, and there are no accounts. wowPixel.lead() and
 *                     wowPixel.completeRegistration() exist for when a form really submits.
 *   Purchase, AddPaymentInfo, AddToCart
 *                     never fired from this site. SweatPals owns checkout and purchase tracking.
 *
 * Only event details go to Meta (event slug, event name, price, currency, quantity). No names,
 * emails, phone numbers or health information. Automatic configuration (button-click events and
 * automatic advanced matching) is switched off.
 */
(function () {
  'use strict';

  var PIXEL_ID = '1845429376710918';

  /** @type {any} */
  var w = window;
  if (w.wowPixel) return; // loaded twice on one page: the first copy already did everything

  /**
   * @typedef {Object} WowEvent
   * @property {string} id     stable event slug, e.g. "wow-2027-01-16-full-sail"
   * @property {string} name   event name shown to Meta
   * @property {number|null} price  current lowest ticket price in USD, or null if unknown
   */

  /** Standard events this site may send. Anything else is refused. */
  var ALLOWED_EVENTS = ['PageView', 'ViewContent', 'InitiateCheckout', 'Lead', 'CompleteRegistration'];
  /** Parameters this site may send. Anything else (personal data included) is dropped. */
  var ALLOWED_PARAMS = ['content_ids', 'content_name', 'content_type', 'value', 'currency', 'num_items'];

  /* ---------- SweatPals relay ----------
   * The SweatPals checkout script (sweatpals.com/static/embed/event/checkout/script.js) looks for a
   * pixel on the host page. When it finds window.fbq it answers the checkout frame's
   * SWEATPALS_RELAY_PING and then calls fbq('track', ...) for every event the checkout reports
   * (its own PageView, InitiateCheckout and later purchase events). That would double PageView and
   * InitiateCheckout and send Purchase from this site. This listener is registered before the
   * SweatPals one, so it stops those two messages from reaching it. SweatPals then behaves exactly as
   * it did before this pixel existed. Its "open checkout" message still goes through and is used
   * here for InitiateCheckout. */
  window.addEventListener('message', function (ev) {
    if (!/^https:\/\/(www\.)?sweatpals\.com$/.test(ev.origin)) return;
    var action = ev.data && ev.data.action;
    if (typeof action !== 'string') return;
    if (action === 'SWEATPALS_RELAY_PING' || action === 'WIDGET_META_EVENT') {
      ev.stopImmediatePropagation();
      return;
    }
    if (action.indexOf('openModal-') === 0) api.initiateCheckout();
  });

  /* ---------- Meta Pixel base code ---------- */
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  // The pixel would otherwise send its own PageView on in-app navigation; route changes are sent by wowPixel.page instead.
  w.fbq.disablePushState = true;
  // fbevents.js drops a PageView whose URL matches the previous one ignoring the #hash, which would swallow every
  // route change in index.html (#sponsor, #about, ...). wowPixel.page already guarantees one PageView per page change.
  w.fbq.allowDuplicatePageViews = true;
  // No automatic button-click events and no automatic advanced matching.
  w.fbq('set', 'autoConfig', false, PIXEL_ID);
  w.fbq('init', PIXEL_ID);
  w.fbq('track', 'PageView');

  /* ---------- helper ---------- */

  /**
   * Send one standard event, only if the pixel is present. Never throws.
   * @param {string} name
   * @param {Record<string, unknown>} [params]
   * @returns {boolean} whether the event was handed to the pixel
   */
  function track(name, params) {
    if (ALLOWED_EVENTS.indexOf(name) < 0) return false;
    if (typeof w.fbq !== 'function') return false;
    /** @type {Record<string, unknown>} */
    var clean = {};
    if (params) {
      for (var k in params) {
        if (ALLOWED_PARAMS.indexOf(k) > -1 && params[k] != null && params[k] !== '') clean[k] = params[k];
      }
    }
    try {
      if (Object.keys(clean).length) w.fbq('track', name, clean);
      else w.fbq('track', name);
      return true;
    } catch (e) {
      return false;
    }
  }

  /** @type {WowEvent|null} */
  var currentEvent = null;
  /** @type {string|null} */
  var currentPage = null;
  var EVENT_PAGE = 'home';
  var viewContentSent = false; // for the current visit to the event page
  var checkoutSent = false; // once per page load

  /** @returns {Record<string, unknown>|null} */
  function eventParams() {
    if (!currentEvent) return null;
    return {
      content_ids: [currentEvent.id],
      content_name: currentEvent.name,
      content_type: 'product',
      value: typeof currentEvent.price === 'number' && isFinite(currentEvent.price) ? currentEvent.price : null,
      currency: 'USD'
    };
  }

  function maybeViewContent() {
    if (viewContentSent || currentPage !== EVENT_PAGE) return;
    var p = eventParams();
    if (!p) return;
    viewContentSent = true;
    track('ViewContent', p);
  }

  var api = {
    pixelId: PIXEL_ID,
    track: track,

    /**
     * Tell the helper which in-app page is showing. The first call only records the page (the base
     * code already sent PageView for this load); later calls send PageView when the page changes.
     * Calling it repeatedly with the same page does nothing.
     * @param {string} pageKey
     */
    page: function (pageKey) {
      if (pageKey === currentPage) return;
      var first = currentPage === null;
      currentPage = pageKey;
      if (!first) track('PageView');
      if (pageKey === EVENT_PAGE) {
        if (!first) viewContentSent = false;
        maybeViewContent();
      }
    },

    /**
     * Set the event this page sells (from event.json). Pass null when no event is on sale.
     * @param {WowEvent|null} ev
     */
    setEvent: function (ev) {
      currentEvent = ev && ev.id ? ev : null;
      maybeViewContent();
      if (pendingCheckout) api.initiateCheckout();
    },

    /** InitiateCheckout, at most once per page load. Never blocks or delays the checkout. */
    initiateCheckout: function () {
      if (checkoutSent) return;
      var p = eventParams();
      if (!p) { pendingCheckout = true; return; }
      pendingCheckout = false;
      checkoutSent = true;
      p.num_items = 1;
      track('InitiateCheckout', p);
    },

    /** Call only after a form submission has really succeeded (a server confirmed it). */
    lead: function () { track('Lead'); },
    /** Call only after an account was really created. */
    completeRegistration: function () { track('CompleteRegistration'); }
  };
  var pendingCheckout = false;
  w.wowPixel = api;

  /* ---------- ticket clicks ---------- */
  var KEEP_PARAMS = ['fbclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];

  /** Copy the visitor's fbclid and UTM tags onto an outbound SweatPals link. @param {HTMLAnchorElement} a */
  function carryParams(a) {
    try {
      var here = new URLSearchParams(location.search);
      var url = new URL(a.href);
      var changed = false;
      KEEP_PARAMS.forEach(function (k) {
        var v = here.get(k);
        if (v && !url.searchParams.has(k)) { url.searchParams.set(k, v); changed = true; }
      });
      if (changed) a.href = url.toString();
    } catch (e) { /* leave the link as it is */ }
  }

  document.addEventListener('click', function (ev) {
    var t = /** @type {Element|null} */ (ev.target);
    var a = t && t.closest ? /** @type {HTMLAnchorElement|null} */ (t.closest('a[href]')) : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href === '#tickets') { api.initiateCheckout(); return; }
    if (/^https?:\/\/([a-z0-9-]+\.)*sweatpals\.com\//i.test(a.href)) {
      carryParams(a);
      api.initiateCheckout();
    }
  }, true);
})();
