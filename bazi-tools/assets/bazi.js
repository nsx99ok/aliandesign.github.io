/* BaZi calculator — core logic
 * Depends on lunar.js (lunar-javascript v1.7.8, UMD, MIT) loaded before this file.
 * Exposes window.BaZi. No globals beyond that single namespace.
 */
(function (root) {
  'use strict';

  /* ---------------------------------------------------------------- tables */

  // Stem: pinyin, element, polarity
  var GAN = {
    '甲': { pinyin: 'Jiǎ',   en: 'Jia', element: 'Wood',  pol: 'Yang' },
    '乙': { pinyin: 'Yǐ',    en: 'Yi',  element: 'Wood',  pol: 'Yin'  },
    '丙': { pinyin: 'Bǐng',  en: 'Bing', element: 'Fire',  pol: 'Yang' },
    '丁': { pinyin: 'Dīng',  en: 'Ding', element: 'Fire',  pol: 'Yin'  },
    '戊': { pinyin: 'Wù',    en: 'Wu',  element: 'Earth', pol: 'Yang' },
    '己': { pinyin: 'Jǐ',    en: 'Ji',  element: 'Earth', pol: 'Yin'  },
    '庚': { pinyin: 'Gēng',  en: 'Geng', element: 'Metal', pol: 'Yang' },
    '辛': { pinyin: 'Xīn',   en: 'Xin', element: 'Metal', pol: 'Yin'  },
    '壬': { pinyin: 'Rén',   en: 'Ren', element: 'Water', pol: 'Yang' },
    '癸': { pinyin: 'Guǐ',   en: 'Gui', element: 'Water', pol: 'Yin'  }
  };

  // Branch: pinyin, element, zodiac animal
  var ZHI = {
    '子': { pinyin: 'Zǐ',   en: 'Zi',   element: 'Water', animal: 'Rat'     },
    '丑': { pinyin: 'Chǒu', en: 'Chou', element: 'Earth', animal: 'Ox'      },
    '寅': { pinyin: 'Yín',  en: 'Yin',  element: 'Wood',  animal: 'Tiger'   },
    '卯': { pinyin: 'Mǎo',  en: 'Mao',  element: 'Wood',  animal: 'Rabbit'  },
    '辰': { pinyin: 'Chén', en: 'Chen', element: 'Earth', animal: 'Dragon'  },
    '巳': { pinyin: 'Sì',   en: 'Si',   element: 'Fire',  animal: 'Snake'   },
    '午': { pinyin: 'Wǔ',   en: 'Wu',   element: 'Fire',  animal: 'Horse'   },
    '未': { pinyin: 'Wèi',  en: 'Wei',  element: 'Earth', animal: 'Goat'    },
    '申': { pinyin: 'Shēn', en: 'Shen', element: 'Metal', animal: 'Monkey'  },
    '酉': { pinyin: 'Yǒu',  en: 'You',  element: 'Metal', animal: 'Rooster' },
    '戌': { pinyin: 'Xū',   en: 'Xu',   element: 'Earth', animal: 'Dog'     },
    '亥': { pinyin: 'Hài',  en: 'Hai',  element: 'Water', animal: 'Pig'     }
  };

  // Ten Gods — the accepted English renderings, with pinyin kept alongside so
  // a reader can match a Chinese source. Getting these consistent is the whole
  // point of this page; most English sites translate them differently.
  var TEN_GOD = {
    '比肩': { en: 'Friend',           pinyin: 'Bǐ Jiān'   },
    '劫财': { en: 'Rob Wealth',       pinyin: 'Jié Cái'   },
    '食神': { en: 'Eating God',       pinyin: 'Shí Shén'  },
    '伤官': { en: 'Hurting Officer',  pinyin: 'Shāng Guān' },
    '偏财': { en: 'Indirect Wealth',  pinyin: 'Piān Cái'  },
    '正财': { en: 'Direct Wealth',    pinyin: 'Zhèng Cái' },
    '七杀': { en: 'Seven Killings',   pinyin: 'Qī Shā'    },
    '正官': { en: 'Direct Officer',   pinyin: 'Zhèng Guān' },
    '偏印': { en: 'Indirect Resource', pinyin: 'Piān Yìn' },
    '正印': { en: 'Direct Resource',  pinyin: 'Zhèng Yìn' },
    '日主': { en: 'Day Master',       pinyin: 'Rì Zhǔ'    }
  };

  var ELEMENT_ZH = { Wood: '木', Fire: '火', Earth: '土', Metal: '金', Water: '水' };

  var TEN_GOD_MEANING = {
    '比肩': 'Peers and self-reliance — a same-element, same-polarity stem. Often read as independence, siblings, or competition.',
    '劫财': 'Rob Wealth — same element, opposite polarity. Associated with boldness, sharing resources, and spending.',
    '食神': 'Eating God — what you produce with ease. Often read as enjoyment, creativity, and a steady output.',
    '伤官': 'Hurting Officer — output that pushes against authority. Talent and expression, sometimes impatient with rules.',
    '偏财': 'Indirect Wealth — windfall, trade, or many small streams rather than a fixed salary.',
    '正财': 'Direct Wealth — steady earned income, often a salary or an established practice.',
    '七杀': 'Seven Killings — pressure that forces growth. Discipline under demand, risk handled directly.',
    '正官': 'Direct Officer — structure, rules, and recognised position.',
    '偏印': 'Indirect Resource — unconventional learning, intuition, lateral methods.',
    '正印': 'Direct Resource — formal learning, support, credentials, protection.',
    '日主': 'Day Master — the stem of the day pillar. In BaZi this is the reference point the whole chart is read against.'
  };

  /* ------------------------------------------------------------- utilities */

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  // Equation of time is ignored on purpose: it shifts the result by at most
  // ±16 minutes, which only matters if birth time is known to that precision.
  // Longitude correction alone is what changes the *hour pillar* for most people.
  function solarTimeOffsetMinutes(longitude) {
    return (longitude - 120) * 4;
  }

  function isValidDate(y, m, d) {
    // Wide range so historical figures can be checked; accuracy is best in
    // 1900-2100 where the calendar tables are dense.
    if (!(y >= 1800 && y <= 2200)) return false;
    if (!(m >= 1 && m <= 12)) return false;
    var days = new Date(y, m, 0).getDate();
    return d >= 1 && d <= days;
  }

  /* ---------------------------------------------------------------- compute */

  /**
   * @param {object} o {year, month, day, hour, minute, longitude?, sect?}
   *   longitude: optional birth longitude in degrees east (e.g. 106.4).
   *              When given, clock time is corrected to local solar time.
   *   sect: 2 (default) = late Zi hour (23:00-23:59) belongs to the SAME day;
   *         1 = it belongs to the NEXT day. Both are used by practitioners.
   */
  function compute(o) {
    var y = o.year, m = o.month, d = o.day, h = o.hour, mi = o.minute;
    if (!isValidDate(y, m, d)) throw new Error('Invalid date');
    if (h < 0 || h > 23 || mi < 0 || mi > 59) throw new Error('Invalid time');

    var correctedForSolar = null;
    var hh = h, mm = mi, dy = y, dm = m, dd = d;

    if (typeof o.longitude === 'number' && isFinite(o.longitude)) {
      var off = solarTimeOffsetMinutes(o.longitude);
      var total = h * 60 + mi + off;
      // roll the calendar if the correction crosses midnight
      var dayShift = 0;
      while (total < 0) { total += 1440; dayShift -= 1; }
      while (total >= 1440) { total -= 1440; dayShift += 1; }
      hh = Math.floor(total / 60);
      mm = Math.round(total % 60);
      if (mm === 60) { mm = 0; hh += 1; }
      if (hh >= 24) { hh -= 24; dayShift += 1; }
      if (dayShift !== 0) {
        var dt = new Date(y, m - 1, d);
        dt.setDate(dt.getDate() + dayShift);
        dy = dt.getFullYear(); dm = dt.getMonth() + 1; dd = dt.getDate();
      }
      correctedForSolar = {
        offsetMinutes: Math.round(off * 10) / 10,
        time: pad(hh) + ':' + pad(mm),
        date: dy + '-' + pad(dm) + '-' + pad(dd)
      };
    }

    var Solar = root.Solar;
    if (!Solar) throw new Error('lunar.js not loaded');

    var solar = Solar.fromYmdHms(dy, dm, dd, hh, mm, 0);
    var lunar = solar.getLunar();
    var ec = lunar.getEightChar();
    // Default sect 1 (late Zi hour counts toward the NEXT day) to match the
    // reference engine used to cross-check this page. lunar.js ships with 2.
    var sect = (o.sect === 1 || o.sect === 2) ? o.sect : 1;
    if (typeof ec.setSect === 'function') {
      ec.setSect(sect);
    }

    var pillarsRaw = [
      { key: 'year',  label: 'Year',  gz: ec.getYear(),  ganSS: ec.getYearShiShenGan(),  zhiSS: ec.getYearShiShenZhi(),  hide: ec.getYearHideGan(),  nayin: ec.getYearNaYin()  },
      { key: 'month', label: 'Month', gz: ec.getMonth(), ganSS: ec.getMonthShiShenGan(), zhiSS: ec.getMonthShiShenZhi(), hide: ec.getMonthHideGan(), nayin: ec.getMonthNaYin() },
      { key: 'day',   label: 'Day',   gz: ec.getDay(),   ganSS: '日主',                   zhiSS: ec.getDayShiShenZhi(),   hide: ec.getDayHideGan(),   nayin: ec.getDayNaYin()   },
      { key: 'time',  label: 'Hour',  gz: ec.getTime(),  ganSS: ec.getTimeShiShenGan(),  zhiSS: ec.getTimeShiShenZhi(),  hide: ec.getTimeHideGan(),  nayin: ec.getTimeNaYin()  }
    ];

    var pillars = pillarsRaw.map(function (p) {
      var gan = p.gz.charAt(0), zhi = p.gz.charAt(1);
      var g = GAN[gan] || {}, z = ZHI[zhi] || {};
      return {
        key: p.key,
        label: p.label,
        gan: gan,
        ganPinyin: g.en || '',
        ganElement: g.element || '',
        ganPolarity: g.pol || '',
        zhi: zhi,
        zhiPinyin: z.en || '',
        zhiElement: z.element || '',
        animal: z.animal || '',
        ganGod: p.ganSS,
        zhiGods: p.zhiSS || [],
        hidden: p.hide || [],
        nayin: p.nayin || ''
      };
    });

    // element tally over the eight visible characters (stems + branches)
    var tally = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 };
    pillars.forEach(function (p) {
      if (tally[p.ganElement] !== undefined) tally[p.ganElement] += 1;
      if (tally[p.zhiElement] !== undefined) tally[p.zhiElement] += 1;
    });

    var dayMaster = pillars[2];
    var missing = Object.keys(tally).filter(function (k) { return tally[k] === 0; });

    return {
      input: { year: y, month: m, day: d, hour: h, minute: mi, longitude: o.longitude || null, sect: o.sect || 1 },
      solarCorrected: correctedForSolar,
      lunarText: lunar.toString(),
      lunarDate: {
        year: lunar.getYearInChinese(), month: lunar.getMonthInChinese(), day: lunar.getDayInChinese()
      },
      zodiac: lunar.getYearShengXiao(),
      pillars: pillars,
      dayMaster: {
        gan: dayMaster.gan,
        pinyin: dayMaster.ganPinyin,
        element: dayMaster.ganElement,
        polarity: dayMaster.ganPolarity,
        elementZh: ELEMENT_ZH[dayMaster.ganElement] || ''
      },
      elements: tally,
      missingElements: missing,
      tenGods: pillars.map(function (p) {
        var t = TEN_GOD[p.ganGod] || {};
        return {
          pillar: p.label,
          zh: p.ganGod,
          en: t.en || p.ganGod,
          pinyin: t.pinyin || '',
          meaning: TEN_GOD_MEANING[p.ganGod] || ''
        };
      })
    };
  }

  root.BaZi = {
    compute: compute,
    GAN: GAN,
    ZHI: ZHI,
    TEN_GOD: TEN_GOD,
    TEN_GOD_MEANING: TEN_GOD_MEANING,
    ELEMENT_ZH: ELEMENT_ZH,
    solarTimeOffsetMinutes: solarTimeOffsetMinutes
  };
})(typeof window !== 'undefined' ? window : this);
