/* Family message board on the "messages" tab. Newest first. */
const MESSAGES = (function () {
  let items = [];
  let loadError = "";
  let tail = Promise.resolve();

  function enqueue(fn) {
    const run = tail.then(function () { return fn(); }, function () { return fn(); });
    tail = run.then(function () { return null; }, function () { return null; });
    return run;
  }

  function setStatus(message, isError) {
    const el = document.getElementById("msg-status");
    if (!el) return;
    el.textContent = message || "";
    el.className = isError ? "error" : "muted";
  }

  function fail(err) {
    if (err && err.code === 401) {
      document.dispatchEvent(new CustomEvent("auth-expired"));
      return;
    }
    setStatus((err && err.message) || "Could not save the note.", true);
  }

  function whenLabel(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso || "";
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME.BANGKOK,
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(date);
  }

  function authorLabel(name) {
    const found = MEMBERS.list().find(function (member) { return member.name === name; });
    return found ? MEMBERS.named(found) : name;
  }

  function authorName() {
    const profile = AUTH.getProfile();
    if (!profile) return "Someone";
    const member = MEMBERS.byEmail(profile.email);
    if (member && member.name) return member.name;
    if (profile.name && profile.name !== profile.email) return profile.name;
    return profile.email || "Someone";
  }

  function newest() {
    return items.slice().sort(function (a, b) {
      if (a.at === b.at) return 0;
      return a.at < b.at ? 1 : -1;
    });
  }

  function rowView(item, withRemove) {
    const li = document.createElement("li");
    const body = document.createElement("div");
    body.className = "grow";
    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = item.body;
    const meta = document.createElement("div");
    meta.className = "item-meta";
    meta.textContent = authorLabel(item.author) + " · " + whenLabel(item.at);
    body.append(title, meta);
    li.append(body);
    if (withRemove) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn danger";
      remove.textContent = "Remove";
      remove.addEventListener("click", function () {
        enqueue(function () { return removeMessage(item.id); }).catch(fail);
      });
      li.append(remove);
    }
    return li;
  }

  function paintHome() {
    const list = document.getElementById("home-messages");
    if (!list) return;
    list.replaceChildren();
    if (loadError && !items.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = loadError;
      list.append(item);
      return;
    }
    const rows = newest();
    if (!rows.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = "No messages yet.";
      list.append(item);
      return;
    }
    rows.slice(0, 4).forEach(function (item) { list.append(rowView(item, false)); });
  }

  function render() {
    const list = document.getElementById("msg-list");
    if (!list) return;
    list.replaceChildren();
    const rows = newest();
    rows.forEach(function (item) { list.append(rowView(item, true)); });
    if (!loadError) setStatus(rows.length ? "" : "No notes yet.");
    paintHome();
  }

  async function reload() {
    const rows = await SHEETS.read("messages");
    items = rows.map(function (row) {
      return {
        id: row.id.trim(),
        author: row.author.trim() || "Someone",
        body: row.body.trim(),
        at: row.at.trim(),
        _row: row._row
      };
    }).filter(function (item) { return item.id && item.body; });
    loadError = "";
    render();
  }

  async function post(body) {
    setStatus("Posting…");
    await SHEETS.append("messages", [SHEETS.newId(), authorName(), body, new Date().toISOString()]);
    const input = document.getElementById("msg-text");
    if (input && input.value.trim() === body) input.value = "";
    await reload();
  }

  async function removeMessage(id) {
    const item = items.find(function (row) { return row.id === id; });
    if (!item) return;
    const ok = window.confirm("Remove this note?");
    if (!ok) return;
    setStatus("Removing…");
    await SHEETS.removeRow("messages", item._row);
    await reload();
  }

  function load() {
    return enqueue(function () {
      return reload().catch(function (err) {
        loadError = (err && err.message) || "Could not load messages.";
        paintHome();
        if (err && err.code === 401) throw err;
        setStatus(loadError, true);
      });
    });
  }

  function bind() {
    const form = document.getElementById("msg-form");
    if (!form) return;
    document.addEventListener("place-changed", function (event) {
      if (event.detail && !event.detail.clock) return;
      if (!items.length && !loadError) return;
      render();
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const input = document.getElementById("msg-text");
      const body = input.value.trim().slice(0, 280);
      if (!body) {
        setStatus("Write a note first.", true);
        return;
      }
      input.value = "";
      enqueue(function () { return post(body); }).catch(function (err) {
        if (input && !input.value) input.value = body;
        fail(err);
      });
    });
  }

  return { bind: bind, load: load, paintHome: paintHome };
})();
