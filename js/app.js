/* Wires panels, theme, setup, and sign-in. New panels: add a nav button, a section, and a js file. */
(function () {
  const THEME_KEY = "family-dashboard-theme";
  const VIEWS = [
    "view-setup", "view-signin", "view-home", "view-calendar", "view-schedules", "view-members",
    "view-mail", "view-shopping", "view-chores", "view-todos", "view-messages", "view-meals", "view-info"
  ];
  let view = "home";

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

  function friendlySheet(err) {
    const message = (err && err.message) || "Could not open the family sheet.";
    if (/permission|forbidden|not found|404|403/i.test(message)) {
      return "This Google account cannot edit the family sheet. In the sheet, use Share → Editor for this person, and check SHEET_ID in js/config.js. " + message;
    }
    return message;
  }

  function setupScreen(missing) {
    document.getElementById("nav").hidden = true;
    document.getElementById("sign-out").hidden = true;
    document.getElementById("who").hidden = true;
    const names = [];
    if (missing.indexOf("CLIENT_ID") !== -1) names.push("CLIENT_ID");
    if (missing.indexOf("SHEET_ID") !== -1) names.push("SHEET_ID");
    document.getElementById("setup-message").textContent =
      names.join(" and ") + " in js/config.js " + (names.length > 1 ? "are" : "is") +
      " still empty. Fill " + (names.length > 1 ? "them" : "it") +
      " in, then update the site. The page is waiting on purpose so a blank setting cannot fail halfway. The full click-by-click guide is in README.md.";
    const steps = document.getElementById("setup-steps");
    steps.replaceChildren();
    [
      "Create a Google Cloud project and turn on the Google Calendar API, Gmail API, and Google Sheets API.",
      "On the OAuth consent screen choose External and Testing. Add the three scopes, then add every family Google account as a test user.",
      "Create an OAuth client ID of type Web application. Set the authorised JavaScript origin to https://janvanhal.github.io.",
      "Create a Google Sheet, copy the ID from the address bar, and share the sheet as Editor with every family member.",
      "Paste the client ID and the sheet ID into js/config.js. The client ID is not a secret. Never put a client secret in the repo."
    ].forEach(function (text) {
      const item = document.createElement("li");
      item.textContent = text;
      steps.append(item);
    });
    showOnly("view-setup");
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
    who.textContent = profile.name && profile.name !== profile.email ? profile.name + " · " + profile.email : profile.email;
    document.getElementById("sign-out").hidden = false;
    document.getElementById("nav").hidden = false;
    document.getElementById("auth-error").hidden = true;
    markNav(view);
    showOnly("view-" + view);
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
    const panels = [SHOPPING, CHORES, TODOS, MESSAGES, MEALS, INFO, GMAIL];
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
    const missing = AUTH.missingConfig();
    if (missing.length) {
      setupScreen(missing);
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
    GMAIL.bind();
    SHOPPING.bind();
    CHORES.bind();
    TODOS.bind();
    MESSAGES.bind();
    MEALS.bind();
    INFO.bind();
    HOME.bind();
    document.querySelectorAll(".nav-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        const next = button.getAttribute("data-view");
        const changed = next !== view;
        view = next;
        markNav(view);
        showOnly("view-" + view);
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
    });
    document.addEventListener("auth-expired", function () {
      view = "home";
      markNav(view);
      CALENDAR.reset();
      GMAIL.clear();
      HOME.stop();
      AUTH.signOut();
      const error = document.getElementById("auth-error");
      error.hidden = false;
      error.textContent = "Google sign-in expired. Sign in again.";
    });
    AUTH.subscribe(paint);
    if (AUTH.missingConfig().length) {
      setupScreen(AUTH.missingConfig());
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
