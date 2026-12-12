/* Home section order and collapsed state, saved on this browser only. */
const LAYOUT = (function () {
  const KEY = "family-dashboard-home-layout";
  const ORDER = ["clock-local", "clock-amsterdam", "events", "tomorrow", "weather", "chores", "todos", "meals", "messages", "mail"];
  const CLOCKS = ["clock-local", "clock-amsterdam"];

  let drag = null;

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.order)) return null;
      return data;
    } catch (err) {
      return null;
    }
  }

  function write(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      /* private mode */
    }
  }

  function sections() {
    const root = document.getElementById("home-sections");
    if (!root) return [];
    return Array.prototype.slice.call(root.querySelectorAll(".home-section"));
  }

  function titleOf(section) {
    const heading = section.querySelector("h2");
    return heading ? heading.textContent : "section";
  }

  function setCollapsed(section, collapsed) {
    section.classList.toggle("is-collapsed", !!collapsed);
    const body = section.querySelector(".section-body");
    if (body) body.hidden = !!collapsed;
    const toggle = section.querySelector(".section-toggle");
    if (!toggle) return;
    const name = titleOf(section);
    toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    toggle.textContent = collapsed ? "Show" : "Hide";
    toggle.setAttribute("aria-label", (collapsed ? "Show " : "Hide ") + name);
  }

  function snapshot() {
    const order = [];
    const collapsed = {};
    sections().forEach(function (section) {
      const id = section.getAttribute("data-section");
      if (!id) return;
      order.push(id);
      if (section.classList.contains("is-collapsed")) collapsed[id] = true;
    });
    return { order: order, collapsed: collapsed };
  }

  function expand(id) {
    if (id === "clock") return CLOCKS.slice();
    if (id === "shifts" || id === "local") return [];
    return [id];
  }

  function apply(saved) {
    const root = document.getElementById("home-sections");
    if (!root) return;
    const byId = {};
    sections().forEach(function (section) {
      const id = section.getAttribute("data-section");
      if (id) byId[id] = section;
    });
    const order = [];
    const source = saved && Array.isArray(saved.order) ? saved.order : [];
    source.forEach(function (id) {
      expand(id).forEach(function (key) {
        if (byId[key] && order.indexOf(key) === -1) order.push(key);
      });
    });
    const hadClock = source.indexOf("clock") !== -1 || source.indexOf("clock-local") !== -1 || source.indexOf("clock-amsterdam") !== -1;
    if (!hadClock) {
      CLOCKS.slice().reverse().forEach(function (id) {
        if (byId[id] && order.indexOf(id) === -1) order.unshift(id);
      });
    }
    ORDER.forEach(function (id) {
      if (byId[id] && order.indexOf(id) === -1) order.push(id);
    });
    if (byId.tomorrow && source.indexOf("tomorrow") === -1) {
      const at = order.indexOf("tomorrow");
      if (at !== -1) order.splice(at, 1);
      const afterEvents = order.indexOf("events");
      if (afterEvents === -1) order.push("tomorrow");
      else order.splice(afterEvents + 1, 0, "tomorrow");
    }
    order.forEach(function (id) { root.append(byId[id]); });
    const collapsed = saved && saved.collapsed && typeof saved.collapsed === "object" ? saved.collapsed : {};
    const oldClockHidden = !!collapsed.clock;
    order.forEach(function (id) {
      let hidden = !!collapsed[id];
      if ((id === "clock-local" || id === "clock-amsterdam") && collapsed[id] === undefined && oldClockHidden) hidden = true;
      setCollapsed(byId[id], hidden);
    });
  }

  function save() {
    write(snapshot());
  }

  function reset() {
    if (drag) {
      drag.section.classList.remove("is-dragging");
      document.body.classList.remove("is-home-dragging");
      drag = null;
    }
    try {
      localStorage.removeItem(KEY);
    } catch (err) {
      /* private mode */
    }
    apply({ order: ORDER.slice(), collapsed: {} });
  }

  function sameRow(a, b) {
    return Math.abs(a.top - b.top) < 28;
  }

  function follow(x, y) {
    const section = drag.section;
    const root = drag.root;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !hit.closest) return;
    const target = hit.closest(".home-section");
    if (!target || target === section || !root.contains(target)) return;
    const items = sections();
    const from = items.indexOf(section);
    const to = items.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    const sr = section.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const forward = to > from;
    const across = sameRow(sr, tr)
      ? (forward ? x > tr.left + tr.width / 2 : x < tr.left + tr.width / 2)
      : (forward ? y > tr.top + tr.height / 2 : y < tr.top + tr.height / 2);
    if (!across) return;
    if (forward) root.insertBefore(section, target.nextSibling);
    else root.insertBefore(section, target);
  }

  function endDrag() {
    if (!drag) return;
    drag.section.classList.remove("is-dragging");
    document.body.classList.remove("is-home-dragging");
    drag = null;
    save();
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const section = event.currentTarget.closest(".home-section");
    const root = document.getElementById("home-sections");
    if (!section || !root) return;
    event.preventDefault();
    drag = { pointerId: event.pointerId, section: section, root: root };
    event.currentTarget.setPointerCapture(event.pointerId);
    section.classList.add("is-dragging");
    document.body.classList.add("is-home-dragging");
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    follow(event.clientX, event.clientY);
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    endDrag();
  }

  function onToggle(event) {
    const section = event.currentTarget.closest(".home-section");
    if (!section) return;
    setCollapsed(section, !section.classList.contains("is-collapsed"));
    save();
  }

  function bind() {
    apply(read());
    document.querySelectorAll("#home-sections .drag-handle").forEach(function (handle) {
      handle.addEventListener("pointerdown", onPointerDown);
      handle.addEventListener("pointermove", onPointerMove);
      handle.addEventListener("pointerup", onPointerUp);
      handle.addEventListener("pointercancel", onPointerUp);
      handle.addEventListener("lostpointercapture", onPointerUp);
    });
    document.querySelectorAll("#home-sections .section-toggle").forEach(function (button) {
      button.addEventListener("click", onToggle);
    });
    const resetButton = document.getElementById("home-reset-layout");
    if (resetButton) resetButton.addEventListener("click", reset);
  }

  return { bind: bind };
})();
