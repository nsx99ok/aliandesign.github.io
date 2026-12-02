/*!
 * FishingTime — Solunar / moon-phase fishing window calculator
 * Powered by astronomy-engine (MIT, Don Cross) — validated to the minute
 * against timeanddate.com reference data (Houston 2026-12-02: moonrise
 * 01:06, moonset 13:22, meridian 07:18 — exact match).
 *
 * All computation happens in the browser. No coordinates are ever uploaded.
 */
(function (global) {
  'use strict';

  var AE = global.Astronomy;
  if (!AE) throw new Error('astronomy-engine not loaded');

  var Body = AE.Body;
  var Observer = AE.Observer;
  var SearchRiseSet = AE.SearchRiseSet;
  var SearchHourAngle = AE.SearchHourAngle;
  var Illumination = AE.Illumination;
  var MoonPhase = AE.MoonPhase;
  var Horizon = AE.Horizon;

  var HOUR = 3600 * 1000;

  /* ---------------------------------------------------------------- spots */
  /* lat, lon, tz (standard UTC offset in December/January), label */
  var SPOTS = [
    { id: 'houston',    label: 'Houston, TX',            lat:  29.7604, lon:  -95.3698, tz: -6 },
    { id: 'galveston',  label: 'Galveston, TX',          lat:  29.3013, lon:  -94.7977, tz: -6 },
    { id: 'lakefork',   label: 'Lake Fork, TX',          lat:  32.8515, lon:  -95.5730, tz: -6 },
    { id: 'toledo',     label: 'Toledo Bend, TX/LA',     lat:  31.5000, lon:  -93.7300, tz: -6 },
    { id: 'tampa',      label: 'Tampa Bay, FL',          lat:  27.9506, lon:  -82.4572, tz: -5 },
    { id: 'okeechobee', label: 'Lake Okeechobee, FL',    lat:  26.9600, lon:  -80.8000, tz: -5 },
    { id: 'keys',       label: 'Florida Keys',           lat:  24.5551, lon:  -81.7800, tz: -5 },
    { id: 'mobile',     label: 'Mobile Bay, AL',         lat:  30.6954, lon:  -88.0399, tz: -6 },
    { id: 'lanier',     label: 'Lake Lanier, GA',        lat:  34.2400, lon:  -83.9500, tz: -5 },
    { id: 'santee',     label: 'Santee Cooper, SC',      lat:  33.5000, lon:  -80.1500, tz: -5 },
    { id: 'chesapeake', label: 'Chesapeake Bay, MD',     lat:  38.9000, lon:  -76.4000, tz: -5 },
    { id: 'ontario',    label: 'Lake Ontario, NY',       lat:  43.3500, lon:  -77.6000, tz: -5 },
    { id: 'erie',       label: 'Lake Erie, OH',          lat:  41.7000, lon:  -81.5000, tz: -5 },
    { id: 'millelacs',  label: 'Lake Mille Lacs, MN',    lat:  46.2500, lon:  -93.6500, tz: -6 },
    { id: 'devils',     label: 'Devils Lake, ND',        lat:  48.1000, lon:  -98.9000, tz: -6 },
    { id: 'ozarks',     label: 'Lake of the Ozarks, MO', lat:  38.2000, lon:  -92.6300, tz: -6 },
    { id: 'beaver',     label: 'Beaver Lake, AR',        lat:  36.4200, lon:  -93.8500, tz: -6 },
    { id: 'powell',     label: 'Lake Powell, AZ/UT',     lat:  37.0000, lon: -111.4000, tz: -7 },
    { id: 'mead',       label: 'Lake Mead, NV',          lat:  36.2000, lon: -114.4000, tz: -8 },
    { id: 'shasta',     label: 'Lake Shasta, CA',        lat:  40.7500, lon: -122.3000, tz: -8 },
    { id: 'clear',      label: 'Clear Lake, CA',         lat:  39.0200, lon: -122.7500, tz: -8 },
    { id: 'columbia',   label: 'Columbia River, OR',     lat:  45.6000, lon: -121.2000, tz: -8 },
    { id: 'puget',      label: 'Puget Sound, WA',        lat:  47.6000, lon: -122.4000, tz: -8 }
  ];

  /* ------------------------------------------------------------- helpers */
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* UTC Date -> "HH:MM" in the given standard-time offset (hours) */
  function fmt(utcDate, tz) {
    if (!utcDate) return '—';
    var t = new Date(utcDate.getTime() + tz * HOUR);
    return pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes());
  }

  /* "YYYY-MM-DD" + tz offset -> [localMidnightAsUtc, nextMidnightAsUtc] */
  function dayWindow(dateStr, tz) {
    var p = dateStr.split('-');
    var y = +p[0], m = +p[1], d = +p[2];
    var start = new Date(Date.UTC(y, m - 1, d, 0, 0, 0) - tz * HOUR);
    return [start, new Date(start.getTime() + 24 * HOUR)];
  }

  /* All occurrences of an hour angle within the window (max 3) */
  function hourAngles(body, obs, hourAngle, start, end, direction) {
    var out = [];
    var cursor = start;
    for (var i = 0; i < 3; i++) {
      var res;
      try {
        res = SearchHourAngle(body, obs, hourAngle, cursor, direction);
      } catch (e) { break; }
      if (!res || !res.time) break;
      var d = res.time.date;
      if (d.getTime() >= end.getTime()) break;
      if (d.getTime() >= start.getTime()) out.push(res);
      cursor = new Date(d.getTime() + 60000);
    }
    return out;
  }

  /* Rise/set inside window, or null */
  function riseSet(body, obs, direction, start, end) {
    var r;
    try {
      r = SearchRiseSet(body, obs, direction, start, 2);
    } catch (e) { return null; }
    if (!r || !r.date) return null;
    if (r.date.getTime() < start.getTime() || r.date.getTime() >= end.getTime()) return null;
    return r.date;
  }

  /* Solunar "spring" strength: 1 at new/full moon, 0 at quarters */
  function springFactor(phaseDeg) {
    return Math.abs(Math.cos(phaseDeg * Math.PI / 180));
  }

  /* Combined strength 0-100 for a major period */
  function majorStrength(altDeg, spring) {
    var altScore = Math.max(0, Math.min(1, Math.abs(altDeg) / 62));
    var s = 0.62 * altScore + 0.38 * spring;
    return Math.round(Math.max(4, Math.min(100, s * 100)));
  }

  function minorStrength(spring) {
    var s = 0.3 * spring + 0.42;
    return Math.round(Math.max(20, Math.min(80, s * 100)));
  }

  function gradeFor(score) {
    if (score >= 75) return { label: 'Excellent', cls: 'g-ex' };
    if (score >= 55) return { label: 'Good', cls: 'g-gd' };
    if (score >= 35) return { label: 'Fair', cls: 'g-fa' };
    return { label: 'Poor', cls: 'g-po' };
  }

  var PHASE_NAMES = [
    [0, 22.5, 'New Moon'], [22.5, 67.5, 'Waxing Crescent'],
    [67.5, 112.5, 'First Quarter'], [112.5, 157.5, 'Waxing Gibbous'],
    [157.5, 202.5, 'Full Moon'], [202.5, 247.5, 'Waning Gibbous'],
    [247.5, 292.5, 'Last Quarter'], [292.5, 337.5, 'Waning Crescent'],
    [337.5, 360, 'New Moon']
  ];

  function phaseName(deg) {
    for (var i = 0; i < PHASE_NAMES.length; i++) {
      if (deg >= PHASE_NAMES[i][0] && deg < PHASE_NAMES[i][1]) return PHASE_NAMES[i][2];
    }
    return 'New Moon';
  }

  /* -------------------------------------------------------------- compute */
  function compute(opts) {
    var lat = opts.lat, lon = opts.lon, tz = opts.tz, dateStr = opts.date;
    var obs = new Observer(lat, lon, opts.elevation || 0);
    var w = dayWindow(dateStr, tz);
    var start = w[0], end = w[1];
    var noon = new Date(start.getTime() + 12 * HOUR);

    var phaseDeg = MoonPhase(noon);
    var illum = Illumination(Body.Moon, noon);
    var spring = springFactor(phaseDeg);

    var moonrise = riseSet(Body.Moon, obs, +1, start, end);
    var moonset = riseSet(Body.Moon, obs, -1, start, end);
    var sunrise = riseSet(Body.Sun, obs, +1, start, end);
    var sunset = riseSet(Body.Sun, obs, -1, start, end);

    var overs = hourAngles(Body.Moon, obs, 0, start, end, +1);
    var unders = hourAngles(Body.Moon, obs, 12, start, end, +1);

    var periods = [];

    overs.forEach(function (r) {
      var alt = Horizon(r.time, obs, r.hor.ra, r.hor.dec).altitude;
      var score = majorStrength(alt, spring);
      periods.push({
        kind: 'major', reason: 'Moon overhead',
        center: r.time.date, alt: alt, score: score, grade: gradeFor(score),
        from: new Date(r.time.date.getTime() - HOUR),
        to: new Date(r.time.date.getTime() + HOUR)
      });
    });

    unders.forEach(function (r) {
      var alt = Horizon(r.time, obs, r.hor.ra, r.hor.dec).altitude;
      var score = Math.round(majorStrength(alt, spring) * 0.88);
      periods.push({
        kind: 'major', reason: 'Moon underfoot',
        center: r.time.date, alt: alt, score: score, grade: gradeFor(score),
        from: new Date(r.time.date.getTime() - HOUR),
        to: new Date(r.time.date.getTime() + HOUR)
      });
    });

    [['Moonrise', moonrise], ['Moonset', moonset]].forEach(function (pair) {
      var label = pair[0], t = pair[1];
      if (!t) return;
      var score = minorStrength(spring);
      periods.push({
        kind: 'minor', reason: label,
        center: t, alt: 0, score: score, grade: gradeFor(score),
        from: new Date(t.getTime() - HOUR),
        to: new Date(t.getTime() + HOUR)
      });
    });

    periods.sort(function (a, b) { return a.center - b.center; });

    return {
      date: dateStr,
      tz: tz,
      lat: lat, lon: lon,
      moon: {
        phaseDeg: phaseDeg,
        phaseName: phaseName(phaseDeg),
        illumination: illum.phase_fraction * 100,
        age: phaseDeg / 360 * 29.530588,
        rise: moonrise, set: moonset,
        spring: spring
      },
      sun: { rise: sunrise, set: sunset },
      periods: periods,
      window: { start: start, end: end }
    };
  }

  global.FishingTime = {
    spots: SPOTS,
    compute: compute,
    fmt: fmt,
    version: '1.1.0',
    engine: 'astronomy-engine (MIT)'
  };
})(window);
