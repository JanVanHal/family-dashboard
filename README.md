# Family Home

A small home dashboard for Jan's family in Chiang Rai. It runs as a static site on GitHub Pages at https://janvanhal.github.io/family-dashboard/. There is no server. Each person signs in with their own Google account. Shared lists live in one Google Sheet.

Two clock cards show Local time (the timezone from Settings, default Asia/Bangkok) and Amsterdam (Europe/Amsterdam, 24-hour, with daylight saving). The time is about 2.5–3rem and shrinks with the card so HH:MM:SS always fits. The zone and the date each sit on one small line. The cards stay no taller than Weather and Today, and each is the same width as the other home cards. The week starts on Monday. Sign-in uses Google Identity Services in the browser. `js/config.js` holds `CLIENT_ID` and `SHEET_ID`. Both are empty in the repo until you fill them in. Values saved in the browser win over that file. The client ID is not a secret. Never put a client secret, API key, or refresh token in this repo.

Weather comes from Open-Meteo and needs no key. The default place is Chiang Rai. It shows before anyone signs in, including on the setup page.

Opening the dashboard shows the last loaded calendars, local events, family list, lists, chores, to-dos, meals, messages, info, inbox, and weather straight away. A small note says updating…, then updated with the time, once a fresh copy has arrived. Google calendars, Gmail, and every sheet tab load at the same time. The sheet tabs are read in one batch. A section that fails shows its own error and does not stop the others. That saved copy is stored in this browser for the signed-in Google account, so a shared device does not mix inboxes or calendars. Sign out clears that account's copy. Adding, editing, ticking, or deleting updates the screen immediately and still writes to the sheet. If the write fails, that section shows the error. Gmail stays read-only.

## Set up Google

1. Create a Google Cloud project. In APIs & Services, enable these three APIs: Google Calendar API, Gmail API, and Google Sheets API.

2. Open the OAuth consent screen. Choose External, and keep the app in Testing. Add these scopes:
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/spreadsheets`
   Gmail is read-only. The inbox lists mail and opens it in Gmail. The dashboard cannot send, delete, or change mail. Add every family member as a test user. In testing mode only those people can sign in.

3. Create an OAuth client ID. Application type: Web application. Under Authorised JavaScript origins add `https://janvanhal.github.io` (no path, no trailing slash). Leave the redirect URI blank. This page signs in with the browser token flow. Copy the client ID.

4. Create a Google Sheet. The ID is the long string in the sheet URL, between `/d/` and `/edit`. Share the sheet with every family member as Editor. The first sign-in creates any missing tabs and their header rows: `members`, `schedules`, `shopping`, `chores`, `todos`, `messages`, `meals`, `info`, `events`, and `favourites`. Tabs that already exist are kept, including the original member and schedule columns. You do not need to add those tabs yourself. Favourites are a new tab (`id`, `list`, `text`) so the family shares starred shopping items, chores, to-dos, and dishes. Existing list rows are left as they are.

5. Open `js/config.js`. Paste the client ID into `CLIENT_ID` and the sheet ID into `SHEET_ID`. Commit and push. Reload https://janvanhal.github.io/family-dashboard/. If either value is still empty, the setup page asks for them.

Open the site from that GitHub Pages address. Google will refuse sign-in from a different origin. While the app is in Testing, each Google account must be on the test-user list.

## Setup page and family link

When this browser has no Client ID or Sheet ID, the setup page asks you to paste both and press Save. That stores them in this browser only. Saved values are used first. `js/config.js` is the fallback when nothing is saved.

After saving, **Copy family link** copies https://janvanhal.github.io/family-dashboard/ with both values in the link. Open that link on another device. The dashboard saves the values in that browser, removes them from the address bar straight away, and continues to sign-in.

Settings includes Google setup. It shows whether the values are set, with the Client ID shortened, and can change them, copy the family link, or clear the saved values. After a clear, the app uses `js/config.js` again, or the setup page when those are empty too.

## What it does

