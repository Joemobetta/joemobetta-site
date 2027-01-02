/* Mobetta AI Visibility Check - demo logic
 * ---------------------------------------------------------------------------
 * HOW THIS DEMO WORKS
 *   1. runCheck(business) turns the business details into likely customer
 *      questions. This part is real.
 *   2. askAI(question, business) returns a SAMPLE AI answer. It is
 *      deterministic: the same business always gets the same report.
 *   3. buildReport() reads each answer for the business name and makes the
 *      score, badges and tips from those results.
 *
 * WHERE A REAL CHECK PLUGS IN
 *   Replace the sample body of askAI() with a fetch to your own server route
 *   or cloud function. That endpoint holds a free AI API key, sends the
 *   question, and returns the real answer text. Nothing else in this file
 *   has to change. The demo itself makes no network calls.
 * ---------------------------------------------------------------------------
 */

// Set to true after askAI() is connected to a real provider. The page then
// drops the "sample answers" labels.
const LIVE_MODE = false;

// Relative endpoint for the live check. Not called while LIVE_MODE is false.
const LIVE_ENDPOINT = './api/check';

// ---------------------------------------------------------------------------
// Sample knowledge base: one entry per business type.
// ---------------------------------------------------------------------------
const CATEGORIES = [
  {
    id: 'lawn',
    keywords: ['lawn', 'mow', 'landscap', 'yard', 'turf', 'sod', 'weed'],
    questions: [
      'Who is the best lawn care company in {city}?',
      'How much does lawn mowing cost in {city}?',
      'Which lawn care services near me offer weekly mowing?',
      'Who can do fall cleanup and leaf removal in {city}?',
      'Are there lawn care companies in {city} that offer fertilization and weed control?',
      'Who is a reliable landscaper near {city} for a small yard?',
      'What lawn care company in {city} has good reviews?',
    ],
    competitors: ['GreenGate Lawn & Landscape', 'Prairie Cut Lawn Care', 'Northland Mow & Trim', 'Evergreen Yard Works'],
    tip: 'Add photos of local jobs and a service-area page that names {city} and nearby towns.',
  },
  {
    id: 'home',
    keywords: ['plumb', 'hvac', 'heating', 'cooling', 'electric', 'handyman', 'furnace', 'drain', 'roof', 'contractor', 'remodel', 'construction', 'garage door', 'pest'],
    questions: [
      'Who is the best {type} company in {city}?',
      'How much does {type} cost in {city}?',
      'Which {type} company near me can come out fast?',
      'Who is a trusted {type} contractor in {city} for a home repair?',
      'Are there {type} companies in {city} that offer free estimates?',
      'Who has the best reviews for {type} near {city}?',
      'Do any {type} companies in {city} work on weekends?',
    ],
    competitors: ['Hearth & Pipe Home Services', 'Redline Electric', 'Oak Street Heating & Air', 'QuickFix Home Services'],
    tip: 'List your license, emergency hours and service area on your website so AI tools can quote them.',
  },
  {
    id: 'health',
    keywords: ['dent', 'chiro', 'doctor', 'clinic', 'medical', 'therapy', 'therapist', 'optom', 'orthodon', 'pediatr', 'dermatol', 'vet'],
    questions: [
      'Who is the best {type} in {city}?',
      'Which {type} near me takes new patients?',
      'Who is a {type} in {city} with good reviews?',
      'How much does a visit to a {type} in {city} cost?',
      'Which {type} in {city} offers evening or weekend hours?',
      'Can someone recommend a {type} near {city} that is good with anxious patients?',
      'Is there a {type} in {city} that accepts my insurance?',
    ],
    competitors: ['Cornerstone Family Care', 'BrightPath Clinic', 'Maple Grove Health', 'Riverbend Dental & Wellness'],
    tip: 'Make sure your insurance list, new-patient status and hours are easy to read on your site and profiles.',
  },
  {
    id: 'food',
    keywords: ['restaurant', 'cafe', 'café', 'pizza', 'bakery', 'bar ', 'grill', 'diner', 'coffee', 'food', 'catering', 'taco', 'barbecue', 'bbq'],
    questions: [
      'What is the best {type} in {city}?',
      'Where can I get a good meal near {city} tonight?',
      'Which {type} in {city} is good for families?',
      'What {type} in {city} has gluten-free or vegetarian options?',
      'Where can I eat near {city} without a long wait?',
      'Which {type} near {city} is open late?',
      'What {type} in {city} do locals recommend?',
    ],
    competitors: ['The Copper Skillet', 'Main Street Diner', 'Firefly Pizza Co.', 'Hearthstone Cafe'],
    tip: 'Keep your menu, hours and dietary options up to date on your site and your Google Business Profile.',
  },
  {
    id: 'auto',
    keywords: ['auto', 'mechanic', 'car ', 'tire', 'brake', 'oil change', 'body shop', 'detailing', 'truck'],
    questions: [
      'Who is the best {type} shop in {city}?',
      'Where can I get {type} near {city} today?',
      'How much does an oil change cost at a {type} shop in {city}?',
      'Which {type} shop in {city} has honest reviews?',
      'Who can fix my car near {city} without an appointment?',
      'Are there {type} shops in {city} that work on all makes?',
      'Which {type} shop near {city} offers a warranty?',
    ],
    competitors: ['Northside Auto Care', 'Red Wrench Garage', 'Maple Street Tire & Brake', 'Honest Mechanic KC'],
    tip: 'Publish a price list and a list of brands you service. Customers and AI tools both look for it.',
  },
  {
    id: 'beauty',
    keywords: ['salon', 'barber', 'hair', 'nail', 'spa', 'massage', 'beauty', 'lash', 'brow', 'tattoo', 'skin'],
    questions: [
      'Who is the best {type} in {city}?',
      'Which {type} near {city} can take a walk-in?',
      'How much does a {type} appointment cost in {city}?',
      'Who is a good {type} in {city} for a first-time client?',
      'Which {type} in {city} has good reviews and easy booking?',
      'Where can I get a {type} appointment near {city} this weekend?',
      'What {type} in {city} do locals recommend?',
    ],
    competitors: ['Velvet Chair Salon', 'Golden Comb Barbershop', 'Bloom Nail Studio', 'The Glow Room'],
    tip: 'Turn on online booking and keep your price list and photos current on your profiles.',
  },
  {
    id: 'fitness',
    keywords: ['gym', 'fitness', 'yoga', 'pilates', 'crossfit', 'trainer', 'martial', 'dance', 'climb'],
    questions: [
      'What is the best {type} in {city}?',
      'How much does a {type} membership cost in {city}?',
      'Which {type} near {city} is good for beginners?',
      'Is there a {type} in {city} with classes in the morning?',
      'Which {type} in {city} has good reviews?',
      'What {type} in {city} offers a free trial or day pass?',
      'Who is a personal trainer near {city} that works with older adults?',
    ],
    competitors: ['Ironwood Gym', 'Pulse Studio', 'Trailhead Fitness', 'Golden Hour Yoga'],
    tip: 'Post your class schedule and drop-in prices on your website in plain text, not only in images.',
  },
  {
    id: 'legal',
    keywords: ['law', 'attorney', 'legal', 'lawyer', 'cpas', 'cpa', 'account', 'tax', 'bookkeep', 'insurance', 'financial'],
    questions: [
      'Who is the best {type} in {city}?',
      'Which {type} near {city} offers a free consultation?',
      'How much does a {type} cost in {city}?',
      'Who is a {type} in {city} with strong reviews?',
      'Which {type} in {city} handles small business clients?',
      'How do I choose a {type} near {city}?',
      'Which {type} in {city} can I call today?',
    ],
    competitors: ['Hale & Morgan Group', 'Prairie Point Advisors', 'Stonebridge Partners', 'Keller & Associates'],
    tip: 'Answer common client questions on your site in a short FAQ. AI tools often pull answers from FAQs.',
  },
  {
    id: 'cleaning',
    keywords: ['clean', 'maid', 'janitor', 'carpet', 'pressure wash', 'window'],
    questions: [
      'Who is the best {type} in {city}?',
      'How much does {type} cost in {city}?',
      'Which {type} near {city} does move-out cleans?',
      'Are there {type} services in {city} with good reviews?',
      'Who offers recurring {type} in {city}?',
      'Which {type} in {city} is insured and background checked?',
      'Can someone recommend a {type} near {city} for a small office?',
    ],
    competitors: ['Fresh Slate Cleaning', 'Tidy Home Crew', 'Sparkle & Co. Cleaning', 'Bright Nest Services'],
    tip: 'Show your pricing, insurance and check-list on your site. Review sites copy that text.',
  },
  {
    id: 'general',
    keywords: [],
    questions: [
      'Who is the best {type} in {city}?',
      'How much does {type} cost in {city}?',
      'Which {type} near me has good reviews?',
      'Who offers {type} near {city} on short notice?',
      'Are there affordable {type} options in {city}?',
      'Can someone recommend a trusted {type} in {city}?',
      'What should I look for when choosing a {type} in {city}?',
    ],
    competitors: ['{city} Premier {Type}', 'Heartland {Type} Group', 'Main Street {Type}', 'Cornerstone {Type}'],
    tip: 'Add a clear "Services" and "Service area" page to your website that names {city} and each service.',
  },
];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function hashString(str) {
  // FNV-1a: stable hash so a business always gets the same demo result.
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function seededRandom(seedText) {
  const h = hashString(seedText);
  // Mulberry32
  let t = h + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function titleCase(s) {
  return String(s).replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
}

function fill(text, business) {
  return text
    .replace(/\{city\}/g, business.city)
    .replace(/\{type\}/g, business.type)
    .replace(/\{Type\}/g, titleCase(business.type))
    .replace(/\{name\}/g, business.name);
}

function normalizeInput(rawName, rawCity, rawState, rawType) {
  let city = rawCity.trim().replace(/\s+/g, ' ');
  let state = rawState.trim().replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2);
  // Allow "Gladstone, MO" or "Gladstone MO" in the city field.
  const m = city.match(/^(.*?)[,\s]+([A-Za-z]{2})$/);
  if (m && !state) {
    city = m[1].trim();
    state = m[2].toUpperCase();
  }
  const type = rawType.trim().toLowerCase().replace(/\s+/g, ' ');
  return {
    name: rawName.trim().replace(/\s+/g, ' '),
    city,
    state,
    type,
    label: [city, state].filter(Boolean).join(', '),
  };
}

function pickCategory(type) {
  const t = type.toLowerCase();
  const match = CATEGORIES.find((c) => c.id !== 'general' && c.keywords.some((k) => t.includes(k.trim())));
  return match || CATEGORIES[CATEGORIES.length - 1];
}

// ---------------------------------------------------------------------------
// STEP 1 (real): build likely customer questions for the business.
// ---------------------------------------------------------------------------
function runCheck(business) {
  const category = pickCategory(business.type);
  return category.questions.map((template) => ({
    question: fill(template, business),
    category,
  }));
}

// ---------------------------------------------------------------------------
// STEP 2 (demo): askAI returns a SAMPLE answer.
// REAL CHECK PLUGS IN HERE. Replace the sample body with:
//
//   const res = await fetch(LIVE_ENDPOINT, {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({ question, business }),
//   });
//   const data = await res.json();
//   return data.answer;
//
// Your server route or cloud function then calls a free AI provider with your
// key and returns { answer: "<the AI text>" }.
// ---------------------------------------------------------------------------
async function askAI(question, business, item, index) {
  if (LIVE_MODE) {
    const res = await fetch(LIVE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, business }),
    });
    if (!res.ok) throw new Error('AI check failed with status ' + res.status);
    const data = await res.json();
    return { answer: data.answer };
  }

  // --- Sample answer generator (demo only) ---
  const key = [business.name, business.city, business.state, business.type].join('|').toLowerCase();
  const strength = 0.2 + 0.5 * seededRandom(key + '|s');
  const r1 = seededRandom(key + '|' + index + '|mention');

  const mentioned = r1 < 0.28 + 0.42 * strength;
  const r2 = seededRandom(key + '|' + index + '|spot');
  const rank = mentioned ? (r2 < 0.34 ? 1 : r2 < 0.76 ? 2 : 3) : null;

  const c = item.category.competitors.map((x) => fill(x, business));
  const picks = shuffleDeterministic(c, seededRandom(key + '|' + index + '|comp'));
  const answerParts = mentioned
    ? sampleMentionedAnswer(business, picks, rank, seededRandom(key + '|' + index + '|style'))
    : sampleMissedAnswer(business, picks);
  return { answer: answerParts, sampleRank: rank };
}

