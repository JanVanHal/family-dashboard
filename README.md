# Family Home

A small home dashboard for Jan's family in Chiang Rai. It runs as a static site on GitHub Pages at https://janvanhal.github.io/family-dashboard/. There is no server. Each person signs in with their own Google account. Shared lists live in one Google Sheet.

The clock uses the timezone from Settings (24-hour). The default is Asia/Bangkok, and the week starts on Monday. Sign-in uses Google Identity Services in the browser. `js/config.js` holds `CLIENT_ID` and `SHEET_ID`. Both are empty in the repo until you fill them in. Values saved in the browser win over that file. The client ID is not a secret. Never put a client secret, API key, or refresh token in this repo.

Weather comes from Open-Meteo and needs no key. The default place is Chiang Rai. It shows before anyone signs in, including on the setup page.

## Set up Google

1. Create a Google Cloud project. In APIs & Services, enable these three APIs: Google Calendar API, Gmail API, and Google Sheets API.

2. Open the OAuth consent screen. Choose External, and keep the app in Testing. Add these scopes:
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/spreadsheets`
   Gmail is read-only. The inbox lists mail and opens it in Gmail. The dashboard cannot send, delete, or change mail. Add every family member as a test user. In testing mode only those people can sign in.

3. Create an OAuth client ID. Application type: Web application. Under Authorised JavaScript origins add `https://janvanhal.github.io` (no path, no trailing slash). Leave the redirect URI blank. This page signs in with the browser token flow. Copy the client ID.

4. Create a Google Sheet. The ID is the long string in the sheet URL, between `/d/` and `/edit`. Share the sheet with every family member as Editor. The first sign-in creates any missing tabs and their header rows: `members`, `schedules`, `shopping`, `chores`, `todos`, `messages`, `meals`, `info`, and `events`. Tabs that already exist are kept, including the original member and schedule columns. You do not need to add those tabs yourself.

5. Open `js/config.js`. Paste the client ID into `CLIENT_ID` and the sheet ID into `SHEET_ID`. Commit and push. Reload https://janvanhal.github.io/family-dashboard/. If either value is still empty, the setup page asks for them.

Open the site from that GitHub Pages address. Google will refuse sign-in from a different origin. While the app is in Testing, each Google account must be on the test-user list.

## Setup page and family link

When this browser has no Client ID or Sheet ID, the setup page asks you to paste both and press Save. That stores them in this browser only. Saved values are used first. `js/config.js` is the fallback when nothing is saved.

After saving, **Copy family link** copies https://janvanhal.github.io/family-dashboard/ with both values in the link. Open that link on another device. The dashboard saves the values in that browser, removes them from the address bar straight away, and continues to sign-in.

Settings includes Google setup. It shows whether the values are set, with the Client ID shortened, and can change them, copy the family link, or clear the saved values. After a clear, the app uses `js/config.js` again, or the setup page when those are empty too.

## What it does

- Home puts a large 24-hour clock at the top, with the date, in the timezone from Settings. It updates every second. Under it are today's events from the signed-in person's Google calendars, family events, and who is scheduled to work. Add event on Home writes to the shared family calendar. It also shows weather for the saved place, open chores, open to-dos, today's meals, the latest messages, and a few inbox emails. Each of those sections can be dragged to a new place (mouse or touch) and hidden or shown with the button on its title. Reset layout puts them back. The order and which sections are hidden are saved on this browser only.
- Calendar merges the Google calendars that this account has chosen to show. A calendar is coloured with a family member's colour when its id matches that member's Google email. Otherwise it keeps the colour Google gave the calendar. Family events from the sheet sit beside those Google events, in the colour chosen for the event. Click a family event to edit or delete it. Add event is on the calendar and on Home. Switch between week and month, and move with Previous, Next, and Today.
- Work is a Monday-to-Sunday grid. Add, edit, or delete a shift. Times are entered and shown in the timezone from Settings. Tick "Repeat every week" to copy the shift onto the same weekday from that date onward. Editing or deleting a repeating shift changes the whole series. A member can still show Brussels time on their shifts as well.
- Family is the list of people: name, colour, emoji, and Google email. Add or edit offers ten colour buttons (the colour box still sets a custom colour) and ten emoji buttons. The emoji shows next to that person's name. Someone with no emoji shows their initial. Existing colours stay as they are. Tick "Also show Brussels time on shifts" for anyone who wants a Europe/Brussels clock on their shifts (this follows daylight saving). Stored in the sheet. The emoji is an extra column on the members tab.
- Mail shows the latest 15 inbox messages for the signed-in account: sender, subject, and time in the timezone from Settings. Chips above the list (All, plus filters such as School, Sport, and Work) keep only messages whose sender words or subject words match. Each one opens that email in Gmail in a new tab. Read only.
- Shop, Chores, and To-dos are shared lists. Each item has an assigned person and a done tick.
- Board is a family message list: short posts with author and time, newest first. Times use the timezone from Settings.
- Meals is Monday to Sunday, with breakfast, lunch, and dinner. The same plan repeats each week.
- Info is a shared box for things like wifi, a doctor, or emergency numbers.
- Weather is the current conditions and a short forecast for the place in Settings, with an icon for the sky (sun, partly cloudy, cloud, fog, drizzle, rain, thunderstorm, snow, or a clear night). It does not need a sign-in.
- Settings can show or hide each of the signed-in account's Google calendars. Hidden calendars stay off Home and Calendar. That choice is remembered for that Google account on this browser. Settings also adds, edits, and removes mail filters (a name, plus sender words and subject words). A message matches when the sender words all appear in the From line, or the subject words all appear in the subject. Filters are remembered the same way. School, Sport, and Work start as examples, each with a simple word. Settings also stores the weather place (search uses Open-Meteo geocoding), the timezone, and the currency (THB, EUR, or USD). Any amount the dashboard shows uses that currency. Defaults are Chiang Rai, Asia/Bangkok, and THB. Those three are saved in this browser and do not change the Google Client ID or Sheet ID.

The theme button switches light and dark and remembers the choice on that device. Sign out is in the top bar, next to the signed-in account.

New panels follow the same pattern: a nav button, a section in `index.html`, and a `js` file. Sheet-backed panels get a tab in `js/sheets.js`.
