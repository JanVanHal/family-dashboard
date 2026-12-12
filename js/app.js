/* Wires panels, theme, setup, and sign-in. New panels: add a nav button, a section, and a js file. */
(function () {
  const THEME_KEY = "family-dashboard-theme";
  const VIEWS = [
    "view-setup", "view-signin", "view-home", "view-calendar", "view-schedules", "view-members",
    "view-mail", "view-shopping", "view-chores", "view-todos", "view-messages", "view-meals", "view-info",
    "view-settings"
  ];
  let view = "home";
  let suppressPaint = false;

  function showOnly(id) {
    VIEWS.forEach(function (name) {
      const el = document.getElementById(name);
      if (el) el.hidden = name !== id;
    });
  }

  function markNav(name) {
    document.querySelectorAll(".nav-btn").forEach(function (button) {
      button.classList.toggle("is-active", button.getAttribute("data-view") === name);
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const button = document.getElementById("theme-toggle");
    const dark = theme === "dark";
    button.textContent = dark ? "Light" : "Dark";
    button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));
    document.getElementById("theme-toggle").addEventListener("click", function () {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  }

  function paintWho() {
    const profile = AUTH.getProfile();
    const who = document.getElementById("who");
    if (!profile || !who) return;
    const member = MEMBERS.byEmail(profile.email);
    const person = member ? MEMBERS.named(member) : (profile.name && profile.name !== profile.email ? profile.name : "");
    who.textContent = person ? person + " · " + profile.email : profile.email;
  }

  function friendlySheet(err) {
    const message = (err && err.message) || "Could not open the family sheet.";
    if (/permission|forbidden|not found|404|403/i.test(message)) {
      return "This Google account cannot edit the family sheet. In the sheet, use Share → Editor for this person, and check the Sheet ID in Settings or js/config.js. " + message;
    }
    return message;
  }

  function setupScreen() {
    document.getElementById("nav").hidden = true;
    document.getElementById("sign-out").hidden = true;
    document.getElementById("who").hidden = true;
    HOME.stop();
    SETTINGS.prepareSetup({ signIn: false, announce: "" });
    showOnly("view-setup");
  }

  function leaveSession() {
    suppressPaint = true;
    CALENDAR.reset();
    GMAIL.clear();
    HOME.stop();
    AUTH.signOut();
    if (window.CALPREFS) CALPREFS.clear();
    if (window.MAILFILTERS) MAILFILTERS.clearActive();
    suppressPaint = false;
    document.getElementById("sign-out").hidden = true;
    document.getElementById("who").hidden = true;
  }

  function editSetup() {
    document.getElementById("nav").hidden = !AUTH.getProfile();
    SETTINGS.prepareSetup({ signIn: false, announce: "" });
    showOnly("view-setup");
  }

  function onSettings(event) {
    if (event.type === "edit") {
      editSetup();
      return;
    }
    if (event.type === "signin") {
      const messageBox = document.getElementById("setup-error");
      messageBox.hidden = true;
      suppressPaint = true;
      AUTH.init().then(function () {
        suppressPaint = false;
        if (AUTH.getProfile()) {
          paint();
          return;
        }
        return AUTH.signIn();
      }).catch(function (err) {
        suppressPaint = false;
        const text = err.message || "Sign-in did not finish.";
        messageBox.hidden = false;
        messageBox.textContent = text;
        const authError = document.getElementById("auth-error");
        authError.hidden = false;
        authError.textContent = text;
      });
      return;
    }
    if (event.type === "save") {
      if (event.changed && AUTH.getToken()) leaveSession();
      if (!AUTH.getProfile()) {
        document.getElementById("nav").hidden = true;
        document.getElementById("sign-out").hidden = true;
        document.getElementById("who").hidden = true;
        HOME.stop();
        SETTINGS.prepareSetup({
          signIn: !AUTH.missingConfig().length,
          announce: "Saved on this browser."
        });
        showOnly("view-setup");
        return;
      }
      document.getElementById("nav").hidden = false;
      SETTINGS.prepareSetup({ signIn: false, announce: "Saved on this browser." });
      SETTINGS.paintCard();
      showOnly("view-setup");
      return;
    }
    if (event.type === "clear") {
      if (event.changed && AUTH.getToken()) leaveSession();
      if (AUTH.missingConfig().length) {
        setupScreen();
        return;
      }
      if (!AUTH.getProfile()) {
        signedOut();
        AUTH.init().catch(function (err) {
          const error = document.getElementById("auth-error");
          error.hidden = false;
          error.textContent = err.message;
        });
        return;
      }
      SETTINGS.paintCard();
      markNav(view);
      showOnly("view-" + view);
    }
  }

  function signedOut() {
    document.getElementById("nav").hidden = true;
    document.getElementById("sign-out").hidden = true;
    document.getElementById("who").hidden = true;
    HOME.stop();
    showOnly("view-signin");
  }

  function noteError(err) {
    const text = friendlySheet(err);
    ["member-status", "sch-status", "cal-status", "mail-status", "shop-status", "chore-status", "todo-status", "msg-status", "meal-status", "info-status"].forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text;
      el.className = "error";
    });
    if (view === "home") {
      const list = document.getElementById("today-shifts");
      list.replaceChildren();
      const item = document.createElement("li");
      item.textContent = text;
      list.append(item);
    }
  }

  async function signedIn() {
    const profile = AUTH.getProfile();
    const who = document.getElementById("who");
    who.hidden = false;
    paintWho();
    document.getElementById("sign-out").hidden = false;
    document.getElementById("nav").hidden = false;
    document.getElementById("auth-error").hidden = true;
    MAILFILTERS.paintChips();
    markNav(view);
    showOnly("view-" + view);
    if (view === "settings") {
      SETTINGS.paintCard();
      PLACE.paintForm();
      CALPREFS.paint();
      MAILFILTERS.paintSettings();
    }
    HOME.start();
    try {
      await MEMBERS.load();
      await SCHEDULES.load();
    } catch (err) {
      if (err.code === 401) {
        document.dispatchEvent(new CustomEvent("auth-expired"));
        return;
      }
      noteError(err);
    }
    const panels = [SHOPPING, CHORES, TODOS, MESSAGES, MEALS, INFO, EVENTS, GMAIL];
    for (let i = 0; i < panels.length; i += 1) {
      try {
        await panels[i].load();
      } catch (err) {
        if (err.code === 401) {
          document.dispatchEvent(new CustomEvent("auth-expired"));
          return;
        }
        noteError(err);
      }
    }
    if (view === "calendar") {
      CALENDAR.refresh().catch(function (err) {
        if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
        else noteError(err);
      });
    }
  }

  function paint() {
    if (suppressPaint) return;
    const missing = AUTH.missingConfig();
    if (missing.length) {
      setupScreen();
      return;
    }
    if (!AUTH.getProfile()) signedOut();
    else signedIn();
  }

  function boot() {
    initTheme();
    WEATHER.start();
    MEMBERS.bind();
    SCHEDULES.bind();
    CALENDAR.bind();
    EVENTS.bind();
    CALPREFS.bind();
    MAILFILTERS.bind();
    GMAIL.bind();
    SHOPPING.bind();
    CHORES.bind();
    TODOS.bind();
    MESSAGES.bind();
    MEALS.bind();
    INFO.bind();
    HOME.bind();
    LAYOUT.bind();
    SETTINGS.bind();
    PLACE.bind();
    SETTINGS.subscribe(onSettings);
    document.querySelectorAll(".nav-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        const next = button.getAttribute("data-view");
        const changed = next !== view;
        view = next;
        markNav(view);
        showOnly("view-" + view);
        if (view === "settings") {
          SETTINGS.paintCard();
          PLACE.paintForm();
          CALPREFS.paint();
          MAILFILTERS.paintSettings();
        }
        if (view === "calendar") {
          CALENDAR.refresh().catch(function (err) {
            if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
            else noteError(err);
          });
        }
        const openers = {
          mail: GMAIL,
          shopping: SHOPPING,
          chores: CHORES,
          todos: TODOS,
          messages: MESSAGES,
          meals: MEALS,
          info: INFO
        };
        if (changed && openers[view]) {
          openers[view].load().catch(function (err) {
            if (err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
            else noteError(err);
          });
        }
      });
    });
    document.getElementById("sign-in").addEventListener("click", function () {
      const error = document.getElementById("auth-error");
      error.hidden = true;
      AUTH.signIn().catch(function (err) {
        error.hidden = false;
        error.textContent = err.message || "Sign-in did not finish.";
      });
    });
    document.getElementById("sign-out").addEventListener("click", function () {
      view = "home";
      markNav(view);
      CALENDAR.reset();
      GMAIL.clear();
      HOME.stop();
      AUTH.signOut();
      CALPREFS.clear();
      MAILFILTERS.clearActive();
    });
    document.addEventListener("auth-expired", function () {
      view = "home";
      markNav(view);
      CALENDAR.reset();
      GMAIL.clear();
      HOME.stop();
      AUTH.signOut();
      CALPREFS.clear();
      MAILFILTERS.clearActive();
      const error = document.getElementById("auth-error");
      error.hidden = false;
      error.textContent = "Google sign-in expired. Sign in again.";
    });
    document.addEventListener("family-data", paintWho);
    AUTH.subscribe(paint);
    if (AUTH.missingConfig().length) {
      setupScreen();
      return;
    }
    signedOut();
    AUTH.init().catch(function (err) {
      const error = document.getElementById("auth-error");
      error.hidden = false;
      error.textContent = err.message;
    });
  }

  boot();
})();
