/* Shared shopping list on the "shopping" tab. */
const SHOPPING = (function () {
  const TAB = "shopping";
  const FORM = "shop-form";
  const TEXT = "shop-text";
  const PERSON = "shop-person";
  const LIST = "shop-list";
  const STATUS = "shop-status";
  const HOME = "";
  const EMPTY = "Nothing to buy.";
  const MORE = "more on the Shop page.";
  const HOME_EMPTY = "Nothing open.";

  let items = [];
  let loadError = "";
  let personChoice = null;
  let tail = Promise.resolve();

  function enqueue(fn) {
    const run = tail.then(function () { return fn(); }, function () { return fn(); });
    tail = run.then(function () { return null; }, function () { return null; });
    return run;
  }

  function setStatus(message, isError) {
    const el = document.getElementById(STATUS);
    if (!el) return;
    el.textContent = message || "";
    el.className = isError ? "error" : "muted";
  }

  function fail(err) {
    if (err && err.code === 401) {
      document.dispatchEvent(new CustomEvent("auth-expired"));
      return;
    }
    setStatus((err && err.message) || "Could not save.", true);
  }

  function values(item) {
    return [item.id, item.text, item.memberId, item.done ? "yes" : "no"];
  }

  function mapRow(row) {
    return {
      id: row.id.trim(),
      text: row.text.trim(),
      memberId: row.memberId.trim(),
      done: row.done === "yes",
      _row: row._row
    };
  }

  function personName(memberId) {
    if (!memberId) return "Anyone";
    const member = MEMBERS.byId(memberId);
    return member ? MEMBERS.named(member) : "Former member";
  }

  function defaultPerson() {
    const profile = AUTH.getProfile();
    if (!profile) return "";
    const member = MEMBERS.byEmail(profile.email);
    return member ? member.id : "";
  }

  function fillPeople(select, selectedId) {
    const chosen = selectedId || "";
    select.replaceChildren();
    const anyone = document.createElement("option");
    anyone.value = "";
    anyone.textContent = "Anyone";
    select.append(anyone);
    MEMBERS.list().forEach(function (member) {
      const option = document.createElement("option");
      option.value = member.id;
      option.textContent = MEMBERS.named(member);
      select.append(option);
    });
    if (chosen && !MEMBERS.byId(chosen)) {
      const gone = document.createElement("option");
      gone.value = chosen;
      gone.textContent = "Former member";
      select.append(gone);
    }
    let match = false;
    for (let i = 0; i < select.options.length; i += 1) {
      if (select.options[i].value === chosen) match = true;
    }
    select.value = match ? chosen : "";
  }

  function sorted() {
    return items.slice().sort(function (a, b) {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return a.text.localeCompare(b.text);
    });
  }

  function summary() {
    const left = items.filter(function (item) { return !item.done; }).length;
    return left + " open · " + (items.length - left) + " done";
  }

  function paintHome() {
    if (!HOME) return;
    const list = document.getElementById(HOME);
    if (!list) return;
    list.replaceChildren();
    if (loadError && !items.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = loadError;
      list.append(item);
      return;
    }
    const open = sorted().filter(function (item) { return !item.done; });
    if (!open.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = HOME_EMPTY;
      list.append(item);
      return;
    }
    open.slice(0, 6).forEach(function (item) {
      const member = item.memberId ? MEMBERS.byId(item.memberId) : null;
      const li = document.createElement("li");
      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.background = member && member.colour ? member.colour : "var(--line)";
      const body = document.createElement("div");
      body.className = "grow";
      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = item.text;
      const meta = document.createElement("div");
      meta.className = "item-meta";
      meta.textContent = personName(item.memberId);
      body.append(title, meta);
      li.append(swatch, body);
      list.append(li);
    });
    if (open.length > 6) {
      const more = document.createElement("li");
      more.className = "item-meta";
      more.textContent = (open.length - 6) + " " + MORE;
      list.append(more);
    }
  }

  function render() {
    const select = document.getElementById(PERSON);
    if (select) fillPeople(select, personChoice === null ? defaultPerson() : personChoice);
    const list = document.getElementById(LIST);
    if (list) {
      list.replaceChildren();
      sorted().forEach(function (item) {
        const li = document.createElement("li");
        li.className = "task-row" + (item.done ? " is-done" : "");

        const box = document.createElement("input");
        box.type = "checkbox";
        box.className = "task-check";
        box.checked = item.done;
        box.setAttribute("aria-label", "Done: " + item.text);
        box.addEventListener("change", function () {
          li.classList.toggle("is-done", box.checked);
          const done = box.checked;
          enqueue(function () { return savePatch(item.id, { done: done }); }).catch(function (err) {
            render();
            fail(err);
          });
        });

        const title = document.createElement("div");
        title.className = "item-title grow";
        title.textContent = item.text;

        const star = FAVOURITES.starButton("shopping", item.text, function (err) {
          render();
          if (err) fail(err);
        });

        const who = document.createElement("select");
        who.setAttribute("aria-label", "Assign " + item.text);
        fillPeople(who, item.memberId);
        who.addEventListener("change", function () {
          const memberId = who.value;
          enqueue(function () { return savePatch(item.id, { memberId: memberId }); }).catch(function (err) {
            render();
            fail(err);
          });
        });

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "btn danger";
        remove.textContent = "Remove";
        remove.addEventListener("click", function () {
          enqueue(function () { return removeItem(item.id); }).catch(function (err) {
            render();
            fail(err);
          });
        });

        li.append(box, title, star, who, remove);
        list.append(li);
      });
    }
    FAVOURITES.paintChips("shop-favs", "shopping", function (text) {
      const person = document.getElementById(PERSON);
      const memberId = person ? person.value : "";
      enqueue(function () { return addItem(text, memberId); }).catch(fail);
    });
    if (!loadError) setStatus(items.length ? summary() : EMPTY);
    paintHome();
  }

  async function savePatch(id, patch) {
    const item = items.find(function (row) { return row.id === id; });
    if (!item) return;
    const next = {
      id: item.id,
      text: item.text,
      memberId: Object.prototype.hasOwnProperty.call(patch, "memberId") ? patch.memberId : item.memberId,
      done: Object.prototype.hasOwnProperty.call(patch, "done") ? patch.done : item.done
    };
    setStatus("Saving…");
    await SHEETS.writeRow(TAB, item._row, values(next));
    item.memberId = next.memberId;
    item.done = next.done;
    await reload();
  }

  async function removeItem(id) {
    const item = items.find(function (row) { return row.id === id; });
    if (!item) return;
    const ok = window.confirm("Remove this item?");
    if (!ok) return;
    setStatus("Removing…");
    await SHEETS.removeRow(TAB, item._row);
    await reload();
  }

  async function addItem(text, memberId) {
    setStatus("Saving…");
    await SHEETS.append(TAB, values({
      id: SHEETS.newId(),
      text: text,
      memberId: memberId,
      done: false
    }));
    const input = document.getElementById(TEXT);
    if (input && input.value.trim() === text) input.value = "";
    await reload();
  }

  function copyList() {
    const lines = sorted().filter(function (item) { return !item.done; }).map(function (item) {
      return item.text;
    });
    return FAVOURITES.copy(["Shopping list"].concat(lines).join("\n")).then(function () {
      setStatus("Copied");
    }).catch(function () {
      setStatus("Could not copy.", true);
    });
  }

  async function reload() {
    await FAVOURITES.load();
    const rows = await SHEETS.read(TAB);
    items = rows.map(mapRow).filter(function (item) { return item.id && item.text; });
    loadError = "";
    render();
  }

  function load() {
    return enqueue(function () {
      return reload().catch(function (err) {
        loadError = (err && err.message) || "Could not load.";
        paintHome();
        if (err && err.code === 401) throw err;
        setStatus(loadError, true);
      });
    });
  }

  function bind() {
    const form = document.getElementById(FORM);
    const person = document.getElementById(PERSON);
    if (!form || !person) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const input = document.getElementById(TEXT);
      const text = input.value.trim().slice(0, 140);
      const memberId = person.value;
      if (!text) {
        setStatus("Write an item first.", true);
        return;
      }
      input.value = "";
      enqueue(function () { return addItem(text, memberId); }).catch(function (err) {
        if (input && !input.value) input.value = text;
        fail(err);
      });
    });
    person.addEventListener("change", function (event) {
      personChoice = event.target.value;
    });
    const copy = document.getElementById("shop-copy");
    if (copy) copy.addEventListener("click", function () { copyList(); });
    document.addEventListener("family-data", function () {
      render();
    });
  }

  return { bind: bind, load: load, paintHome: paintHome };
})();
