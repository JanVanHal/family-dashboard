/* Chiang Rai weather from Open-Meteo. No key. Works before sign-in. */
const WEATHER = (function () {
  const URL = "https://api.open-meteo.com/v1/forecast?latitude=19.9105&longitude=99.8406&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FBangkok&forecast_days=4";
  let last = null;
  let errorText = "";
  let lastFetch = 0;
  let started = false;

  function describe(code) {
    const n = Number(code);
    if (n === 0) return "Clear";
    if (n === 1) return "Mostly clear";
    if (n === 2) return "Partly cloudy";
    if (n === 3) return "Overcast";
    if (n === 45 || n === 48) return "Fog";
    if (n === 51 || n === 53 || n === 55 || n === 56 || n === 57) return "Drizzle";
    if (n === 61) return "Light rain";
    if (n === 63) return "Rain";
    if (n === 65) return "Heavy rain";
    if (n === 66 || n === 67) return "Freezing rain";
    if (n === 71 || n === 73 || n === 75 || n === 77) return "Snow";
    if (n === 80) return "Light showers";
    if (n === 81) return "Showers";
    if (n === 82) return "Heavy showers";
    if (n === 85 || n === 86) return "Snow showers";
    if (n === 95 || n === 96 || n === 99) return "Thunderstorm";
    return "Weather";
  }

  function degrees(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return "–";
    return Math.round(n) + "°";
  }

  function dayName(iso) {
    const bits = String(iso || "").split("-").map(Number);
    if (bits.length < 3 || !bits[0]) return "";
    const date = new Date(Date.UTC(bits[0], bits[1] - 1, bits[2]));
    return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" }).format(date);
  }

  function fillSlot(slot) {
    slot.replaceChildren();
    if (!last) {
      const note = document.createElement("p");
      note.className = errorText ? "error" : "muted";
      note.textContent = errorText || "Loading weather for Chiang Rai…";
      slot.append(note);
      return;
    }
    const current = last.current || {};
    const kicker = document.createElement("p");
    kicker.className = "kicker";
    kicker.textContent = "Chiang Rai";
    const temp = document.createElement("p");
    temp.className = "weather-temp";
    temp.textContent = degrees(current.temperature_2m);
    const sky = document.createElement("p");
    sky.textContent = describe(current.weather_code);
    const forecast = document.createElement("div");
    forecast.className = "forecast";
    const daily = last.daily || {};
    const dates = daily.time || [];
    const today = TIME.todayIso();
    dates.forEach(function (iso, index) {
      const day = document.createElement("div");
      day.className = "forecast-day";
      const name = document.createElement("div");
      name.className = "item-title";
      name.textContent = iso === today ? "Today" : dayName(iso);
      const range = document.createElement("div");
      range.textContent = degrees((daily.temperature_2m_max || [])[index]) + " / " + degrees((daily.temperature_2m_min || [])[index]);
      const word = document.createElement("div");
      word.className = "item-meta";
      word.textContent = describe((daily.weather_code || [])[index]);
      day.append(name, range, word);
      forecast.append(day);
    });
    const source = document.createElement("p");
    source.className = "muted";
    source.textContent = "Open-Meteo";
    slot.append(kicker, temp, sky, forecast, source);
    if (errorText) {
      const note = document.createElement("p");
      note.className = "muted";
      note.textContent = errorText;
      slot.append(note);
    }
  }

  function paint() {
    const slots = document.querySelectorAll(".weather-slot");
    for (let i = 0; i < slots.length; i += 1) fillSlot(slots[i]);
  }

  async function refresh() {
    const now = Date.now();
    if (now - lastFetch < 60 * 1000) return;
    lastFetch = now;
    try {
      const res = await fetch(URL, { cache: "no-store" });
      if (!res.ok) throw new Error("Weather for Chiang Rai did not load.");
      const data = await res.json();
      if (!data.current) throw new Error("Weather for Chiang Rai did not load.");
      last = data;
      errorText = "";
    } catch (err) {
      errorText = "Weather for Chiang Rai did not load.";
    }
    paint();
  }

  function start() {
    if (started) return;
    started = true;
    refresh();
    setInterval(refresh, 30 * 60 * 1000);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") refresh();
    });
  }

  return { start: start };
})();
