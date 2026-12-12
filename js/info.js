/* Shared important info on the "info" tab: wifi, doctors, numbers. */
const INFO = (function () {
  let items = [];
  let editingId = null;
  let loadError = "";
  let tail = Promise.resolve();

  function enqueue(fn) {
    const run = tail.then(function () { return fn(); }, function () { return fn(); });
    tail = run.then(function () { return null; }, function () { return null; });
    return run;
  }

  function setStatus(message, isError) {
    const el = document.getElementById("info-status");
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

  function fillForm(item) {
    editingId = item ? item.id : null;
    const label = document.getElementById("info-label");
    const value = document.getElementById("info-value");
    const save = document.getElementById("info-save");
    const cancel = document.getElementById("info-cancel");
    if (!label || !value || !save || !cancel) return;
    label.value = item ? item.label : "";
    value.value = item ? item.value : "";
    save.textContent = item ? "Save" : "Add";
    cancel.hidden = !item;
  }

  function sorted() {
    return items.slice().sort(function (a, b) { return a.label.localeCompare(b.label); });
  }

  function render() {
    const list = document.getElementById("info-list");
    if (!list) return;
    list.replaceChildren();
    sorted().forEach(function (item) {
      const li = document.createElement("li");
      const body = document.createElement("div");
      body.className = "grow";
      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = item.label;
      const meta = document.createElement("div");
      meta.textContent = item.value;
      body.append(title, meta);
      const actions = document.createElement("div");
      actions.className = "member-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn";
      edit.textContent = "Edit";
      edit.addEventListener("click", function () {
        const current = items.find(function (row) { return row.id === item.id; });
        if (!current) return;
        fillForm(current);
        const form = document.getElementById("info-form");
        if (form && form.scrollIntoView) form.scrollIntoView({ block: "nearest" });
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn danger";
      remove.textContent = "Remove";
      remove.addEventListener("click", function () {
        enqueue(function () { return removeInfo(item.id); }).catch(fail);
      });
      actions.append(edit, remove);
      li.append(body, actions);
      list.append(li);
    });
    if (!loadError) {
      setStatus(items.length ? "" : "Nothing saved yet. Add wifi, a doctor, or an emergency number.");
    }
  }

  async function reload() {
    const rows = await SHEETS.read("info");
    items = rows.map(function (row) {
      return {
        id: row.id.trim(),
        label: row.label.trim(),
        value: row.value.trim(),
        _row: row._row
      };
    }).filter(function (item) { return item.id && (item.label || item.value); });
    loadError = "";
    render();
  }

  async function writeInfo(label, value, id) {
    setStatus("Saving…");
    if (id) {
      const item = items.find(function (row) { return row.id === id; });
      if (!item) {
        endEdit();
        setStatus("That entry is no longer on the list.", true);
        return;
      }
      await SHEETS.writeRow("info", item._row, [item.id, label, value]);
    } else {
      await SHEETS.append("info", [SHEETS.newId(), label, value]);
    }
    endEdit();
    await reload();
  }

  function endEdit() {
    editingId = null;
    const label = document.getElementById("info-label");
    const value = document.getElementById("info-value");
    if (label && value && !label.value && !value.value) {
      fillForm(null);
      return;
    }
    const save = document.getElementById("info-save");
    const cancel = document.getElementById("info-cancel");
    if (save) save.textContent = "Add";
    if (cancel) cancel.hidden = true;
  }

  async function removeInfo(id) {
    const item = items.find(function (row) { return row.id === id; });
    if (!item) return;
    const ok = window.confirm("Remove this entry?");
    if (!ok) return;
    setStatus("Removing…");
    await SHEETS.removeRow("info", item._row);
    if (editingId === id) fillForm(null);
    await reload();
  }

  function load() {
    return enqueue(function () {
      return reload().catch(function (err) {
        loadError = (err && err.message) || "Could not load info.";
        if (err && err.code === 401) throw err;
        setStatus(loadError, true);
      });
    });
  }

  function bind() {
    const form = document.getElementById("info-form");
    const cancel = document.getElementById("info-cancel");
    if (!form || !cancel) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const labelInput = document.getElementById("info-label");
      const valueInput = document.getElementById("info-value");
      const label = labelInput.value.trim().slice(0, 40);
      const value = valueInput.value.trim().slice(0, 200);
      const id = editingId;
      if (!label || !value) {
        setStatus("Add both a label and the details.", true);
        return;
      }
      labelInput.value = "";
      valueInput.value = "";
      enqueue(function () { return writeInfo(label, value, id); }).catch(function (err) {
        if (labelInput && !labelInput.value) labelInput.value = label;
        if (valueInput && !valueInput.value) valueInput.value = value;
        fail(err);
      });
    });
    cancel.addEventListener("click", function () { fillForm(null); });
  }

  return { bind: bind, load: load };
})();
