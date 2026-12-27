/* astro-id.js — Astro ID: attribute bars, element advice and roast lines.
 * Shared by /birth-chart/ (Astro ID card + share card) and /element-battle/.
 * Pure data + pure functions: no DOM, no network, no dependencies.
 * All tables are fixed and deterministic — the same chart always produces
 * the same Astro ID, so a screenshot is always reproducible.
 */
(function (root) {
  'use strict';

  var SIGN_NAMES = [
    'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
    'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
  ];

  /* ------------------------------------------------------------ attributes */

  // Indexed by zodiac sign (0 = Aries … 11 = Pisces), 0–10 each.
  // A chart's score is the mean of the Sun, Moon and Rising rows → 0–10.
  var ATTR_KEYS = ['CHAOS', 'LOYALTY', 'SPITE', 'SOFTNESS'];
  var ATTR_TABLE = {
    CHAOS:    [8, 2, 9, 4, 6, 2, 3, 5, 9, 2, 8, 7],
    LOYALTY:  [6, 9, 4, 9, 8, 7, 6, 10, 4, 8, 4, 6],
    SPITE:    [6, 8, 5, 9, 5, 7, 4, 10, 3, 8, 5, 5],
    SOFTNESS: [3, 6, 4, 10, 4, 3, 6, 3, 4, 2, 3, 10]
  };

  // One-line reading for each attribute band.
  var ATTR_BAND = {
    CHAOS:    [[3, 'creature of habit'], [6, 'mostly predictable'], [10, 'walking chaos']],
    LOYALTY:  [[3, 'hard to keep'], [6, 'selectively loyal'], [10, 'ridiculously loyal']],
    SPITE:    [[3, 'lets it go'], [6, 'keeps a short list'], [10, 'never forgets a name']],
    SOFTNESS: [[3, 'sharp edges'], [6, 'soft inside, spiky outside'], [10, 'will cry at a car ad']]
  };

  function attrs(sunIdx, moonIdx, risingIdx) {
    var out = {};
    ATTR_KEYS.forEach(function (k) {
      var row = ATTR_TABLE[k];
      var v = (row[sunIdx] + row[moonIdx] + row[risingIdx]) / 3;
      out[k] = Math.round(v * 10) / 10;
    });
    return out;
  }

  function attrBand(key, value) {
    var bands = ATTR_BAND[key];
    for (var i = 0; i < bands.length; i++) {
      if (value <= bands[i][0]) return bands[i][1];
    }
    return bands[bands.length - 1][1];
  }

  /* -------------------------------------------------------- element advice */

  var EL_ORDER = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];

  // Short imperative — written to be glued after "You're missing Wood and Water."
  var EL_ADVICE = {
    Wood:  'Get a plant.',
    Fire:  'Get some sun.',
    Earth: 'Go stand on dirt.',
    Metal: 'Clean your desk.',
    Water: 'Take a bath.'
  };

  function listEn(names) {
    if (names.length === 0) return '';
    if (names.length === 1) return names[0];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  // elements: {Wood:n, Fire:n, Earth:n, Metal:n, Water:n}
  function elementAdvice(elements) {
    var missing = [], weakest = null, low = 99;
    EL_ORDER.forEach(function (k) {
      var n = elements[k] || 0;
      if (n === 0) missing.push(k);
      if (n < low) { low = n; weakest = k; }
    });
    if (missing.length === 0) {
      return 'Nothing missing — all five elements are on the board. Weakest is ' + weakest +
        ' (' + low + '). ' + EL_ADVICE[weakest];
    }
    var s = 'You\u2019re missing ' + listEn(missing) + '. ';
    missing.forEach(function (k) { s += EL_ADVICE[k] + ' '; });
    return s.replace(/\s+$/, '');
  }

  function missingElements(elements) {
    return EL_ORDER.filter(function (k) { return !(elements[k] || 0); });
  }

  /* ------------------------------------------------------------------ roast */

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  var ROAST = {
    sun: [
      /* Aries   */ 'You have never finished an argument you started — you got bored and called it a win.',
      /* Taurus  */ 'You call it \u201cstability\u201d. Your friends call it \u201cyou haven\u2019t moved that plant since 2019\u201d.',
      /* Gemini  */ 'You hold three opinions at once and you\u2019re delivering all of them right now.',
      /* Cancer  */ 'You remember the exact date of a compliment someone gave you in 2014.',
      /* Leo     */ 'You\u2019d rather be disliked for the right reasons than forgotten for none.',
      /* Virgo   */ 'You saw the typo before you saw the headline.',
      /* Libra   */ 'You\u2019ve been \u201cabout to say something\u201d since Tuesday.',
      /* Scorpio */ 'You forgive once, on paper, with a copy filed somewhere safe.',
      /* Sag     */ 'Your plan is a direction. Your direction changes at every exit.',
      /* Cap     */ 'You made a five-year plan at nineteen and you resent anyone who didn\u2019t.',
      /* Aquarius*/ 'You love humanity. It\u2019s the individual humans that are the problem.',
      /* Pisces  */ 'You cried at a commercial. It wasn\u2019t even a sad one.'
    ],
    moon: [
      /* Aries   */ 'Your feelings have a two-minute fuse and a very long tail.',
      /* Taurus  */ 'You are perfectly calm right up until someone moves your chair.',
      /* Gemini  */ 'You think your feelings out loud until one of them holds still long enough to be true.',
      /* Cancer  */ 'You cry in private and then call it \u201cprocessing\u201d.',
      /* Leo     */ 'You need to be one person\u2019s favourite. Not everyone\u2019s — one person\u2019s is enough.',
      /* Virgo   */ 'You don\u2019t have a feeling about it until you\u2019ve fixed it first.',
      /* Libra   */ 'You can\u2019t be angry alone — you need someone to be angry at.',
      /* Scorpio */ 'You\u2019ve already had this conversation in your head, and you didn\u2019t like the ending.',
      /* Sag     */ 'You process by leaving.',
      /* Cap     */ 'You have feelings — you just put them on a calendar and then missed the appointment.',
      /* Aquarius*/ 'You understand your feelings. That is not the same as letting anyone watch you have them.',
      /* Pisces  */ 'You absorb the mood of everyone in the room and then wonder whose it is.'
    ],
    rising: [
      /* Aries   */ 'People think you\u2019re about to start something. They\u2019re right.',
      /* Taurus  */ 'You arrive slowly and everyone still waits.',
      /* Gemini  */ 'You look like you know everyone. You almost do.',
      /* Cancer  */ 'Strangers think you\u2019re soft. Then you hand them the bill.',
      /* Leo     */ 'You walk into a room as if the lights were installed for you.',
      /* Virgo   */ 'You look like the most put-together person in the room, and it costs you sleep.',
      /* Libra   */ 'You\u2019re the nice one. People are genuinely surprised when you\u2019re not.',
      /* Scorpio */ 'You make strangers want to confess things.',
      /* Sag     */ 'You look like you\u2019re on the way somewhere better, and people follow.',
      /* Cap     */ 'You look like you\u2019re evaluating them. You are.',
      /* Aquarius*/ 'You look like you\u2019d rather be somewhere else — politely.',
      /* Pisces  */ 'You look like you\u2019d listen. You will, and you\u2019ll remember.'
    ],
    stem: {
      '甲': 'You grow straight up whether or not anyone asked you to.',
      '乙': 'You get to the light around the obstacles, not through them.',
      '丙': 'You walk into a room and the room gets louder.',
      '丁': 'You\u2019re the one they come to when it\u2019s dark — and it burns you down.',
      '戊': 'You don\u2019t move. People build their lives on that.',
      '己': 'You feed everyone and forget to leave anything for yourself.',
      '庚': 'You\u2019d rather cut straight than talk around it.',
      '辛': 'You\u2019d rather be rare than liked.',
      '壬': 'You look calm from the top and you take everything with you.',
      '癸': 'You get everywhere — quietly, sideways, and into the ground.'
    }
  };

  var STEM_NICK = {
    '甲': ['Jia', 'Wood', 'The Tree'], '乙': ['Yi', 'Wood', 'The Vine'],
    '丙': ['Bing', 'Fire', 'The Sun'], '丁': ['Ding', 'Fire', 'The Candle'],
    '戊': ['Wu', 'Earth', 'The Mountain'], '己': ['Ji', 'Earth', 'The Field'],
    '庚': ['Geng', 'Metal', 'The Blade'], '辛': ['Xin', 'Metal', 'The Jewel'],
    '壬': ['Ren', 'Water', 'The Ocean'], '癸': ['Gui', 'Water', 'The Rain']
  };

  // sunIdx / moonIdx / risingIdx: 0–11. gan: one of the ten stems, or null.
  function roast(sunIdx, moonIdx, risingIdx, gan) {
    return {
      sun: ROAST.sun[sunIdx],
      moon: ROAST.moon[moonIdx],
      rising: ROAST.rising[risingIdx],
      stem: gan && ROAST.stem[gan] ? ROAST.stem[gan] : ''
    };
  }

  root.AstroID = {
    SIGN_NAMES: SIGN_NAMES,
    ATTR_KEYS: ATTR_KEYS,
    ATTR_TABLE: ATTR_TABLE,
    EL_ORDER: EL_ORDER,
    STEM_NICK: STEM_NICK,
    ROAST: ROAST,
    attrs: attrs,
    attrBand: attrBand,
    elementAdvice: elementAdvice,
    missingElements: missingElements,
    roast: roast,
    cap: cap
  };
})(typeof window !== 'undefined' ? window : this);
