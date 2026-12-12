/* Last visit, per Google account. Emails and calendars stay with that account. */
const CACHE = (function () {
  const PREFIX = "family-dashboard-cache:";
  let epoch = 0;

  function email() {
    const profile = AUTH.getProfile();
    return profile && profile.email ? String(profile.email).toLowerCase() : "";
  }

  function storageKey() {
    const who = email();
    return who ? PREFIX + who : "";
  }

  function readBag() {
    const id = storageKey();
    if (!id) return null;
    try {
      const raw = localStorage.getItem(id);
      if (!raw) return {};
      const bag = JSON.parse(raw);
      return bag && typeof bag === "object" ? bag : {};
    } catch (err) {
      return {};
    }
  }

  function writeBag(bag) {
    const id = storageKey();
    if (!id) return;
    try {
      localStorage.setItem(id, JSON.stringify(bag));
    } catch (err) {
      /* private mode or a full disk */
    }
  }

  function get(name) {
    const bag = readBag();
    if (!bag || !Object.prototype.hasOwnProperty.call(bag, name)) return null;
    return bag[name];
  }

  function set(name, value) {
    const bag = readBag();
    if (!bag) return;
    bag[name] = value;
    writeBag(bag);
  }

  function clear() {
    const id = storageKey();
    if (!id) return;
    try { localStorage.removeItem(id); } catch (err) { /* ignore */ }
  }

  function note(text) {
    const el = document.getElementById("sync-note");
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || "";
  }

  function updating() {
    note("updating…");
  }

  function updated() {
    let label = "";
    try {
      label = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIME.zone(),
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).format(new Date());
    } catch (err) {
      const now = new Date();
      label = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    }
    note("updated " + label);
  }

  return {
    get: get,
    set: set,
    clear: clear,
    bump: function () { epoch += 1; },
    generation: function () { return epoch; },
    updating: updating,
    updated: updated,
    hideNote: function () { note(""); }
  };
})();
