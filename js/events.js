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

  function values(item) {
    return [item.id, item.title, item.date, item.time, item.memberId, item.colour];
  }

  function hm(value) {
    const match = String(value || "").trim().match(/^(\d{2}):(\d{2})/);
    return match ? match[1] + ":" + match[2] : "";
  }

  function mapRow(row) {
    const date = String(row.date || "").trim();
    return {
      id: String(row.id || "").trim(),
      title: String(row.title || "").trim(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
      time: hm(row.time),
      memberId: String(row.memberId || "").trim(),
      colour: safeColour(row.colour),
      _row: row._row
    };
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
    }).map(toDisplay);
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
    document.getElementById("event-dialog").close();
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
    setError("");
    if (editing) {
      await SHEETS.writeRow(TAB, editing._row, values(draft));
    } else {
      await SHEETS.append(TAB, values(draft));
    }
    closeDialog();
    await load();
  }

  async function removeEditing() {
    if (!editing) return;
    const ok = window.confirm("Delete this event?");
    if (!ok) return;
    await SHEETS.removeRow(TAB, editing._row);
    closeDialog();
    await load();
  }

  async function load() {
    await SHEETS.ensureReady();
    const rows = await SHEETS.read(TAB);
    items = rows.map(mapRow).filter(function (item) {
      return item.id && item.title && item.date;
    });
    document.dispatchEvent(new CustomEvent("family-events"));
    return items.slice();
  }

  function edit(id) {
    const item = byId(id);
    if (!item) return;
    openDialog(item);
  }

  function bind() {
    document.getElementById("event-cancel").addEventListener("click", closeDialog);
    document.getElementById("event-delete").addEventListener("click", function () {
      removeEditing().catch(function (err) {
        setError(err.message || "Could not delete the event.");
        if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
      });
    });
    document.getElementById("event-form").addEventListener("submit", function (event) {
      save(event).catch(function (err) {
        setError(err.message || "Could not save the event.");
        if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
      });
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
      openDialog(null, TIME.todayIso());
    });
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
    inRange: inRange
  };
})();
