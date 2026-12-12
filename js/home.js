/* Today in Bangkok: clock, events, and who is working. */
const HOME = (function () {
  let timer = null;
  let shownIso = "";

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

  function shiftRow(shift, iso) {
    const member = MEMBERS.byId(shift.memberId);
    const item = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = member ? member.colour : "#8a817a";
    const body = document.createElement("div");
    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = member ? MEMBERS.named(member) : "Former member";
    const meta = document.createElement("div");
    meta.className = "item-meta";
    let text = shift.start + "–" + shift.end + " " + TIME.zoneLabel();
    if (member && member.brussels) {
      const endIso = TIME.shiftEndIso(iso, shift.start, shift.end);
      text += " · Brussels " + TIME.brusselsLabel(iso, shift.start) + "–" + TIME.brusselsLabel(endIso, shift.end);
    }
    meta.textContent = text;
    body.append(title, meta);
    item.append(swatch, body);
    return item;
  }

  function paintShifts(iso) {
    const rows = SCHEDULES.shiftsOn(iso).map(function (shift) { return shiftRow(shift, iso); });
    fill("today-shifts", "No one is scheduled to work today.", rows);
  }

  async function paintEvents(iso) {
    const events = await CALENDAR.eventsForDay(iso);
    fill("today-events", "No events today.", events.map(eventRow));
  }

  function paintClock() {
    const clock = TIME.clock(new Date());
    document.getElementById("clock-time").textContent = clock.time;
    document.getElementById("clock-date").textContent = clock.date;
    return clock.iso;
  }

  function paintSummaries() {
    CHORES.paintHome();
    TODOS.paintHome();
    MEALS.paintHome();
    MESSAGES.paintHome();
    GMAIL.paintHome();
  }

  async function refresh(iso) {
    paintShifts(iso);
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
        refresh(iso).catch(function () {});
      }
    }, 1000);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    shownIso = "";
  }

  function bind() {
    document.addEventListener("shifts-changed", function () {
      if (shownIso) paintShifts(shownIso);
    });
    document.addEventListener("family-data", function () {
      if (shownIso && AUTH.getToken()) {
        paintShifts(shownIso);
        paintEvents(shownIso).catch(function () {});
      }
    });
    document.addEventListener("family-events", function () {
      if (shownIso && AUTH.getToken()) paintEvents(shownIso).catch(function () {});
    });
    document.addEventListener("calendars-changed", function () {
      if (shownIso && AUTH.getToken()) paintEvents(shownIso).catch(function () {});
    });
    document.addEventListener("place-changed", function (event) {
      if (event.detail && !event.detail.clock) return;
      const iso = paintClock();
      if (!AUTH.getToken()) return;
      shownIso = iso;
      refresh(iso).catch(function () {});
    });
  }

  return { bind: bind, start: start, stop: stop };
})();
