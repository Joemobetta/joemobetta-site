/* Mobetta Site Builder — shared website renderer.
   Runs in the browser (window.SiteRenderer) and on the server (module.exports).
   It turns one plain data object into a complete, single-file HTML website. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SiteRenderer = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var DAY_CODES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  /* ---------- small helpers ---------- */

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pick(value, fallback) {
    return typeof value === 'string' ? value : fallback;
  }

  function monoOf(name) {
    var m = String(name || 'M').match(/[A-Za-z0-9]/);
    return m ? m[0].toUpperCase() : 'M';
  }

  function telHref(phone) {
    return 'tel:' + String(phone || '').replace(/[^\d+]/g, '');
  }

  function slug(value) {
    return String(value || 'website').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'website';
  }

  function fmtTime(value) {
    if (!value) return '';
    var parts = String(value).split(':');
    var h = parseInt(parts[0], 10);
    var m = parts[1] || '00';
    if (isNaN(h)) return '';
    var ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + m + ' ' + ap;
  }

  function hoursText(row) {
    if (!row || row.closed || !row.open || !row.close) return 'Closed';
    return fmtTime(row.open) + ' \u2013 ' + fmtTime(row.close);
  }

  /* ---------- inline icon set (stroke icons, 24x24) ---------- */

  var ICONS = {
    phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14 1 9-4 15-12 15Z"/><path d="M5 19c2-5 5-8 9-10"/>',
    scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 8l12 10M8 16 20 6"/>',
    droplet: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
    fork: '<path d="M6 3v6a3 3 0 0 0 6 0V3M9 3v18M17 3c-2 2-2 6 0 8v10"/>',
    cup: '<path d="M4 8h12v7a5 5 0 0 1-10 0Z"/><path d="M16 9h2a3 3 0 0 1 0 6h-2M8 3v2M12 3v2"/>',
    flame: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 2 2 0 0-2-1-4 1-6Z"/>',
    star: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 5.9L12 16.4 6.7 19.3l1.2-5.9L3.4 9.3l6-.7Z"/>',
    sparkle: '<path d="M12 3c.6 5 2.4 7.4 9 9-6.6 1.6-8.4 4-9 9-.6-5-2.4-7.4-9-9 6.6-1.6 8.4-4 9-9Z"/>',
    heart: '<path d="M12 20s-8-4.7-8-10a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.3-8 10-8 10Z"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L3 18l3 3 6.2-6.2a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4Z"/>',
    hammer: '<path d="M3 21 14 10M12 6l2-2 6 6-2 2-3-1-3 3-3-3 3-3Z"/>',
    paint: '<rect x="4" y="4" width="14" height="6" rx="2"/><path d="M18 7h2v5h-9v3M9 15h4v6H9Z"/>',
    bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6Z"/>'
  };

  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.check) + '</svg>';
  }

  /* ---------- hero artwork per template (inline SVG, no outside files) ---------- */

  var ART = {
    lawn: '' +
      '<svg viewBox="0 0 480 400" role="img" aria-label="Illustration of a freshly mowed green lawn">' +
        '<defs><clipPath id="cl-lawn"><rect x="0" y="150" width="480" height="250" rx="30"/></clipPath></defs>' +
        '<circle cx="372" cy="88" r="84" fill="#E7AD3C" opacity=".16"/>' +
        '<circle cx="372" cy="88" r="54" fill="#E7AD3C"/>' +
        '<path d="M0 215 C 90 160, 190 170, 270 205 S 420 235, 480 190 L480 400 L0 400Z" fill="#1d5a43"/>' +
        '<g clip-path="url(#cl-lawn)">' +
          '<path d="M0 250 C 120 205, 230 215, 320 250 S 430 275, 480 240 L480 400 L0 400Z" fill="#2c7a58"/>' +
          '<path d="M-20 302 C 100 257, 220 264, 320 300 S 440 322, 500 287" stroke="#3f946c" stroke-width="22" fill="none"/>' +
          '<path d="M-20 338 C 100 297, 220 302, 320 336 S 440 358, 500 324" stroke="#3f946c" stroke-width="22" fill="none"/>' +
          '<path d="M-20 374 C 100 336, 220 340, 320 372 S 440 394, 500 360" stroke="#3f946c" stroke-width="22" fill="none"/>' +
        '</g>' +
        '<g transform="translate(84 128)">' +
          '<rect x="-7" y="40" width="14" height="62" rx="5" fill="#0a2118"/>' +
          '<circle cx="0" cy="14" r="34" fill="#164737"/>' +
          '<circle cx="-20" cy="36" r="20" fill="#1d5a43"/>' +
          '<circle cx="20" cy="38" r="22" fill="#164737"/>' +
        '</g>' +
        '<g fill="#E7AD3C">' +
          '<path d="M150 96 q3 9 12 12 q-9 3 -12 12 q-3 -9 -12 -12 q9 -3 12 -12Z"/>' +
          '<circle cx="190" cy="74" r="4"/>' +
          '<circle cx="300" cy="150" r="5" opacity=".7"/>' +
        '</g>' +
      '</svg>',

    restaurant: '' +
      '<svg viewBox="0 0 480 400" role="img" aria-label="Illustration of a plated meal with fork and knife">' +
        '<circle cx="240" cy="206" r="160" fill="#164737"/>' +
        '<circle cx="240" cy="206" r="160" fill="none" stroke="#E7AD3C" stroke-width="2" opacity=".55"/>' +
        '<circle cx="240" cy="206" r="122" fill="#f3efe4"/>' +
        '<circle cx="240" cy="206" r="122" fill="none" stroke="#E7AD3C" stroke-width="7"/>' +
        '<circle cx="240" cy="206" r="90" fill="none" stroke="rgba(14,46,34,.14)" stroke-width="2"/>' +
        '<path d="M198 220 C 196 176, 238 154, 288 156 C 284 202, 250 232, 198 220Z" fill="#2c7a58"/>' +
        '<path d="M206 212 C 228 194, 252 178, 278 166" stroke="#f3efe4" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<circle cx="220" cy="242" r="15" fill="#E7AD3C"/>' +
        '<circle cx="262" cy="248" r="10" fill="#d99c2b"/>' +
        '<circle cx="244" cy="228" r="6" fill="#E7AD3C"/>' +
        '<g stroke="#E7AD3C" stroke-width="8" stroke-linecap="round" fill="none">' +
          '<path d="M64 132 v84 M50 132 v38 a14 14 0 0 0 28 0 v-38 M64 216 v84"/>' +
          '<path d="M416 126 c-22 20 -22 56 0 78 v96"/>' +
        '</g>' +
        '<g stroke="#E7AD3C" stroke-width="5" fill="none" stroke-linecap="round" opacity=".75">' +
          '<path d="M214 84 c-12 -14 12 -24 0 -40"/>' +
          '<path d="M244 78 c-12 -14 12 -24 0 -40"/>' +
          '<path d="M274 84 c-12 -14 12 -24 0 -40"/>' +
        '</g>' +
      '</svg>',

    salon: '' +
      '<svg viewBox="0 0 480 400" role="img" aria-label="Illustration of an arched salon mirror with gold sparkles">' +
        '<rect x="0" y="366" width="480" height="20" rx="10" fill="#0E2E22" opacity=".12"/>' +
        '<path d="M128 366 V192 a112 112 0 0 1 224 0 V366Z" fill="#0E2E22"/>' +
        '<path d="M150 366 V192 a90 90 0 0 1 180 0 V366Z" fill="#fbf9f2"/>' +
        '<path d="M150 192 a90 90 0 0 1 180 0 V366" fill="none" stroke="#E7AD3C" stroke-width="3"/>' +
        '<path d="M176 330 C 196 262, 240 222, 296 196" stroke="#E7AD3C" stroke-width="5" fill="none" opacity=".8" stroke-linecap="round"/>' +
        '<path d="M186 356 C 212 300, 256 262, 304 240" stroke="#E7AD3C" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>' +
        '<circle cx="262" cy="288" r="24" fill="rgba(231,173,60,.25)"/>' +
        '<rect x="104" y="366" width="272" height="22" rx="11" fill="#E7AD3C"/>' +
        '<g fill="#E7AD3C">' +
          '<path d="M104 132 q3 12 15 15 q-12 3 -15 15 q-3 -12 -15 -15 q12 -3 15 -15Z"/>' +
          '<path d="M388 106 q2 8 10 10 q-8 2 -10 10 q-2 -8 -10 -10 q8 -2 10 -10Z"/>' +
          '<path d="M372 286 q2 7 9 9 q-7 2 -9 9 q-2 -7 -9 -9 q7 -2 9 -9Z"/>' +
          '<circle cx="396" cy="176" r="4"/>' +
          '<circle cx="86" cy="232" r="4" opacity=".7"/>' +
        '</g>' +
        '<g fill="#1d5a43">' +
          '<path d="M40 366 C 36 316, 58 288, 92 276 C 100 312, 84 348, 40 366Z"/>' +
          '<path d="M40 366 C 30 336, 26 312, 20 288" stroke="#164737" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '</g>' +
      '</svg>',

    handyman: '' +
      '<svg viewBox="0 0 480 400" role="img" aria-label="Illustration of a crossed hammer and wrench">' +
        '<circle cx="240" cy="200" r="152" fill="#164737"/>' +
        '<circle cx="240" cy="200" r="152" fill="none" stroke="#E7AD3C" stroke-width="2" stroke-dasharray="4 11" opacity=".7"/>' +
        '<g transform="rotate(-40 240 200)">' +
          '<rect x="228" y="146" width="24" height="158" rx="11" fill="#f3efe4"/>' +
          '<rect x="178" y="116" width="124" height="46" rx="12" fill="#E7AD3C"/>' +
          '<rect x="178" y="116" width="34" height="46" rx="12" fill="#d99c2b"/>' +
        '</g>' +
        '<g transform="rotate(40 240 200)">' +
          '<rect x="227" y="150" width="26" height="154" rx="12" fill="#E7AD3C"/>' +
          '<circle cx="240" cy="140" r="39" fill="#E7AD3C"/>' +
          '<rect x="221" y="92" width="38" height="44" rx="7" fill="#164737"/>' +
          '<circle cx="240" cy="146" r="15" fill="#164737"/>' +
        '</g>' +
        '<g fill="#E7AD3C">' +
          '<path d="M100 104 q3 10 13 13 q-10 3 -13 13 q-3 -10 -13 -13 q10 -3 13 -13Z"/>' +
          '<circle cx="392" cy="310" r="6"/>' +
          '<circle cx="96" cy="300" r="4" opacity=".7"/>' +
        '</g>' +
      '</svg>'
  };

  /* ---------- templates ---------- */

  var TEMPLATES = {
    lawn: {
      label: 'Lawn Care',
      blurb: 'Mowing, trimming & yard care',
      icons: ['leaf', 'scissors', 'droplet', 'sun'],
      hero: { eyebrow: 'Lawn care you can count on', cta: 'Get a free quote', cta2: 'See services' },
      nav: { services: 'Services', about: 'Why us', hours: 'Hours', contact: 'Contact' },
      services: { eyebrow: 'Services', title: 'What we do', intro: 'Simple, honest yard care for homes and small businesses.' },
      about: {
        eyebrow: 'Why neighbors choose us',
        title: 'Reliable work, fair prices.',
        text: 'We show up when we say we will, treat your yard like our own, and leave it clean every visit. No long contracts. No surprise fees.',
        points: [
          { title: 'On time, every visit', text: 'You get a reminder the day before, and a clean cut on the day we promised.' },
          { title: 'Clear, upfront pricing', text: 'You know the price before we start. No hidden charges.' },
          { title: 'Locally owned and operated', text: 'A small local team that stands behind every job.' }
        ]
      },
      hours: { eyebrow: 'Hours', title: 'When we are around', note: 'Call or text to book a visit. We reply the same day.' },
      contact: {
        eyebrow: 'Contact',
        title: 'Ready for a better-looking yard?',
        text: 'Call or email for a free quote. We serve homes and small businesses in the area.'
      },
      footerLine: 'Proudly serving our neighbors.',
      hoursDefault: [['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['08:00', '18:00'], ['09:00', '16:00'], null],
      sample: {
        name: 'Fresh Cut Lawn Care',
        tagline: 'A greener yard, without the work.',
        phone: '(417) 555-0142',
        email: 'hello@freshcutlawn.com',
        address: 'Serving Gladstone, MO and nearby',
        services: [
          { name: 'Lawn Mowing', desc: 'Weekly or every-other-week cuts with crisp, clean stripes.' },
          { name: 'Edge & Trim', desc: 'Sharp edges along walks, drives and garden beds.' },
          { name: 'Yard Cleanup', desc: 'Leaf removal, bed weeding and seasonal cleanups.' },
          { name: 'Fertilize & Weed Control', desc: 'A simple care plan that keeps your grass thick and healthy.' }
        ]
      }
    },

    restaurant: {
      label: 'Restaurant',
      blurb: 'Food, drink & good company',
      icons: ['fork', 'flame', 'cup', 'star'],
      hero: { eyebrow: 'Gladstone, Missouri', cta: 'See the menu', cta2: 'Call us' },
      nav: { services: 'Menu', about: 'Our story', hours: 'Hours', contact: 'Find us' },
      services: { eyebrow: 'Menu favorites', title: 'Made from scratch', intro: 'A short menu we are proud of. Ask about daily specials and catering.' },
      about: {
        eyebrow: 'Our story',
        title: 'Good food. No fuss.',
        text: 'We cook the food we grew up on, with fresh ingredients and a little patience. Pull up a chair, bring your people, and stay a while.',
        points: [
          { title: 'Dine in or carry out', text: 'Eat with us, or call ahead and pick it up hot and ready.' },
          { title: 'Fresh daily specials', text: 'The board changes with the season and what looks best.' },
          { title: 'Catering for groups', text: 'Trays and platters for parties, offices and family events.' }
        ]
      },
      hours: { eyebrow: 'Hours', title: 'Come see us', note: 'The kitchen closes 30 minutes before the doors. Walk-ins are always welcome.' },
      contact: {
        eyebrow: 'Find us',
        title: 'Hungry yet?',
        text: 'Call ahead for pickup or large orders. We are happy to save you a table.'
      },
      footerLine: 'Thanks for eating local.',
      hoursDefault: [['11:00', '20:00'], ['11:00', '20:00'], ['11:00', '20:00'], ['11:00', '21:00'], ['11:00', '21:00'], ['10:00', '21:00'], ['10:00', '19:00']],
      sample: {
        name: 'Mobetta Kitchen',
        tagline: 'Comfort food, made fresh every day.',
        phone: '(417) 555-0186',
        email: 'hello@mobettakitchen.com',
        address: '123 Main Street, Gladstone, MO',
        services: [
          { name: 'Smoked Brisket Plate', desc: 'Slow-smoked for 12 hours. Served with two homemade sides.' },
          { name: 'Crispy Chicken Sandwich', desc: 'Buttermilk fried chicken, house slaw and pickles on a toasted bun.' },
          { name: 'Garden Grain Bowl', desc: 'Roasted vegetables, farro, greens and lemon herb dressing.' },
          { name: 'Skillet Cornbread', desc: 'Baked to order in a cast iron skillet. Served warm with honey butter.' }
        ]
      }
    },

    salon: {
      label: 'Salon',
      blurb: 'Hair, nails & self-care',
      icons: ['scissors', 'sparkle', 'heart', 'droplet'],
      hero: { eyebrow: 'A salon for everyone', cta: 'Book an appointment', cta2: 'See services' },
      nav: { services: 'Services', about: 'The studio', hours: 'Hours', contact: 'Visit' },
      services: { eyebrow: 'Services', title: 'Time for you', intro: 'Every visit starts with a talk and ends with a look you love.' },
      about: {
        eyebrow: 'The studio',
        title: 'Relaxed, bright and all about you.',
        text: 'Our small team takes the time to listen. No rush, no pressure, and honest advice for your hair and skin.',
        points: [
          { title: 'Friendly, skilled team', text: 'Stylists who keep learning and love what they do.' },
          { title: 'Clean, calm space', text: 'A bright studio where you can slow down for an hour.' },
          { title: 'Walk-ins when we can', text: 'No appointment? Call first and we will fit you in if we can.' }
        ]
      },
      hours: { eyebrow: 'Hours', title: 'When the chair is ready', note: 'Call or email to book. We will find a time that works for you.' },
      contact: {
        eyebrow: 'Visit',
        title: 'Treat yourself this week.',
        text: 'Call or email to book your visit. New clients are always welcome.'
      },
      footerLine: 'Made with care in Gladstone.',
      hoursDefault: [['10:00', '18:00'], ['10:00', '18:00'], ['10:00', '18:00'], ['10:00', '20:00'], ['10:00', '20:00'], ['09:00', '16:00'], null],
      sample: {
        name: 'Golden Hour Salon',
        tagline: 'Look good. Feel even better.',
        phone: '(417) 555-0129',
        email: 'hello@goldenhoursalon.com',
        address: '48 Oak Street, Suite 2, Gladstone, MO',
        services: [
          { name: 'Haircut & Style', desc: 'A full wash, cut and finish shaped to your hair and your day.' },
          { name: 'Color & Highlights', desc: 'Rich, lasting color with a plan to keep it healthy.' },
          { name: 'Self-Care Facial', desc: 'A calm, 45-minute facial for tired skin.' },
          { name: 'Mani & Pedi', desc: 'Clean, neat nails with polish that lasts.' }
        ]
      }
    },

    handyman: {
      label: 'Handyman',
      blurb: 'Repairs, fixes & small builds',
      icons: ['paint', 'wrench', 'hammer', 'bolt', 'check'],
      hero: { eyebrow: 'Home repair done right', cta: 'Request a free estimate', cta2: 'See services' },
      nav: { services: 'Services', about: 'Why me', hours: 'Hours', contact: 'Contact' },
      services: { eyebrow: 'Services', title: 'What I can fix for you', intro: 'One call handles the whole list. Most jobs are finished in a single visit.' },
      about: {
        eyebrow: 'Why call me',
        title: 'Honest work from a local pro.',
        text: 'I show up on time, quote the job before I start, and clean up after myself. No job is too small.',
        points: [
          { title: 'Free, clear estimates', text: 'A fair price in writing before any work begins.' },
          { title: 'Work done right, with care', text: 'I treat your home like my own and protect your floors and walls.' },
          { title: 'You pay when the job is done', text: 'No deposits for small jobs. You pay after you check the work.' }
        ]
      },
      hours: { eyebrow: 'Hours', title: 'When to reach me', note: 'Call or text to schedule. Same-week openings are common.' },
      contact: {
        eyebrow: 'Contact',
        title: 'Got a list of little fixes?',
        text: 'Send a photo or a short note. I will give you a fair price and a time.'
      },
      footerLine: 'Serving Gladstone and nearby towns.',
      hoursDefault: [['08:00', '17:00'], ['08:00', '17:00'], ['08:00', '17:00'], ['08:00', '17:00'], ['08:00', '17:00'], ['09:00', '13:00'], null],
      sample: {
        name: 'Goree Home Repair',
        tagline: 'Small jobs done right, the first time.',
        phone: '(417) 555-0175',
        email: 'jobs@goreehomerepair.com',
        address: 'Gladstone, MO and surrounding areas',
        services: [
          { name: 'Drywall & Painting', desc: 'Patches, holes and fresh coats of paint that look seamless.' },
          { name: 'Plumbing Fixes', desc: 'Leaky faucets, running toilets and clogged drains.' },
          { name: 'Carpentry & Trim', desc: 'Shelves, doors, baseboards and small custom builds.' },
          { name: 'Furniture Assembly', desc: 'Beds, desks, grills and more, put together and checked.' },
          { name: 'Seasonal To-Do List', desc: 'All the small jobs around the house, done in one visit.' }
        ]
      }
    }
  };

  /* ---------- normalize any input into a safe, complete data object ---------- */

  function defaultHours(tpl) {
    return tpl.hoursDefault.map(function (pair, i) {
      if (!pair) return { open: '', close: '', closed: true };
      return { open: pair[0], close: pair[1], closed: false };
    });
  }

  function normalize(input) {
    var src = input && typeof input === 'object' ? input : {};
    var key = Object.prototype.hasOwnProperty.call(TEMPLATES, src.template) ? src.template : 'lawn';
    var t = TEMPLATES[key];
    var sample = t.sample;

    var b = src.business && typeof src.business === 'object' ? src.business : {};
    var business = {
      name: pick(b.name, sample.name),
      tagline: pick(b.tagline, sample.tagline),
      phone: pick(b.phone, sample.phone),
      email: pick(b.email, sample.email),
      address: pick(b.address, sample.address)
    };

    var services;
    if (Array.isArray(src.services)) {
      services = src.services.slice(0, 8).map(function (s) {
        s = s && typeof s === 'object' ? s : {};
        return { name: String(s.name == null ? '' : s.name).slice(0, 70), desc: String(s.desc == null ? '' : s.desc).slice(0, 180) };
      }).filter(function (s) { return s.name.trim() !== ''; });
    } else {
      services = sample.services.map(function (s) { return { name: s.name, desc: s.desc }; });
    }

    var hours;
    if (Array.isArray(src.hours) && src.hours.length) {
      hours = DAYS.map(function (day, i) {
        var h = src.hours[i] && typeof src.hours[i] === 'object' ? src.hours[i] : null;
        var def = t.hoursDefault[i];
        if (!h) return def ? { open: def[0], close: def[1], closed: false } : { open: '', close: '', closed: true };
        return {
          open: typeof h.open === 'string' ? h.open.slice(0, 5) : '',
          close: typeof h.close === 'string' ? h.close.slice(0, 5) : '',
          closed: !!h.closed
        };
      });
    } else {
      hours = defaultHours(t);
    }

    return { template: key, business: business, services: services, hours: hours };
  }

  function sampleData(key) {
    return normalize({ template: Object.prototype.hasOwnProperty.call(TEMPLATES, key) ? key : 'lawn' });
  }

  /* ---------- generated site CSS ---------- */

  var BASE_CSS = `
:root{--green:#0E2E22;--green2:#164737;--green3:#0a2118;--gold:#E7AD3C;--gold2:#f1c368;--cream:#f3efe4;--paper:#fbf9f2;--ink:#13251d;--muted:#586960;--line:rgba(14,46,34,.13);--head:'Inter','Segoe UI',system-ui,-apple-system,Roboto,'Helvetica Neue',Arial,sans-serif;--body:'Inter','Segoe UI',system-ui,-apple-system,Roboto,'Helvetica Neue',Arial,sans-serif;--radius:22px}
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--cream);color:var(--ink);font-family:var(--body);font-size:17px;line-height:1.65;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
h1,h2,h3{font-family:var(--head);line-height:1.08;letter-spacing:-.02em;margin:0 0 .5em;font-weight:700;color:var(--ink)}
h1{font-size:clamp(2.4rem,5.4vw,4.05rem)}
h2{font-size:clamp(1.85rem,3.6vw,2.65rem)}
h3{font-size:1.2rem;letter-spacing:-.01em;line-height:1.28}
p{margin:0 0 1em}
a{color:inherit;text-decoration:none}
ul,dl,dd{margin:0;padding:0;list-style:none}
::selection{background:var(--gold);color:var(--green)}
a:focus-visible,.btn:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:8px}
.wrap{width:min(1120px,100% - 40px);margin-inline:auto}
.ico{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.eyebrow{display:inline-flex;align-items:center;gap:.55rem;font-size:.75rem;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#8a6415;margin:0 0 1rem}
.eyebrow::before{content:"";width:26px;height:2px;background:currentColor;border-radius:2px}
.hero .eyebrow,.contact .eyebrow,.about .eyebrow{color:var(--gold)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.55rem;padding:.92rem 1.55rem;border-radius:999px;font-weight:700;font-size:.98rem;line-height:1;border:1.5px solid transparent;transition:transform .15s,background-color .15s,border-color .15s,color .15s;cursor:pointer;font-family:var(--body)}
.btn:hover{transform:translateY(-1px)}
.btn-gold{background:var(--gold);color:#1c1608}
.btn-gold:hover{background:var(--gold2)}
.btn-ghost{border-color:rgba(243,239,228,.4);color:var(--cream)}
.btn-ghost:hover{border-color:var(--gold);color:var(--gold)}
.btn-sm{padding:.68rem 1.05rem;font-size:.9rem}

/* nav */
.nav{position:sticky;top:0;z-index:20;background:rgba(14,46,34,.95);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);color:var(--cream);border-bottom:1px solid rgba(231,173,60,.2)}
.nav-in{display:flex;align-items:center;justify-content:space-between;gap:24px;height:72px}
.brand{display:inline-flex;align-items:center;gap:.7rem;font-weight:800;font-size:1.08rem;letter-spacing:-.01em;min-width:0}
.mono{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:var(--gold);color:var(--green);font-weight:900;font-size:1.08rem;font-family:var(--body);flex:none}
.bname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.navlinks{display:flex;gap:30px;font-size:.95rem;font-weight:600;color:rgba(243,239,228,.82)}
.navlinks a{transition:color .15s}
.navlinks a:hover{color:var(--gold)}

/* hero */
.hero{position:relative;overflow:hidden;color:var(--cream);background:radial-gradient(900px 520px at 84% 6%,rgba(231,173,60,.2),transparent 62%),linear-gradient(155deg,var(--green2),var(--green) 55%,var(--green3))}
.hero-grid{display:grid;grid-template-columns:1.06fr .94fr;gap:56px;align-items:center;padding:92px 0 100px}
.hero-copy{position:relative;z-index:1;min-width:0}
.hero h1{color:var(--cream);margin-bottom:.35em;overflow-wrap:break-word}
.tagline{font-size:clamp(1.12rem,1.7vw,1.32rem);color:rgba(243,239,228,.82);max-width:36ch;margin-bottom:2rem}
.hero-cta{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:2.3rem}
.hero-meta{display:flex;flex-wrap:wrap;gap:10px 22px;font-size:.95rem;color:rgba(243,239,228,.78)}
.hero-meta span{display:inline-flex;align-items:center;gap:.5rem;min-width:0}
.hero-meta .ico{color:var(--gold);width:1.05em;height:1.05em}
.hero-art{position:relative;min-width:0}
.hero-art svg{width:100%;height:auto;filter:drop-shadow(0 24px 40px rgba(0,0,0,.28))}

/* sections */
.sec{padding:92px 0}
.sec-head{max-width:660px;margin-bottom:44px}
.sec-head.center{margin-inline:auto;text-align:center}
.sec-head.center .eyebrow::before{display:none}
.sec-head h2{margin-bottom:.35em}
.lead{color:var(--muted);font-size:1.08rem;margin:0}

/* services */
.svc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:20px}
.svc{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:28px 26px;box-shadow:0 1px 0 rgba(14,46,34,.03),0 14px 30px -22px rgba(14,46,34,.28);transition:transform .18s,box-shadow .18s}
.svc:hover{transform:translateY(-3px);box-shadow:0 22px 40px -24px rgba(14,46,34,.4)}
.svc-ico{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:rgba(231,173,60,.2);color:#7a5a12;margin-bottom:18px;flex:none}
.svc-ico .ico{width:24px;height:24px}
.svc h3{margin-bottom:.4em}
.svc p{color:var(--muted);font-size:.97rem;margin:0}

/* about */
.about{background:var(--paper)}
.about-grid{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.about-copy p{color:var(--muted);font-size:1.06rem;margin:0}
.points{display:grid;gap:14px}
.points li{display:flex;gap:14px;align-items:flex-start;background:var(--cream);border:1px solid var(--line);border-radius:18px;padding:18px 20px}
.points .dot{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--green);color:var(--gold);flex:none}
.points .dot .ico{width:17px;height:17px}
.points h3{font-size:1.02rem;margin:0 0 .15em}
.points p{color:var(--muted);font-size:.93rem;margin:0}

/* hours */
.hours-grid{display:grid;grid-template-columns:.9fr 1.1fr;gap:56px;align-items:center}
.hours-copy p{color:var(--muted);margin:0}
.hours-card{background:var(--green);color:var(--cream);border-radius:26px;padding:34px 36px;box-shadow:0 30px 60px -36px rgba(14,46,34,.6);position:relative;overflow:hidden}
.hours-card::after{content:"";position:absolute;right:-60px;top:-60px;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(231,173,60,.28),transparent 70%);pointer-events:none}
.hours-head{display:flex;align-items:center;gap:.7rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;font-size:.78rem;color:var(--gold);margin-bottom:14px}
.hours-head .ico{width:18px;height:18px}
.hrow{display:flex;justify-content:space-between;gap:16px;padding:13px 0;border-bottom:1px dashed rgba(243,239,228,.18);font-size:1rem}
.hrow:last-child{border-bottom:0;padding-bottom:0}
.hrow dt{font-weight:600;color:rgba(243,239,228,.78)}
.hrow dd{margin:0;font-weight:700;color:var(--cream);font-variant-numeric:tabular-nums;text-align:right}
.hrow.closed dd{color:rgba(243,239,228,.45);font-weight:600}
.hrow.today dt,.hrow.today dd{color:var(--gold)}

/* contact */
.contact{background:radial-gradient(800px 420px at 15% 0%,rgba(231,173,60,.16),transparent 60%),linear-gradient(160deg,var(--green2),var(--green3));color:var(--cream)}
.contact .sec-head{color:var(--cream)}
.contact h2{color:var(--cream)}
.contact .lead{color:rgba(243,239,228,.82)}
.contact-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;margin-bottom:34px}
.ccard{display:flex;gap:16px;align-items:flex-start;padding:24px;border-radius:20px;background:rgba(243,239,228,.06);border:1px solid rgba(243,239,228,.14);transition:border-color .15s,background-color .15s;min-width:0}
a.ccard:hover{border-color:rgba(231,173,60,.6);background:rgba(243,239,228,.09)}
.ccard .svc-ico{margin:0;background:rgba(231,173,60,.18);color:var(--gold)}
.ccard small{display:block;font-size:.72rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--gold);margin-bottom:.3em}
.ccard strong{display:block;font-size:1.03rem;line-height:1.4;overflow-wrap:anywhere;color:var(--cream);font-weight:700}
.contact-cta{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}

/* footer */
.foot{background:var(--green3);color:rgba(243,239,228,.72);padding:52px 0 26px;font-size:.94rem}
.foot-in{display:flex;justify-content:space-between;gap:32px;flex-wrap:wrap;padding-bottom:30px;border-bottom:1px solid rgba(243,239,228,.1);margin-bottom:22px}
.foot .brand{color:var(--cream);margin-bottom:.6rem}
.foot-tag{margin:0;max-width:36ch}
.foot-links{display:flex;flex-wrap:wrap;gap:12px 26px;align-items:flex-start;font-weight:600}
.foot-links a:hover{color:var(--gold)}
.foot-base{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:.84rem;color:rgba(243,239,228,.5)}

/* responsive */
@media(max-width:900px){
  .hero-grid{grid-template-columns:1fr;gap:40px;padding:64px 0 72px}
  .hero-art{max-width:420px;margin-inline:auto;width:100%}
}
@media(max-width:820px){
  .navlinks{display:none}
  .about-grid{grid-template-columns:1fr;gap:34px}
}
@media(max-width:860px){
  .hours-grid{grid-template-columns:1fr;gap:30px}
}
@media(max-width:640px){
  .wrap{width:min(1120px,100% - 36px)}
  .sec{padding:68px 0}
  .svc{padding:24px 22px}
  .hours-card{padding:28px 24px}
  .nav-in{height:64px;gap:12px}
  .nav-cta-text{display:none}
  .btn{padding:.88rem 1.35rem}
  .contact-cta .btn{flex:1 1 auto}
  .hero-meta{gap:8px 18px}
}
`;

  var TEMPLATE_CSS = {
    lawn: `
.t-lawn .hero{background:radial-gradient(760px 460px at 86% 4%,rgba(231,173,60,.24),transparent 62%),repeating-linear-gradient(118deg,rgba(231,173,60,.045) 0 2px,transparent 2px 46px),linear-gradient(155deg,#17493a,var(--green) 55%,var(--green3))}
`,

    restaurant: `
.t-restaurant{--head:'Georgia','Times New Roman',serif}
.t-restaurant h1,.t-restaurant h2{font-weight:700;letter-spacing:-.015em}
.t-restaurant .hero{background:radial-gradient(700px 460px at 12% 8%,rgba(231,173,60,.22),transparent 60%),linear-gradient(160deg,#17493a,var(--green) 60%,#081c15)}
.t-restaurant .hero-grid{grid-template-columns:.94fr 1.06fr}
.t-restaurant .hero-art{order:-1}
.t-restaurant .eyebrow{font-family:var(--body)}
.t-restaurant .tagline{font-style:italic}
.t-restaurant .services{background:var(--paper)}
.t-restaurant .svc{background:var(--cream);border-radius:16px;border-top:3px solid var(--gold);box-shadow:none}
.t-restaurant .svc-ico{background:transparent;border-radius:0;width:auto;height:auto;margin-bottom:12px;color:#8a6415}
.t-restaurant .about{background:var(--green);color:var(--cream)}
.t-restaurant .about h2{color:var(--cream)}
.t-restaurant .about-copy p{color:rgba(243,239,228,.82)}
.t-restaurant .points li{background:rgba(243,239,228,.07);border-color:rgba(243,239,228,.14)}
.t-restaurant .points h3{color:var(--cream)}
.t-restaurant .points p{color:rgba(243,239,228,.72)}
.t-restaurant .points .dot{background:var(--gold);color:var(--green)}
.t-restaurant .hours-card{border:1.5px solid rgba(231,173,60,.55)}
.t-restaurant .hours-card::after{width:220px;height:220px;right:-70px;top:-70px}
@media(max-width:900px){.t-restaurant .hero-art{order:0}}
`,

    salon: `
.t-salon{--head:'Georgia','Times New Roman',serif}
.t-salon h1,.t-salon h2{font-weight:600;letter-spacing:-.01em}
.t-salon .hero{background:radial-gradient(720px 460px at 86% 18%,rgba(231,173,60,.3),transparent 65%),linear-gradient(160deg,#fbf8f0,var(--cream) 60%,#eae1cc);color:var(--ink)}
.t-salon .hero h1{color:var(--green)}
.t-salon .hero .eyebrow{color:#8a6415}
.t-salon .tagline{color:#4b5b53}
.t-salon .hero .btn-ghost{border-color:rgba(14,46,34,.28);color:var(--green)}
.t-salon .hero .btn-ghost:hover{border-color:var(--green);background:rgba(14,46,34,.05);color:var(--green)}
.t-salon .hero-meta{color:#4b5b53}
.t-salon .hero-meta .ico{color:#8a6415}
.t-salon .hero-art svg{filter:drop-shadow(0 26px 34px rgba(14,46,34,.18))}
.t-salon .svc-grid{grid-template-columns:repeat(2,1fr);counter-reset:svc}
.t-salon .svc{position:relative;border-radius:18px}
.t-salon .svc-ico{display:none}
.t-salon .svc::before{counter-increment:svc;content:"0" counter(svc);display:block;font-family:'Georgia',serif;font-size:1.7rem;line-height:1;color:#c08a20;margin-bottom:14px}
.t-salon .about{background:var(--green);color:var(--cream)}
.t-salon .about h2{color:var(--cream)}
.t-salon .about-copy p{color:rgba(243,239,228,.82)}
.t-salon .points li{background:rgba(243,239,228,.07);border-color:rgba(243,239,228,.14)}
.t-salon .points h3{color:var(--cream)}
.t-salon .points p{color:rgba(243,239,228,.72)}
.t-salon .points .dot{background:var(--gold);color:var(--green)}
.t-salon .hours-card{background:var(--paper);color:var(--ink);border:1.5px solid rgba(231,173,60,.65);box-shadow:0 26px 50px -34px rgba(14,46,34,.35)}
.t-salon .hours-card::after{display:none}
.t-salon .hours-head{color:#8a6415}
.t-salon .hrow{border-color:rgba(14,46,34,.13)}
.t-salon .hrow dt{color:var(--muted)}
.t-salon .hrow dd{color:var(--ink)}
.t-salon .hrow.closed dd{color:#98a39c}
.t-salon .hrow.today dt,.t-salon .hrow.today dd{color:#a3751a}
@media(max-width:760px){.t-salon .svc-grid{grid-template-columns:1fr}}
`,

    handyman: `
.t-handyman .hero{background:linear-gradient(160deg,rgba(231,173,60,.16),transparent 42%),repeating-linear-gradient(-55deg,rgba(231,173,60,.055) 0 2px,transparent 2px 28px),linear-gradient(160deg,var(--green2),var(--green) 55%,var(--green3))}
.t-handyman h1{font-weight:800;letter-spacing:-.03em}
.t-handyman .hero .btn-gold{box-shadow:0 14px 28px -14px rgba(231,173,60,.75)}
.t-handyman .svc{position:relative;border-left:4px solid var(--gold);border-radius:14px}
.t-handyman .about{background:var(--paper)}
.t-handyman .points li{background:var(--cream)}
`
  };

  /* ---------- HTML building blocks ---------- */

  var lastBody = null;

  function renderShell(d, t) {
    var b = d.business;
    var name = esc(b.name || 'Your Business');

    var nav = [];
    if (d.services.length) nav.push({ href: '#services', label: t.nav.services });
    nav.push({ href: '#about', label: t.nav.about });
    nav.push({ href: '#hours', label: t.nav.hours });
    nav.push({ href: '#contact', label: t.nav.contact });

    var tel = b.phone ? telHref(b.phone) : '';
    var mail = b.email ? 'mailto:' + esc(b.email) : '';
    var phone = esc(b.phone);
    var email = esc(b.email);
    var address = esc(b.address);
    var tagline = esc(b.tagline);
    var year = new Date().getFullYear();

    var title = b.name ? (b.tagline ? b.name + ' \u2014 ' + b.tagline : b.name) : 'Your Business';
    var description = b.tagline || t.services.intro;

    /* JSON-LD for search engines */
    var ld = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: b.name,
      description: b.tagline || t.services.intro
    };
    if (b.phone) ld.telephone = b.phone;
    if (b.email) ld.email = b.email;
    if (b.address) ld.address = { '@type': 'PostalAddress', streetAddress: b.address };
    var spec = d.hours.filter(function (h) { return !h.closed && h.open && h.close; }).map(function (h, i) {
      return DAY_CODES[i] + ' ' + h.open + '-' + h.close;
    });
    if (spec.length) ld.openingHours = spec;
    var ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');

    /* header */
    var navLinksHtml = nav.map(function (n) {
      return '<a href="' + n.href + '">' + esc(n.label) + '</a>';
    }).join('');
    var navCta = tel
      ? '<a class="btn btn-gold btn-sm nav-cta" href="' + tel + '" aria-label="Call ' + phone + '">' + icon('phone') + '<span class="nav-cta-text">' + phone + '</span></a>'
      : '<a class="btn btn-gold btn-sm nav-cta" href="#contact">' + esc(t.nav.contact) + '</a>';

    var brand = '<a class="brand" href="#top" aria-label="' + name + '"><span class="mono">' + esc(monoOf(b.name)) + '</span><span class="bname">' + name + '</span></a>';

    var header =
      '<header class="nav" id="top">' +
        '<div class="wrap nav-in">' + brand +
          '<nav class="navlinks" aria-label="Main">' + navLinksHtml + '</nav>' +
          navCta +
        '</div>' +
      '</header>';

    /* hero */
    var heroMeta = '';
    if (b.phone || b.address) {
      heroMeta = '<div class="hero-meta">' +
        (b.phone ? '<span>' + icon('phone') + phone + '</span>' : '') +
        (b.address ? '<span>' + icon('pin') + address + '</span>' : '') +
      '</div>';
    }

    var hero =
      '<section class="hero">' +
        '<div class="wrap hero-grid">' +
          '<div class="hero-copy">' +
            '<p class="eyebrow">' + esc(t.hero.eyebrow) + '</p>' +
            '<h1>' + name + '</h1>' +
            (tagline ? '<p class="tagline">' + tagline + '</p>' : '') +
            '<div class="hero-cta">' +
              '<a class="btn btn-gold" href="#contact">' + esc(t.hero.cta) + '</a>' +
              (d.services.length ? '<a class="btn btn-ghost" href="#services">' + esc(t.hero.cta2) + '</a>' : '') +
            '</div>' +
            heroMeta +
          '</div>' +
          '<div class="hero-art" aria-hidden="false">' + ART[d.template] + '</div>' +
        '</div>' +
      '</section>';

    /* services */
    var servicesHtml = '';
    if (d.services.length) {
      var cards = d.services.map(function (s, i) {
        var ico = icon(t.icons[i % t.icons.length]);
        return '<article class="svc">' +
          '<div class="svc-ico">' + ico + '</div>' +
          '<h3>' + esc(s.name) + '</h3>' +
          (s.desc ? '<p>' + esc(s.desc) + '</p>' : '') +
        '</article>';
      }).join('');
      servicesHtml =
        '<section class="sec services" id="services">' +
          '<div class="wrap">' +
            '<div class="sec-head">' +
              '<p class="eyebrow">' + esc(t.services.eyebrow) + '</p>' +
              '<h2>' + esc(t.services.title) + '</h2>' +
              '<p class="lead">' + esc(t.services.intro) + '</p>' +
            '</div>' +
            '<div class="svc-grid">' + cards + '</div>' +
          '</div>' +
        '</section>';
    }

    /* about */
    var points = t.about.points.map(function (p) {
      return '<li><span class="dot">' + icon('check') + '</span><div><h3>' + esc(p.title) + '</h3><p>' + esc(p.text) + '</p></div></li>';
    }).join('');
    var aboutHtml =
      '<section class="sec about" id="about">' +
        '<div class="wrap about-grid">' +
          '<div class="about-copy">' +
            '<p class="eyebrow">' + esc(t.about.eyebrow) + '</p>' +
            '<h2>' + esc(t.about.title) + '</h2>' +
            '<p>' + esc(t.about.text) + '</p>' +
          '</div>' +
          '<ul class="points">' + points + '</ul>' +
        '</div>' +
      '</section>';

    /* hours */
    var rows = d.hours.map(function (h, i) {
      var closed = h.closed || !h.open || !h.close;
      return '<div class="hrow' + (closed ? ' closed' : '') + '" data-day="' + i + '"><dt>' + DAYS[i] + '</dt><dd>' + hoursText(h) + '</dd></div>';
    }).join('');
    var hoursHtml =
      '<section class="sec hours" id="hours">' +
        '<div class="wrap hours-grid">' +
          '<div class="hours-copy">' +
            '<p class="eyebrow">' + esc(t.hours.eyebrow) + '</p>' +
            '<h2>' + esc(t.hours.title) + '</h2>' +
            '<p>' + esc(t.hours.note) + '</p>' +
          '</div>' +
          '<div class="hours-card">' +
            '<div class="hours-head">' + icon('clock') + 'Hours</div>' +
            '<div class="hours-list">' + rows + '</div>' +
          '</div>' +
        '</div>' +
      '</section>';

    /* contact */
    var contactCards = '';
    if (b.phone) {
      contactCards += '<a class="ccard" href="' + tel + '"><span class="svc-ico">' + icon('phone') + '</span><span><small>Call</small><strong>' + phone + '</strong></span></a>';
    }
    if (b.email) {
      contactCards += '<a class="ccard" href="' + mail + '"><span class="svc-ico">' + icon('mail') + '</span><span><small>Email</small><strong>' + email + '</strong></span></a>';
    }
    if (b.address) {
      contactCards += '<div class="ccard"><span class="svc-ico">' + icon('pin') + '</span><span><small>Visit</small><strong>' + address + '</strong></span></div>';
    }
    var contactCta = '';
    if (b.phone || b.email) {
      contactCta = '<div class="contact-cta">' +
        (b.phone ? '<a class="btn btn-gold" href="' + tel + '">' + icon('phone') + 'Call ' + phone + '</a>' : '') +
        (b.email ? '<a class="btn btn-ghost" href="' + mail + '">' + icon('mail') + 'Email us</a>' : '') +
      '</div>';
    }
    var contactHtml =
      '<section class="sec contact" id="contact">' +
        '<div class="wrap">' +
          '<div class="sec-head center">' +
            '<p class="eyebrow">' + esc(t.contact.eyebrow) + '</p>' +
            '<h2>' + esc(t.contact.title) + '</h2>' +
            '<p class="lead">' + esc(t.contact.text) + '</p>' +
          '</div>' +
          (contactCards ? '<div class="contact-grid">' + contactCards + '</div>' : '') +
          contactCta +
        '</div>' +
      '</section>';

    /* footer */
    var footer =
      '<footer class="foot">' +
        '<div class="wrap foot-in">' +
          '<div>' + brand + '<p class="foot-tag">' + esc(t.footerLine) + '</p></div>' +
          '<nav class="foot-links" aria-label="Footer">' + navLinksHtml + '</nav>' +
        '</div>' +
        '<div class="wrap foot-base">' +
          '<span>\u00A9 ' + year + ' ' + name + '. All rights reserved.</span>' +
          '<span>Website by Mobetta Digital</span>' +
        '</div>' +
      '</footer>';

    var todayScript =
      '<script>(function(){try{var d=(new Date().getDay()+6)%7;var r=document.querySelector(\'.hrow[data-day="\'+d+\'"]\');if(r)r.classList.add(\'today\');}catch(e){}})();<\/script>';

    var css = BASE_CSS + (TEMPLATE_CSS[d.template] || '');

    var bodyInner = header + '\n' +
      '<main>\n' + hero + '\n' + servicesHtml + '\n' + aboutHtml + '\n' + hoursHtml + '\n' + contactHtml + '\n</main>\n' +
      footer;

    lastBody = { template: d.template, bodyHtml: bodyInner };

    return '<!DOCTYPE html>\n' +
      '<html lang="en">\n' +
      '<head>\n' +
      '<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(title) + '</title>\n' +
      '<meta name="description" content="' + esc(description) + '">\n' +
      '<meta name="theme-color" content="#0E2E22">\n' +
      '<meta property="og:title" content="' + esc(title) + '">\n' +
      '<meta property="og:description" content="' + esc(description) + '">\n' +
      '<meta property="og:type" content="website">\n' +
      '<script type="application/ld+json">' + ldJson + '<\/script>\n' +
      '<style>' + css + '</style>\n' +
      '</head>\n' +
      '<body class="t-' + d.template + '">\n' +
      bodyInner + '\n' +
      todayScript + '\n' +
      '</body>\n' +
      '</html>';
  }

  function renderSite(input) {
    var d = normalize(input);
    return renderShell(d, TEMPLATES[d.template]);
  }

  /* Preview payload for preview.html: template key plus the body markup only. */
  function renderPreview(input) {
    var d = normalize(input);
    renderShell(d, TEMPLATES[d.template]);
    return lastBody;
  }

  return {
    TEMPLATES: TEMPLATES,
    DAYS: DAYS,
    normalize: normalize,
    sampleData: sampleData,
    renderSite: renderSite,
    renderPreview: renderPreview,
    hoursText: hoursText,
    slug: slug
  };
});
