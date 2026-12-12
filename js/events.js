/* Family events on the shared "events" tab. Shown beside Google events. */
const EVENTS = (function () {
  const TAB = "events";
  let items = [];
  let editing = null;

  function safeColour(value) {
    return /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "#c46b4a";
  }

  function setError(message) {
    const el = document.getElementById("event-error");
    if (!el) return;
    el.hidden = !message;
    el.textContent = message || "";
  }

  function setBanner(message) {
    document.querySelectorAll(".js-events-error").forEach(function (el) {
      el.hidden = !message;
      el.textContent = message || "";
    });
  }

  function report(err, fallback) {
    const message = (err && err.message) || fallback;
    setError(message);
    setBanner(message);
    if (err && err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
  }

  function values(item) {
    return [item.id, item.title, item.date, item.time, item.memberId, item.colour];
  }

  function hm(value) {
    const match = String(value || "").trim().match(/^(\d{2}):(\d{2})/);
    return match ? match[1] + ":" + match[2] : "";
  }

  function mapRow(row) {
    const parsed = TIME.sheetDateTime(row.date, row.time);
    return {
      id: String(row.id || "").trim(),
      title: String(row.title || "").trim(),
      date: parsed.date,
      time: parsed.time,
      memberId: String(row.memberId || "").trim(),
      colour: safeColour(row.colour),
      _row: row._row
    };
  }

  function byWhen(a, b) {
    const rank = function (item) { return item.time ? "1" + item.time : "0"; };
    return a.date.localeCompare(b.date) || rank(a).localeCompare(rank(b)) || a.title.localeCompare(b.title);
  }

  function toDisplay(item) {
    const member = MEMBERS.byId(item.memberId);
    return {
      iso: item.date,
      title: item.title,
      time: item.time,
      calendarId: "",
      colour: item.colour,
      family: true,
      familyId: item.id,
      memberId: item.memberId,
      memberName: member ? MEMBERS.named(member) : ""
    };
  }

  function inRange(startIso, endIso) {
    return items.filter(function (item) {
      return item.date >= startIso && item.date < endIso;
    }).sort(byWhen).map(toDisplay);
  }

  function onDay(iso) {
    return items.filter(function (item) { return item.date === iso; }).sort(byWhen).map(toDisplay);
  }

  function upcoming(fromIso) {
    const start = fromIso || TIME.todayIso();
    return items.filter(function (item) { return item.date >= start; }).sort(byWhen).map(toDisplay);
  }

  function upsert(draft, rowNumber) {
    const item = {
      id: draft.id,
      title: draft.title,
      date: draft.date,
      time: draft.time,
      memberId: draft.memberId,
      colour: safeColour(draft.colour),
      _row: rowNumber || 0
    };
    const index = items.findIndex(function (entry) { return entry.id === item.id; });
    if (index >= 0) items[index] = item;
    else items.push(item);
    document.dispatchEvent(new CustomEvent("family-events"));
  }

  function byId(id) {
    return items.find(function (item) { return item.id === id; }) || null;
  }

  function fillWho(selected) {
    const select = document.getElementById("event-who");
    if (!select) return;
    const current = selected || select.value;
    select.replaceChildren();
    MEMBERS.list().forEach(function (member) {
      const option = document.createElement("option");
      option.value = member.id;
      option.textContent = MEMBERS.named(member);
      select.append(option);
    });
    if (current && MEMBERS.byId(current)) select.value = current;
    else if (current) {
      const option = document.createElement("option");
      option.value = current;
      option.textContent = "Former member";
      select.append(option);
      select.value = current;
    }
  }

  function openDialog(item, dateIso) {
    editing = item;
    fillWho(item ? item.memberId : "");
    const people = MEMBERS.list();
    document.getElementById("event-dialog-title").textContent = item ? "Edit event" : "Add event";
    document.getElementById("event-submit").textContent = item ? "Save" : "Add event";
    document.getElementById("event-delete").hidden = !item;
    document.getElementById("event-title").value = item ? item.title : "";
    document.getElementById("event-date").value = item ? item.date : (dateIso || TIME.todayIso());
    document.getElementById("event-time").value = item ? item.time : "";
    const who = document.getElementById("event-who");
    const picked = item ? MEMBERS.byId(item.memberId) : (people[0] || null);
    if (!item && picked) who.value = picked.id;
    const colour = item ? item.colour : (picked ? picked.colour : "#c46b4a");
    document.getElementById("event-colour").value = safeColour(colour);
    setError(people.length ? "" : "Add someone on the Family page first.");
    document.getElementById("event-dialog").showModal();
  }

  function closeDialog() {
    editing = null;
    setError("");
    const dialog = document.getElementById("event-dialog");
    if (dialog && dialog.open) dialog.close();
  }

  function draftFromForm() {
    return {
      id: editing ? editing.id : SHEETS.newId(),
      title: document.getElementById("event-title").value.trim().slice(0, 120),
      date: document.getElementById("event-date").value,
      time: hm(document.getElementById("event-time").value),
      memberId: document.getElementById("event-who").value,
      colour: safeColour(document.getElementById("event-colour").value)
    };
  }

  async function save(event) {
    event.preventDefault();
    const draft = draftFromForm();
    if (!draft.title || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || !draft.memberId) {
      setError("Add a title, a date, and a person.");
      return;
    }
    if (!MEMBERS.byId(draft.memberId)) {
      setError("Choose a family member.");
      return;
    }
    if (editing && !(editing._row > 1)) {
      setError("This event is still saving. Wait a moment, then edit it again.");
      return;
    }
    setError("");
    const rowNumber = editing ? editing._row : 0;
    if (editing) await SHEETS.writeRow(TAB, editing._row, values(draft));
    else await SHEETS.append(TAB, values(draft));
    upsert(draft, rowNumber);
    closeDialog();
    try {
      await load();
    } catch (err) {
      setBanner((err.message || "Could not reload events.") + " The change is saved and shown here.");
      return;
    }
    if (!byId(draft.id)) {
      upsert(draft, rowNumber);
      setBanner("The event was saved, but reading the events tab did not return it. It is shown here until the next successful reload.");
    }
  }

  async function removeEditing() {
    if (!editing) return;
    if (!(editing._row > 1)) {
      setError("This event is not ready to delete yet. Wait for it to reload.");
      return;
    }
    const ok = window.confirm("Delete this event?");
    if (!ok) return;
    const id = editing.id;
    await SHEETS.removeRow(TAB, editing._row);
    items = items.filter(function (item) { return item.id !== id; });
    document.dispatchEvent(new CustomEvent("family-events"));
    closeDialog();
    try {
      await load();
    } catch (err) {
      setBanner((err.message || "Could not reload events.") + " The event was deleted.");
    }
  }

  async function load() {
    try {
      await SHEETS.ensureReady();
      const rows = await SHEETS.read(TAB, { unformatted: true });
      items = rows.map(mapRow).filter(function (item) {
        return item.id && item.title && item.date && item.id !== "id";
      });
      setBanner("");
      document.dispatchEvent(new CustomEvent("family-events"));
      return items.slice();
    } catch (err) {
      setBanner(err.message || "Could not load local events.");
      document.dispatchEvent(new CustomEvent("family-events"));
      throw err;
    }
  }

  function edit(id) {
    const item = byId(id);
    if (!item) return;
    if (!(item._row > 1)) {
      load().then(function () {
        const again = byId(id);
        if (again && again._row > 1) openDialog(again);
        else setBanner("Could not open that event yet. It is still waiting for a row number from the sheet.");
      }).catch(function (err) { report(err, "Could not load local events."); });
      return;
    }
    openDialog(item);
  }

  function add(dateIso) {
    openDialog(null, dateIso || TIME.todayIso());
  }

  function bind() {
    document.getElementById("event-cancel").addEventListener("click", closeDialog);
    document.getElementById("event-delete").addEventListener("click", function () {
      removeEditing().catch(function (err) { report(err, "Could not delete the event."); });
    });
    document.getElementById("event-form").addEventListener("submit", function (event) {
      save(event).catch(function (err) { report(err, "Could not save the event."); });
    });
    document.getElementById("event-who").addEventListener("change", function () {
      const member = MEMBERS.byId(document.getElementById("event-who").value);
      if (member) document.getElementById("event-colour").value = safeColour(member.colour);
    });
    document.getElementById("cal-add").addEventListener("click", function () {
      const iso = CALENDAR.focusIso ? CALENDAR.focusIso() : TIME.todayIso();
      openDialog(null, iso);
    });
    document.getElementById("home-add-event").addEventListener("click", function () {
      add(TIME.todayIso());
    });
    const localAdd = document.getElementById("local-add");
    if (localAdd) {
      localAdd.addEventListener("click", function () {
        const iso = window.LOCALCAL && LOCALCAL.focusIso ? LOCALCAL.focusIso() : TIME.todayIso();
        add(iso);
      });
    }
    document.addEventListener("family-data", function () {
      const dialog = document.getElementById("event-dialog");
      const who = document.getElementById("event-who");
      if (dialog && dialog.open) fillWho(editing ? editing.memberId : (who ? who.value : ""));
    });
  }

  return {
    bind: bind,
    load: load,
    edit: edit,
    add: add,
    inRange: inRange,
    onDay: onDay,
    upcoming: upcoming
  };
})();
window.EVENTS = EVENTS;
