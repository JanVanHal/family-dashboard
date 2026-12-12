/* Today: two clocks, plus Google and local events on the Today card. */
const HOME = (function () {
  const SIZE_KEY = "family-dashboard-clock-size";
  const SIZES = ["small", "medium", "large"];
  let timer = null;
  let shownIso = "";
  let clockSize = "small";

  function fill(id, emptyText, rows) {
    const list = document.getElementById(id);
    list.replaceChildren();
    if (!rows.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = emptyText;
      list.append(item);
      return;
    }
    rows.forEach(function (row) { list.append(row); });
  }

  function eventRow(event) {
    const colour = event.family ? event.colour : MEMBERS.colourFor(event.calendarId, event.colour);
    const item = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = colour;
    const body = document.createElement("div");
    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = event.title;
    const meta = document.createElement("div");
    meta.className = "item-meta";
    const when = event.time ? event.time + " " + TIME.zoneLabel() : "All day";
    const member = event.memberId ? MEMBERS.byId(event.memberId) : null;
    const name = member ? MEMBERS.named(member) : (event.memberName || "");
    meta.textContent = name ? when + " · " + name : when;
    body.append(title, meta);
    item.append(swatch, body);
    if (event.family) {
      item.classList.add("is-clickable");
      item.tabIndex = 0;
      item.setAttribute("role", "button");
      item.addEventListener("click", function () { EVENTS.edit(event.familyId); });
      item.addEventListener("keydown", function (keyEvent) {
        if (keyEvent.key === "Enter" || keyEvent.key === " ") {
          keyEvent.preventDefault();
          EVENTS.edit(event.familyId);
        }
      });
    }
    return item;
  }

  function setTodayError(message) {
    const el = document.getElementById("today-events-error");
    if (!el) return;
    el.hidden = !message;
    el.textContent = message || "";
  }

  async function paintEvents(iso) {
    try {
      const result = await CALENDAR.eventsForDay(iso);
      const events = result && result.events ? result.events : [];
      fill("today-events", "No events today.", events.map(eventRow));
      setTodayError(result && result.error ? result.error + " Local events are still shown." : "");
    } catch (err) {
      const local = window.EVENTS ? EVENTS.onDay(iso) : [];
      fill("today-events", local.length ? "" : "No events today.", local.map(eventRow));
      setTodayError(err.message || "Could not load today's events.");
      if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
    }
  }

  function paintClock() {
    const faces = TIME.clocks(new Date());
    document.getElementById("clock-time").textContent = faces.local.time;
    document.getElementById("clock-date").textContent = faces.local.date;
    const amTime = document.getElementById("clock-amsterdam");
    const amDate = document.getElementById("clock-amsterdam-date");
    if (amTime) amTime.textContent = faces.amsterdam.time;
    if (amDate) amDate.textContent = faces.amsterdam.date;
    return faces.local.iso;
  }

  function applyClockSize(size) {
    const next = size === "xlarge" ? "large" : (SIZES.indexOf(size) >= 0 ? size : "small");
    clockSize = next;
    const card = document.getElementById("clock-card");
    if (card) {
      SIZES.forEach(function (name) { card.classList.remove("clock-size-" + name); });
      card.classList.add("clock-size-" + next);
    }
    document.querySelectorAll("[data-clock-size]").forEach(function (button) {
      const on = button.getAttribute("data-clock-size") === next;
      button.classList.toggle("is-active", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function paintSummaries() {
    CHORES.paintHome();
    TODOS.paintHome();
    MEALS.paintHome();
    MESSAGES.paintHome();
    GMAIL.paintHome();
  }

  async function refresh(iso) {
    paintSummaries();
    await paintEvents(iso);
  }

  function start() {
    stop();
    shownIso = paintClock();
    refresh(shownIso).catch(function (err) {
      fill("today-events", err.message, []);
      if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
    });
    timer = setInterval(function () {
      const iso = paintClock();
      if (iso !== shownIso) {
        shownIso = iso;
        refresh(iso).catch(function (err) {
          setTodayError(err.message || "Could not refresh today.");
        });
      }
    }, 1000);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    shownIso = "";
  }

  function bind() {
    try {
      clockSize = localStorage.getItem(SIZE_KEY) || "small";
    } catch (err) {
      clockSize = "small";
    }
    applyClockSize(clockSize);
    document.querySelectorAll("[data-clock-size]").forEach(function (button) {
      button.addEventListener("click", function () {
        applyClockSize(button.getAttribute("data-clock-size"));
        try { localStorage.setItem(SIZE_KEY, clockSize); } catch (err) { /* private mode */ }
      });
    });
    document.addEventListener("family-data", function () {
      if (shownIso && AUTH.getToken()) {
        paintEvents(shownIso).catch(function (err) {
          setTodayError(err.message || "Could not load today's events.");
        });
      }
    });
    document.addEventListener("family-events", function () {
      if (!shownIso || !AUTH.getToken()) return;
      paintEvents(shownIso).catch(function (err) {
        setTodayError(err.message || "Could not load today's events.");
      });
    });
    document.addEventListener("calendars-changed", function () {
      if (shownIso && AUTH.getToken()) {
        paintEvents(shownIso).catch(function (err) {
          setTodayError(err.message || "Could not load today's events.");
        });
      }
    });
    document.addEventListener("calendar-ready", function () {
      if (shownIso && AUTH.getToken()) {
        paintEvents(shownIso).catch(function (err) {
          setTodayError(err.message || "Could not load today's events.");
        });
      }
    });
    document.addEventListener("place-changed", function (event) {
      if (event.detail && !event.detail.clock) return;
      const iso = paintClock();
      if (!AUTH.getToken()) return;
      shownIso = iso;
      refresh(iso).catch(function (err) {
        setTodayError(err.message || "Could not refresh today.");
      });
    });
  }

  return { bind: bind, start: start, stop: stop };
})();
