# Habiction v2

A mobile-first PWA for five areas: job, business, marriage, finances, and habits. Complete reps to earn XP, advance along the map, and collect coins from daily chests, weekly challenges, and achievement badges. Spend coins on outfits for Pip. No streak penalties or paid/random rewards. Sound, haptics and reminders are opt-in.

## Run and test

```sh
python3 -m http.server 4173
node --test tests/*.cjs
```

GitHub Pages serves the root. There is no build step. Existing guest reps, XP, recent chat history, and reflections migrate on the same device. A Google account has its own local profile. It is not a server login or an encrypted vault; it does not sync progress across devices. Local browser storage can be read by other apps on the same origin, including other Pages projects on the same GitHub account. Do not store sensitive details on a shared browser or untrusted origin.

## Set up Google

1. In Google Cloud, enable **Google Calendar API**, then configure your OAuth app and create an OAuth client of type **Web application**.
2. Add the exact JavaScript origin `https://akmalnimaladasa.github.io` without a repository path. For local testing, add the exact preview origin, e.g. `http://localhost:4173`.
3. If the OAuth publishing status is Testing, add your Google account as a test user. Ensure the app can request the Calendar scopes.
4. Copy only the **public client ID** into Habiction Settings. For a deployment-wide default, set it in `js/google-config.js`. Never add a client secret.
5. Sign in from Habiction. Upcoming events and adding reminders ask for separate scopes as needed. Access tokens and live Calendar events are in memory only.

A browser daily check-in works while Habiction remains open. For alerts when closed, create a one-time or daily private **Personal check-in** event from Plan and enable Google Calendar notifications on your device. An .ics download supports a single event as a fallback.

## Coach privacy

Local mode is a rules-based coach, not an AI model. Optionally enable Groq in Settings using your own API key, which is held in memory until reload or sign-out. Groq receives the current chat message and up to eight recent opted-in turns; the app does not send your ledger, calendar, journal, or task list. Treat anything you type into the remote chat as shared with Groq. Do not publish or chat-send API keys.
