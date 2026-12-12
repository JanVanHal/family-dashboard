/* Household wall clock, Monday weeks, and Brussels labels for shifts.
   The household timezone comes from Settings. Default is Asia/Bangkok. */
const TIME = (function () {
  const BRUSSELS = "Europe/Brussels";

  function zone() {
    try {
      if (typeof PLACE !== "undefined" && PLACE.timezone) {
        const value = PLACE.timezone();
        if (value) return value;
      }
    } catch (err) {
      /* keep the default */
    }
    return "Asia/Bangkok";
  }

  function zoneLabel() {
    if (typeof PLACE !== "undefined" && PLACE.zoneLabel) return PLACE.zoneLabel();
    const bits = zone().split("/");
    return (bits[bits.length - 1] || zone()).replace(/_/g, " ");
  }
  const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  function parts(date, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone,
      hourCycle: "h23",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    const bag = { year: "1970", month: "01", day: "01", hour: "00", minute: "00", second: "00", weekday: "Mon" };
    fmt.formatToParts(date).forEach(function (p) {
      if (p.type !== "literal") bag[p.type] = p.value;
    });
    let hour = Number(bag.hour);
    let day = Number(bag.day);
    let month = Number(bag.month);
    let year = Number(bag.year);
    if (hour === 24) {
      hour = 0;
      const rolled = new Date(Date.UTC(year, month - 1, day));
      rolled.setUTCDate(rolled.getUTCDate() + 1);
      year = rolled.getUTCFullYear();
      month = rolled.getUTCMonth() + 1;
      day = rolled.getUTCDate();
    }
    return {
      year: year,
      month: month,
      day: day,
      hour: hour,
      minute: Number(bag.minute),
      second: Number(bag.second),
      weekday: bag.weekday
    };
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function isoFromParts(p) {
    return p.year + "-" + pad(p.month) + "-" + pad(p.day);
  }

  function isoFromUtcDate(d) {
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function utcDate(iso) {
    const bits = iso.split("-").map(Number);
    return new Date(Date.UTC(bits[0], bits[1] - 1, bits[2]));
  }

  function todayIso(now) {
    return isoFromParts(parts(now || new Date(), zone()));
  }

  function addDays(iso, n) {
    const d = utcDate(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return isoFromUtcDate(d);
  }

  function weekdayIndex(iso) {
    const js = utcDate(iso).getUTCDay();
    return js === 0 ? 6 : js - 1;
  }

  function startOfWeek(iso) {
    return addDays(iso, -weekdayIndex(iso));
  }

  function startOfMonth(iso) {
    return iso.slice(0, 8) + "01";
  }

  function daysInMonth(iso) {
    const bits = iso.split("-").map(Number);
    return new Date(Date.UTC(bits[0], bits[1], 0)).getUTCDate();
  }

  function weekDates(anchorIso) {
    const start = startOfWeek(anchorIso);
    const days = [];
    for (let i = 0; i < 7; i += 1) days.push(addDays(start, i));
    return days;
  }

  function monthCells(anchorIso) {
    const start = startOfMonth(anchorIso);
    const gridStart = startOfWeek(start);
    const count = daysInMonth(anchorIso);
    const month = anchorIso.slice(0, 7);
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const iso = addDays(gridStart, i);
      cells.push({ iso: iso, inMonth: iso.slice(0, 7) === month });
    }
    return cells;
  }

  function clock(now) {
    const here = zone();
    const p = parts(now || new Date(), here);
    const long = new Intl.DateTimeFormat("en-GB", {
      timeZone: here,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(now || new Date());
    return {
      time: pad(p.hour) + ":" + pad(p.minute) + ":" + pad(p.second),
      date: long,
      iso: isoFromParts(p)
    };
  }

  function dayLabel(iso) {
    const d = utcDate(iso);
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      weekday: "short",
      day: "numeric",
      month: "short"
    }).format(d);
  }

  function monthTitle(iso) {
    const d = utcDate(startOfMonth(iso));
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      month: "long",
      year: "numeric"
    }).format(d);
  }

  function weekTitle(anchorIso) {
    const days = weekDates(anchorIso);
    return dayLabel(days[0]) + " – " + dayLabel(days[6]);
  }

  function wallToDate(iso, hm, timeZone) {
    const bits = iso.split("-").map(Number);
    const hmBits = (hm || "00:00").split(":").map(Number);
    const desired = Date.UTC(bits[0], bits[1] - 1, bits[2], hmBits[0], hmBits[1], 0);
    let utc = desired;
    for (let i = 0; i < 2; i += 1) {
      const got = parts(new Date(utc), timeZone);
      const gotUtc = Date.UTC(got.year, got.month - 1, got.day, got.hour, got.minute, 0);
      utc += desired - gotUtc;
    }
    return new Date(utc);
  }

  function hmInZone(date, timeZone) {
    const p = parts(date, timeZone);
    return pad(p.hour) + ":" + pad(p.minute);
  }

  function brusselsLabel(iso, hm) {
    const here = zone();
    const instant = wallToDate(iso, hm, here);
    const home = parts(instant, here);
    const bru = parts(instant, BRUSSELS);
    let label = pad(bru.hour) + ":" + pad(bru.minute);
    const homeIso = isoFromParts(home);
    const bruIso = isoFromParts(bru);
    if (bruIso !== homeIso) label += " (" + dayLabel(bruIso) + ")";
    return label;
  }

  function minutes(hm) {
    const bits = (hm || "00:00").split(":").map(Number);
    return bits[0] * 60 + bits[1];
  }

  function shiftEndIso(iso, start, end) {
    if (minutes(end) < minutes(start)) return addDays(iso, 1);
    return iso;
  }

  return {
    get BANGKOK() { return zone(); },
    BRUSSELS: BRUSSELS,
    zone: zone,
    zoneLabel: zoneLabel,
    WEEKDAYS: WEEKDAYS,
    todayIso: todayIso,
    addDays: addDays,
    weekdayIndex: weekdayIndex,
    startOfWeek: startOfWeek,
    weekDates: weekDates,
    monthCells: monthCells,
    clock: clock,
    dayLabel: dayLabel,
    monthTitle: monthTitle,
    weekTitle: weekTitle,
    brusselsLabel: brusselsLabel,
    hmInZone: hmInZone,
    minutes: minutes,
    shiftEndIso: shiftEndIso,
    wallToDate: wallToDate
  };
})();