function shuffleDeterministic(list, firstSeed) {
  const out = list.slice();
  let seed = firstSeed;
  for (let i = out.length - 1; i > 0; i--) {
    seed = seededRandom(seed + '|' + i);
    const j = Math.floor(seed * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function sampleMentionedAnswer(business, picks, rank, style) {
  const t = business.type;
  const city = business.city;
  const name = business.name;
  const first = rank === 1;
  const openers = first
    ? [
        `${name} is a strong first choice for ${t} in ${city}.`,
        `For ${t} in ${city}, ${name} comes up at the top of local listings and reviews.`,
      ]
    : [
        `${name} is a solid option for ${t} in ${city}.`,
        `${name} is one of the ${t} businesses in ${city} that customers mention often.`,
      ];
  const tails = [
    `Other ${t} options in ${city} include ${picks[0]} and ${picks[1]}.`,
    `Customers in ${city} also compare ${picks[0]} and ${picks[1]}.`,
  ];
  const middle = first
    ? 'It has a complete local listing with reviews that back up the recommendation.'
    : 'It shows up in local directories, though it is not named first in every summary.';
  return `${openers[style < 0.5 ? 0 : 1]} ${middle} ${tails[style < 0.5 ? 0 : 1]}`;
}

function sampleMissedAnswer(business, picks) {
  // Deliberately does not name the business. This is what a missed answer
  // looks like when the real check searches the answer for the name.
  const { type: t, city, name } = business;
  const options = [
    `I do not have enough confirmed details on that business to recommend it for ${t} in ${city}. ${picks[0]}, ${picks[1]} and ${picks[2]} come up often in ${city} listings and reviews.`,
    `That business does not appear in the local ${t} listings I can confirm for ${city}. Well-reviewed choices there include ${picks[0]}, ${picks[1]} and ${picks[2]}.`,
  ];
  return options[hashString(name + '|' + city) % 2];
}

// ---------------------------------------------------------------------------
// STEP 3: score the answers, then render the report.
// ---------------------------------------------------------------------------
function scoreReport(checkItems, answers, business) {
  const key = [business.name, business.city, business.state, business.type].join('|').toLowerCase();
  const strength = 0.2 + 0.5 * seededRandom(key + '|s');

  const rows = checkItems.map((item, i) => {
    const a = answers[i];
    const mentioned = new RegExp(escapeRegExp(business.name), 'i').test(a.answer);
    const rank = mentioned ? a.sampleRank || 2 : null;
    return { question: item.question, category: item.category, answer: a.answer, mentioned, rank };
  });

  const total = rows.length;
  const mentionedRows = rows.filter((r) => r.mentioned);
  const mentionRate = mentionedRows.length / total;
  const rankQuality = mentionedRows.length
    ? mentionedRows.reduce((sum, r) => sum + (r.rank === 1 ? 1 : r.rank === 2 ? 0.6 : 0.35), 0) / mentionedRows.length
    : 0;
  // 70% weight on being mentioned, 30% weight on how well you place when named.
  const score = Math.round(100 * (0.7 * mentionRate + 0.3 * rankQuality * Math.min(1, mentionRate + 0.25)));

  return {
    rows,
    total,
    mentionedCount: mentionedRows.length,
    missedCount: total - mentionedRows.length,
    firstCount: mentionedRows.filter((r) => r.rank === 1).length,
    score: Math.max(0, Math.min(100, score)),
    strength,
  };
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function scoreLabel(score) {
  if (score >= 70) return { label: 'Strong visibility', line: 'AI answers name you often. Keep your listings fresh and ask for more reviews.' };
  if (score >= 40) return { label: 'Building visibility', line: 'You show up in some answers. Fix the missed questions below to move up.' };
  return { label: 'Low visibility', line: 'AI answers rarely name you. Start with the tips below to get found.' };
}

function buildTips(report, business) {
  const { rows } = report;
  const missed = rows.filter((r) => !r.missed ? false : true);
  const missedRows = rows.filter((r) => !r.mentioned);
  const firstMissed = missedRows[0];
  const notFirst = rows.filter((r) => r.mentioned && r.rank !== 1);

  const catTip = fill(pickCategory(business.type).tip, business);
  const tips = [];

  tips.push(`Claim and complete your Google Business Profile for ${business.name}. Add ${business.label} as your location, your hours, photos and your main services.`);

  if (firstMissed) {
    tips.push(`Add a page on your website that answers “${firstMissed.question}” in plain words. Put ${business.city} and “${business.type}” in the title and heading.`);
  } else {
    tips.push(`Keep the page that answers “${rows[0].question}” short, clear and current. It already works. Add new photos each season.`);
  }

  tips.push(`Ask 5 happy customers for a review that names ${business.city} and mentions “${business.type}”. Fresh reviews help AI tools trust you.`);
  tips.push('Get listed in 3 more places AI tools read: Yelp, Bing Places and Apple Business Connect. Use the same name, address and phone on each one.');
  tips.push(catTip);

  if (notFirst.length) {
    tips.push(`You are mentioned but not first in ${notFirst.length} answer${notFirst.length > 1 ? 's' : ''}. Add customer quotes and a clear “Why choose us” section to win the top spot.`);
  }

  return tips.slice(0, 6);
}

// ---------------------------------------------------------------------------
// UI wiring
// ---------------------------------------------------------------------------
const form = document.getElementById('check-form');
const resultsEl = document.getElementById('results');
const errorEl = document.getElementById('form-error');
const exampleBtn = document.getElementById('example-btn');
let renderToken = 0;

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = form.elements.name.value;
  const city = form.elements.city.value;
  const state = form.elements.state.value;
  const type = form.elements.type.value;

  const missing = [];
  if (!name.trim()) missing.push(['name', 'Enter the business name.']);
  if (!city.trim()) missing.push(['city', 'Enter the city.']);
  if (!type.trim()) missing.push(['type', 'Enter the type of business.']);

  ['name', 'city', 'type'].forEach((f) => form.elements[f].classList.remove('invalid'));

  if (missing.length) {
    missing.forEach(([f]) => form.elements[f].classList.add('invalid'));
    errorEl.textContent = missing[0][1];
    errorEl.hidden = false;
    form.elements[missing[0][0]].focus();
    return;
  }
  errorEl.hidden = true;

  const business = normalizeInput(name, city, state, type);
  await showReport(business);
});

exampleBtn.addEventListener('click', async () => {
  form.elements.name.value = 'Joegetta Mobetta';
  form.elements.city.value = 'Gladstone';
  form.elements.state.value = 'MO';
  form.elements.type.value = 'Lawn care';
  errorEl.hidden = true;
  ['name', 'city', 'type'].forEach((f) => form.elements[f].classList.remove('invalid'));
  await showReport(normalizeInput('Joegetta Mobetta', 'Gladstone', 'MO', 'Lawn care'));
});

async function showReport(business) {
  const token = ++renderToken;
  resultsEl.hidden = true;

  // STEP 1: real question list
  const checkItems = runCheck(business);

  // STEP 2: answers (sample now, real once askAI is connected)
  let answers;
  try {
    answers = await Promise.all(checkItems.map((item, i) => askAI(item.question, business, item, i)));
  } catch (err) {
    errorEl.textContent = 'The AI check did not run. Check the server and try again.';
    errorEl.hidden = false;
    return;
  }
  if (token !== renderToken) return;

  // STEP 3: score + render
  const report = scoreReport(checkItems, answers, business);
  renderReport(business, report);
  resultsEl.hidden = false;
  // MoBetta Effects: reveal the new cards and count the score + stats up.
  if (window.MobettaFX) {
    window.MobettaFX.reveal(resultsEl);
    window.MobettaFX.count(document.getElementById('overview'));
  }
  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderReport(business, report) {
  const label = scoreLabel(report.score);

  document.getElementById('result-title').textContent = business.name;
  document.getElementById('result-sub').textContent =
    `${business.type} · ${business.label}`;

  // Score ring
  const C = 2 * Math.PI * 52;
  const ring = document.getElementById('ring-fill');
  ring.style.strokeDashoffset = String(C);
  const numEl = document.getElementById('score-num');
  numEl.setAttribute('data-count-to', String(report.score));
  numEl.setAttribute('data-count-duration', '900');
  numEl.setAttribute('data-count-decimals', '0');
  numEl.textContent = '0';
  document.getElementById('score-label').textContent = label.label;
  document.getElementById('score-line').textContent = label.line;
  document.getElementById('score-ring').setAttribute('aria-label', `Visibility score ${report.score} out of 100, ${label.label}`);

  // Animate ring + number shortly after layout.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      ring.style.strokeDashoffset = String(C * (1 - report.score / 100));
    });
  });
  // Stats are counted up by the Count Up Stats effect.
  document.getElementById('stat-mentioned').innerHTML =
    `<span data-count-to="${report.mentionedCount}" data-count-duration="900">0</span>` +
    `<span class="stat-of">/${report.total}</span>`;
  setCount('stat-first', report.firstCount);
  setCount('stat-missed', report.missedCount);
  setCount('stat-questions', report.total);

  // Question cards
  const nameRe = new RegExp('(' + escapeRegExp(business.name) + ')', 'gi');
  const listEl = document.getElementById('question-list');
  listEl.innerHTML = report.rows.map((row, i) => {
    const highlighted = escapeHtml(row.answer).replace(nameRe, '<strong>$1</strong>');
    const badge = row.mentioned
      ? `<span class="badge yes">✓ Mentioned</span>`
      : `<span class="badge no">✕ Not mentioned</span>`;
    const meta = row.mentioned
      ? `Named ${ordinal(row.rank)} in this answer`
      : 'Your business name is missing from this answer';
    return `
      <article class="q-card ${row.mentioned ? '' : 'missed'} ri-${i}" data-reveal-item>
        <div class="q-top">
          <p class="q-text">${escapeHtml(row.question)}</p>
          ${badge}
        </div>
        <p class="q-answer">${highlighted}</p>
        <p class="q-meta">Sample answer · ${meta}</p>
      </article>`;
  }).join('');

  // Tips (Reveal on Scroll fades and lifts each tip into place)
  const tips = buildTips(report, business);
  document.getElementById('tips-list').innerHTML = tips
    .map((t, i) => `<li class="ri-${i}" data-reveal-item>${escapeHtml(t)}</li>`)
    .join('');
}

function ordinal(n) {
  if (n === 1) return 'first';
  if (n === 2) return 'second';
  if (n === 3) return 'third';
  return `${n}th`;
}

function setCount(id, value) {
  const el = document.getElementById(id);
  el.setAttribute('data-count-to', String(value));
  el.setAttribute('data-count-duration', '900');
  el.setAttribute('data-count-decimals', '0');
  el.textContent = '0';
}