- Home has two small 24-hour clock cards, Local and Amsterdam. Local uses the timezone from Settings (default Asia/Bangkok). Amsterdam is Europe/Amsterdam and follows daylight saving. Both update every second. The digits are about 2.5–3rem and scale down so the full HH:MM:SS stays inside the card. The zone label and the date are each one small line. The cards are no taller than Weather and Today. Each card has its own drag handle and Hide/Show button, and each is the same width as the other home cards. A saved layout that still has the old single Clock card becomes these two cards. Under that, Today lists events from the signed-in person's Google calendars and events added in the dashboard. Add event on Home writes to the events tab. Home also shows weather for the saved place, open chores, open to-dos, today's meals, the latest messages, and a few inbox emails. Each section can be dragged to a new place (mouse or touch) and hidden or shown with the button on its title. The order and which sections are hidden are saved on this browser only. Reset layout is in Settings.
- Calendar merges the Google calendars that this account has chosen to show. A calendar is coloured with a family member's colour when its id matches that member's Google email. Otherwise it keeps the colour Google gave the calendar. Local events from the events tab sit beside those Google events, in the colour chosen for the event. They still show when Google calendars are hidden or cannot be loaded. A failed save or load shows an error on the page. Click a local event to edit or delete it. Add event is on the calendar and on Home. Switch between week and month, and move with Previous, Next, and Today. Click or tap a day to open a details panel under the calendar. On a large screen the panel is half the page width. On a phone it is the full width. It lists every event that day: title, time or all day, who, the Google calendar name or Local, and location and description when Google sends them. Close hides the panel. Another day switches it. The schedules tab in the sheet is left as it is.
- Family is the list of people: name, colour, emoji, and Google email. Add or edit offers ten colour buttons (the colour box still sets a custom colour) and ten emoji buttons. The emoji shows next to that person's name. Someone with no emoji shows their initial. Existing colours stay as they are. Tick "Also show Brussels time on shifts" for anyone who wants a Europe/Brussels clock on their shifts (this follows daylight saving). Stored in the sheet. The emoji is an extra column on the members tab.
- Mail shows the latest 10 inbox messages for the signed-in account: sender, subject, time in the timezone from Settings, and the first five lines of the message as plain text. Chips above the list (All, plus filters such as School, Sport, and Work) keep only messages whose sender words or subject words match. Each one opens that email in Gmail in a new tab. Read only.
- Shop, Chores, and To-dos are shared lists. Each item has an assigned person, a done tick, and a star. The star saves that item as a favourite on the `favourites` tab. Favourite chips add it back in one tap. Copy list copies the open items as plain text, one per line under a title, and confirms Copied.
- Board is a family message list: short posts with author and time, newest first. Times use the timezone from Settings.
- Meals is Monday to Sunday, with breakfast, lunch, and dinner. The same plan repeats each week. Day cards wrap so each one stays about 260px wide: four on the first row and three on the second on a laptop, two per row on a tablet, and one per row on a phone. The favourite star sits inside the dish field, so the field and the star stay inside the card. Today's card stays highlighted. Star a dish to save it as a favourite. Tap a favourite, then tap a day's slot to place it. Copy list copies the week's plan as plain text and confirms Copied.
- Info is a shared box for things like wifi, a doctor, or emergency numbers.
- Weather is the current conditions and a short forecast for the place in Settings, with an icon for the sky (sun, partly cloudy, cloud, fog, drizzle, rain, thunderstorm, snow, or a clear night). It does not need a sign-in.
- Settings can show or hide each of the signed-in account's Google calendars. Hidden calendars stay off Home and Calendar. Local events still show. That choice is remembered for that Google account on this browser. Settings also adds, edits, and removes mail filters (a name, plus sender words and subject words). A message matches when the sender words all appear in the From line, or the subject words all appear in the subject. Filters are remembered the same way. School, Sport, and Work start as examples, each with a simple word. Settings also stores the weather place (search uses Open-Meteo geocoding), the timezone, and the currency (THB, EUR, or USD). Any amount the dashboard shows uses that currency. Defaults are Chiang Rai, Asia/Bangkok, and THB. Those three are saved in this browser and do not change the Google Client ID or Sheet ID. Reset layout puts the home cards back in their original order and shows them all.

The theme button switches light and dark and remembers the choice on that device. Settings has four colour sets, shown as swatches: Terracotta (the default), Ocean, Forest, and Lavender. Each works in light and dark. The choice is saved on this device and applied as the page loads. Sign out is in the top bar, next to the signed-in account.

New panels follow the same pattern: a nav button, a section in `index.html`, and a `js` file. Sheet-backed panels get a tab in `js/sheets.js`.
