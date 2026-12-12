/* Family members live on the "members" tab of the shared sheet. */
const MEMBERS = (function () {
  let items = [];
  let editing = null;

  function list() {
    return items.slice();
  }

  function byId(id) {
    return items.find(function (member) { return member.id === id; }) || null;
  }

  function byEmail(email) {
    const key = String(email || "").trim().toLowerCase();
    if (!key) return null;
    return items.find(function (member) { return member.email === key; }) || null;
  }

  function colourFor(email, fallback) {
    const member = byEmail(email);
    if (member && member.colour) return member.colour;
    return fallback || "#c4623e";
  }

  function safeColour(value) {
    return /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "#c4623e";
  }

  function setStatus(message, isError) {
    const el = document.getElementById("member-status");
    if (!el) return;
    el.textContent = message || "";
    el.className = isError ? "error" : "muted";
  }

  function render() {
    const listEl = document.getElementById("member-list");
    if (!listEl) return;
    listEl.replaceChildren();
    if (!items.length) {
      setStatus("No one is on the list yet. Add each person with the Google email on their calendar.");
      return;
    }
    setStatus("");
    items.forEach(function (member) {
      const li = document.createElement("li");
      li.className = "member-row";

      const swatch = document.createElement("span");
      swatch.className = "swatch";
      swatch.style.background = member.colour;

      const main = document.createElement("div");
      main.className = "member-main";
      const title = document.createElement("div");
      title.className = "item-title";
      title.textContent = member.name;
      const meta = document.createElement("div");
      meta.className = "item-meta";
      meta.textContent = member.email + (member.brussels ? " · Brussels time on shifts" : "");
      main.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "member-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn";
      edit.textContent = "Edit";
      edit.addEventListener("click", function () { openDialog(member); });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn danger";
      remove.textContent = "Remove";
      remove.addEventListener("click", function () {
        removeMember(member).catch(function (err) { setStatus(err.message, true); });
      });
      actions.append(edit, remove);
      li.append(swatch, main, actions);
      listEl.append(li);
    });
  }

  function openDialog(member) {
    editing = member;
    document.getElementById("member-dialog-title").textContent = member ? "Edit member" : "Add member";
    document.getElementById("member-name").value = member ? member.name : "";
    document.getElementById("member-email").value = member ? member.email : "";
    document.getElementById("member-colour").value = safeColour(member && member.colour);
    document.getElementById("member-brussels").checked = !!(member && member.brussels);
    document.getElementById("member-dialog").showModal();
  }

  function closeDialog() {
    editing = null;
    document.getElementById("member-dialog").close();
  }

  function mapRow(row) {
    return {
      id: row.id,
      name: row.name.trim(),
      email: row.email.trim().toLowerCase(),
      colour: safeColour(row.colour),
      brussels: row.brussels === "yes",
      _row: row._row
    };
  }

  async function load() {
    await SHEETS.ensureReady();
    const rows = await SHEETS.read("members");
    items = rows.map(mapRow).filter(function (member) {
      return member.id && (member.name || member.email);
    });
    render();
    document.dispatchEvent(new CustomEvent("family-data"));
    return list();
  }

  async function save(event) {
    event.preventDefault();
    const draft = {
      id: editing ? editing.id : SHEETS.newId(),
      name: document.getElementById("member-name").value.trim(),
      email: document.getElementById("member-email").value.trim().toLowerCase(),
      colour: safeColour(document.getElementById("member-colour").value),
      brussels: document.getElementById("member-brussels").checked
    };
    const duplicate = items.find(function (member) {
      return member.email === draft.email && member.id !== draft.id;
    });
    if (duplicate) {
      setStatus(draft.email + " is already used by " + duplicate.name + ".", true);
      return;
    }
    setStatus("Saving…");
    if (editing) {
      await SHEETS.writeRow("members", editing._row, SHEETS.memberValues(draft));
    } else {
      await SHEETS.append("members", SHEETS.memberValues(draft));
    }
    closeDialog();
    await load();
    setStatus("Saved.");
  }

  async function removeMember(member) {
    const ok = window.confirm("Remove " + member.name + " from the family list?");
    if (!ok) return;
    setStatus("Removing…");
    await SHEETS.removeRow("members", member._row);
    await load();
    setStatus("Removed " + member.name + ".");
  }

  function bind() {
    document.getElementById("member-add").addEventListener("click", function () { openDialog(null); });
    document.getElementById("member-cancel").addEventListener("click", closeDialog);
    document.getElementById("member-form").addEventListener("submit", function (event) {
      save(event).catch(function (err) { setStatus(err.message, true); });
    });
  }

  return {
    bind: bind,
    load: load,
    list: list,
    byId: byId,
    byEmail: byEmail,
    colourFor: colourFor
  };
})();
