# Family Home

A small home dashboard for Jan's family in Chiang Rai. It runs as a static site on GitHub Pages at https://janvanhal.github.io/family-dashboard/. There is no server. Each person signs in with their own Google account. Shared lists live in one Google Sheet.

The clock uses Bangkok time (24-hour) and the week starts on Monday. Sign-in uses Google Identity Services in the browser. `js/config.js` holds `CLIENT_ID` and `SHEET_ID`. Both are empty in the repo until you fill them in. The client ID is not a secret. Never put a client secret, API key, or refresh token in this repo.

## Set up Google

1. Create a Google Cloud project. In APIs & Services, enable these three APIs: Google Calendar API, Gmail API, and Google Sheets API.

2. Open the OAuth consent screen. Choose External, and keep the app in Testing. Add these scopes:
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/spreadsheets`
   Gmail is requested now so a later update can read mail without asking everyone to consent again. Add every family member as a test user. In testing mode only those people can sign in.

3. Create an OAuth client ID. Application type: Web application. Under Authorised JavaScript origins add `https://janvanhal.github.io` (no path, no trailing slash). Leave the redirect URI blank. This page signs in with the browser token flow. Copy the client ID.

4. Create a Google Sheet. The ID is the long string in the sheet URL, between `/d/` and `/edit`. Share the sheet with every family member as Editor. The dashboard creates the `members` and `schedules` tabs and their header rows the first time someone signs in. You do not need to add those tabs yourself.

5. Open `js/config.js`. Paste the client ID into `CLIENT_ID` and the sheet ID into `SHEET_ID`. Commit and push. Reload https://janvanhal.github.io/family-dashboard/. If either value is still empty, the page shows a setup note instead of a broken sign-in.

Open the site from that GitHub Pages address. Google will refuse sign-in from a different origin. While the app is in Testing, each Google account must be on the test-user list.

## What it does

- Home shows today's Bangkok date and time, events from the signed-in person's Google calendars, and who is scheduled to work.
- Calendar merges all of that person's Google calendars. A calendar is coloured with a family member's colour when its id matches that member's Google email. Otherwise it keeps the colour Google gave the calendar. Switch between week and month, and move with Previous, Next, and Today.
- Work is a Monday-to-Sunday grid. Add, edit, or delete a shift. Times are entered and shown in Bangkok time. Tick "Repeat every week" to copy the shift onto the same weekday from that date onward. Editing or deleting a repeating shift changes the whole series.
- Family is the list of people: name, colour, and Google email. Tick "Also show Brussels time on shifts" for anyone who wants a Europe/Brussels clock on their shifts (this follows daylight saving). Stored in the sheet.

The theme button switches light and dark and remembers the choice on that device. Sign out is in the top bar, next to the signed-in account.

More panels can be added later: a nav button, a section in `index.html`, and a `js` file. Gmail is not shown yet.
