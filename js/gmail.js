/* Read-only inbox for the signed-in Google account. Nothing is sent or changed. */
const GMAIL = (function () {
  let messages = [];
  let phase = "idle";
  let lastError = "";
  let loading = false;

  function setStatus(message, isError) {
    const el = document.getElementById("mail-status");
    if (!el) return;
    el.textContent = message || "";
    el.className = isError ? "error" : "muted";
  }

  function decodeOne(charset, encoding, text) {
    try {
      let bytes;
      if (String(encoding).toUpperCase() === "B") {
        const bin = atob(String(text).replace(/\s/g, ""));
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      } else {
        const qp = String(text).replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, function (_m, hex) {
          return String.fromCharCode(parseInt(hex, 16));
        });
        bytes = new Uint8Array(qp.length);
        for (let i = 0; i < qp.length; i += 1) bytes[i] = qp.charCodeAt(i) & 255;
      }
      return new TextDecoder(charset || "utf-8").decode(bytes);
    } catch (err) {
      return text;
    }
  }

  function decodeRfc2047(value) {
    const input = String(value || "");
    const word = /=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g;
    let out = "";
    let last = 0;
    let saw = false;
    let match = word.exec(input);
    while (match) {
      const gap = input.slice(last, match.index);
      if (!(saw && /^\s*$/.test(gap))) out += gap;
      out += decodeOne(match[1], match[2], match[3]);
      last = match.index + match[0].length;
      saw = true;
      match = word.exec(input);
    }
    out += input.slice(last);
    return out.trim();
  }

  function header(msg, name) {
    const headers = (msg.payload && msg.payload.headers) || [];
    const found = headers.find(function (item) {
      return String(item.name || "").toLowerCase() === name.toLowerCase();
    });
    return found ? found.value : "";
  }

  function senderName(from) {
    const value = decodeRfc2047(from);
    if (!value) return "Unknown sender";
    const match = value.match(/^(.*?)\s*<[^>]+>\s*$/);
    if (match) {
      const name = match[1].replace(/^"|"$/g, "").trim();
      if (name) return name;
    }
    return value;
  }

  function subjectLine(value) {
    return decodeRfc2047(value) || "(no subject)";
  }

  function whenLabel(ms) {
    const date = new Date(Number(ms));
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TIME.BANGKOK,
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(date);
  }

  function mailHref(threadId) {
    const profile = AUTH.getProfile();
    if (profile && profile.email) {
      return "https://mail.google.com/mail/?authuser=" + encodeURIComponent(profile.email) + "#inbox/" + encodeURIComponent(threadId);
    }
    return "https://mail.google.com/mail/u/0/#inbox/" + encodeURIComponent(threadId);
  }

  function messageRow(msg) {
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.className = "mail-link";
    link.href = mailHref(msg.threadId || msg.id);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const title = document.createElement("div");
    title.className = "item-title";
    title.textContent = msg.subject;
    const meta = document.createElement("div");
    meta.className = "item-meta";
    const when = whenLabel(msg.at);
    meta.textContent = msg.sender + (when ? " · " + when : "");
    link.append(title, meta);
    li.append(link);
    return li;
  }

  function visible() {
    if (window.MAILFILTERS) return MAILFILTERS.apply(messages);
    return messages.slice();
  }

  function emptyText() {
    if (phase === "error") return lastError || "Could not read Gmail.";
    if (phase === "ready") {
      if (messages.length && !visible().length) return "No mail matches this filter.";
      return "Inbox is empty.";
    }
    return "Loading inbox…";
  }

  function fill(id, rows) {
    const list = document.getElementById(id);
    if (!list) return;
    list.replaceChildren();
    if (!rows.length) {
      const item = document.createElement("li");
      item.className = "item-meta";
      item.textContent = emptyText();
      list.append(item);
      return;
    }
    rows.forEach(function (row) { list.append(row); });
  }

  function paint() {
    if (window.MAILFILTERS) MAILFILTERS.paintChips();
    fill("mail-list", visible().map(messageRow));
    fill("home-mail", messages.slice(0, 4).map(messageRow));
  }

  function paintHome() {
    fill("home-mail", messages.slice(0, 4).map(messageRow));
  }

  async function gmailGet(path) {
    const token = AUTH.getToken();
    if (!token) throw new Error("Sign in to read mail.");
    const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/" + path, {
      headers: { Authorization: "Bearer " + token }
    });
    if (res.status === 401) {
      const err = new Error("Google sign-in expired. Sign in again.");
      err.code = 401;
      throw err;
    }
    if (!res.ok) {
      let message = "Could not read Gmail.";
      try {
        const body = await res.json();
        if (body.error && body.error.message) message = body.error.message;
      } catch (err) {
        /* keep the short message */
      }
      const err = new Error(message);
      err.code = res.status;
      throw err;
    }
    return res.json();
  }

  function normalise(msg) {
    return {
      id: msg.id,
      threadId: msg.threadId || msg.id,
      sender: senderName(header(msg, "From")),
      from: decodeRfc2047(header(msg, "From")),
      subject: subjectLine(header(msg, "Subject")),
      at: msg.internalDate
    };
  }

  async function load() {
    if (loading) return;
    loading = true;
    const had = messages.length > 0;
    phase = "loading";
    setStatus(had ? "Refreshing…" : "Loading inbox…");
    if (!had) paint();
    try {
      const listed = await gmailGet("messages?maxResults=15&labelIds=INBOX");
      const ids = (listed.messages || []).map(function (item) { return item.id; });
      const detailed = await Promise.all(ids.map(function (id) {
        return gmailGet(
          "messages/" + encodeURIComponent(id) +
          "?format=metadata&metadataHeaders=From&metadataHeaders=Subject"
        );
      }));
      messages = detailed.map(normalise);
      phase = "ready";
      lastError = "";
      setStatus(messages.length ? "" : "Inbox is empty.");
      paint();
    } catch (err) {
      if (err && err.code === 401) throw err;
      phase = "error";
      lastError = (err && err.message) || "Could not read Gmail.";
      setStatus(lastError, true);
      paint();
    } finally {
      loading = false;
    }
  }

  function clear() {
    messages = [];
    lastError = "";
    phase = "idle";
    setStatus("");
    const list = document.getElementById("mail-list");
    const home = document.getElementById("home-mail");
    if (list) list.replaceChildren();
    if (home) home.replaceChildren();
  }

  function bind() {
    const button = document.getElementById("mail-refresh");
    if (!button) return;
    button.addEventListener("click", function () {
      load().catch(function (err) {
        if (err && err.code === 401) document.dispatchEvent(new CustomEvent("auth-expired"));
      });
    });
    document.addEventListener("mail-filters", function () {
      if (phase === "idle") return;
      paint();
    });
    document.addEventListener("place-changed", function (event) {
      if (event.detail && !event.detail.clock) return;
      if (phase === "idle") return;
      paint();
    });
  }

  return { bind: bind, load: load, clear: clear, paintHome: paintHome };
})();
