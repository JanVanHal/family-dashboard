/* Weekly meal plan on the "meals" tab. Monday to Sunday, repeating each week. */
const MEALS = (function () {
  const DAYS = [
    { key: "mon", label: "Monday" },
    { key: "tue", label: "Tuesday" },
    { key: "wed", label: "Wednesday" },
    { key: "thu", label: "Thursday" },
    { key: "fri", label: "Friday" },
    { key: "sat", label: "Saturday" },
    { key: "sun", label: "Sunday" }
  ];
  const SLOTS = [
    { key: "breakfast", label: "Breakfast" },
    { key: "lunch", label: "Lunch" },
    { key: "dinner", label: "Dinner" }
  ];
  let items = [];
  let loadError = "";
  let tail = Promise.resolve();

  function enqueue(fn) {
    const run = tail.then(function () { return fn(); }, function () { return fn(); });
    tail = run.then(function () { return null; }, function () { return null; });
    return run;
  }

  function setStatus(message, isError) {
    const el = document.getElementById("meal-status");
    if (!el) return;
    el.textContent = message || "";
    el.className = isError ? "error" : "muted";
  }

  function fail(err) {
    if (err && err.code === 401) {
      document.dispatchEvent(new CustomEvent("auth-expired"));
      return;
    }
    setStatus((err && err.message) || "Could not save the meal.", true);
  }

  function todayKey() {
    return DAYS[TIME.weekdayIndex(TIME.todayIso())].key;
  }

  function cell(day, slot) {
    return items.find(function (item) {
      return item.day === day && item.slot === slot && item.id;
    }) || null;
  }

  function markToday() {
    const today = todayKey();
    const cards = document.querySelectorAll(".meal-day");
    for (let i = 0; i < cards.length; i += 1) {
      const card = cards[i];
      const key = card.getAttribute("data-day");
      const on = key === today;
      card.classList.toggle("is-today", on);
      const heading = card.querySelector("h3");
      const day = DAYS.find(function (item) { return item.key === key; });
      if (heading && day) heading.textContent = day.label + (on ? " · today" : "");
    }
  }

  function paintHome() {
    markToday();
    const list = document.getElementById("home-meals");
    if (!list) return;
    list.replaceChildren();
    if (loadError && !items.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = loadError;
      list.append(item);
      return;
    }
    const today = todayKey();
    SLOTS.forEach(function (slot) {
      const found = cell(today, slot.key);
      const li = document.createElement("li");
      const body = document.createElement("div");
      body.className = "grow";
      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = slot.label;
      const meta = document.createElement("div");
      meta.className = "item-meta";
      meta.textContent = found && found.text ? found.text : "Not planned";
      body.append(title, meta);
      li.append(body);
      list.append(li);
    });
  }

  function render() {
    const grid = document.getElementById("meal-grid");
    if (!grid) return;
    const today = todayKey();
    grid.replaceChildren();
    DAYS.forEach(function (day) {
      const card = document.createElement("article");
      card.className = "meal-day" + (day.key === today ? " is-today" : "");
      card.setAttribute("data-day", day.key);
      const title = document.createElement("h3");
      title.textContent = day.label + (day.key === today ? " · today" : "");
      card.append(title);
      SLOTS.forEach(function (slot) {
        const label = document.createElement("label");
        label.append(document.createTextNode(slot.label));
        const input = document.createElement("input");
        input.type = "text";
        input.maxLength = 80;
        input.autocomplete = "off";
        input.setAttribute("aria-label", day.label + " " + slot.label);
        const existing = cell(day.key, slot.key);
        input.value = existing ? existing.text : "";
        input.addEventListener("keydown", function (event) {
          if (event.key === "Enter") {
            event.preventDefault();
            input.blur();
          }
        });
        input.addEventListener("blur", function () {
          const value = input.value;
          enqueue(function () { return saveCell(day.key, slot.key, value); }).catch(function (err) {
            fail(err);
          });
        });
        label.append(input);
        card.append(label);
      });
      grid.append(card);
    });
    if (!loadError) setStatus("");
    paintHome();
  }

  async function fetchItems() {
    const rows = await SHEETS.read("meals");
    items = rows.map(function (row) {
      return {
        id: row.id.trim(),
        day: row.day.trim().toLowerCase(),
        slot: row.slot.trim().toLowerCase(),
        text: row.text.trim(),
        _row: row._row
      };
    }).filter(function (item) { return item.id && item.day && item.slot; });
    loadError = "";
  }

  async function saveCell(day, slot, raw) {
    if (!AUTH.getToken()) return;
    const text = String(raw || "").trim().slice(0, 80);
    const existing = cell(day, slot);
    const previous = existing ? existing.text : "";
    if (text === previous) return;
    if (!text && existing) {
      await SHEETS.removeRow("meals", existing._row);
    } else if (text && existing) {
      await SHEETS.writeRow("meals", existing._row, [existing.id, day, slot, text]);
    } else if (text) {
      await SHEETS.append("meals", [SHEETS.newId(), day, slot, text]);
    } else {
      return;
    }
    await fetchItems();
    setStatus("Saved.");
    paintHome();
  }

  function load() {
    return enqueue(function () {
      return fetchItems().then(render).catch(function (err) {
        loadError = (err && err.message) || "Could not load meals.";
        paintHome();
        if (err && err.code === 401) throw err;
        setStatus(loadError, true);
      });
    });
  }

  function bind() {
    document.addEventListener("place-changed", function (event) {
      if (event.detail && !event.detail.clock) return;
      const grid = document.getElementById("meal-grid");
      if (!grid || (!grid.children.length && !loadError)) return;
      markToday();
      paintHome();
    });
  }

  return { bind: bind, load: load, paintHome: paintHome };
})();
