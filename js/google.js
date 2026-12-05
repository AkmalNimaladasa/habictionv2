(() => {
  'use strict';
  const storeKey = 'habiction-google-oauth-client-id';
  const gisURL = 'https://accounts.google.com/gsi/client';
  const userinfoURL = 'https://openidconnect.googleapis.com/v1/userinfo';
  const eventsURL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const baseScopes = ['openid', 'email', 'profile'];
  const calendarRead = 'https://www.googleapis.com/auth/calendar.events.readonly';
  const calendarOwn = 'https://www.googleapis.com/auth/calendar.events.owned';
  let clientId = '';
  try { clientId = localStorage.getItem(storeKey) || ''; } catch (_) {}
  let gisLoading, session = null, epoch = 0, pending = false;
  const normalizeClient = value => String(value || '').trim();
  function isClientId(value) {
    return /^[a-z0-9][a-z0-9.-]{8,200}\.apps\.googleusercontent\.com$/i.test(value);
  }
  function getClientId() {
    const id = clientId || normalizeClient(window.HABI_GOOGLE_CLIENT_ID);
    return isClientId(id) ? id : '';
  }
  function setClientId(value) {
    const id = normalizeClient(value);
    if (id && !isClientId(id)) throw new Error('Enter a Google OAuth Web client ID ending in .apps.googleusercontent.com.');
    if (id !== clientId) {
      clearSession();
      clientId = id;
      try {
        if (id) localStorage.setItem(storeKey, id);
        else localStorage.removeItem(storeKey);
      } catch (_) {}
    }
    return getClientId();
  }
  function clearSession() { session = null; epoch++; }
  function active() { return Boolean(session && session.expiresAt > Date.now()); }
  function getStatus() {
    return {
      configured: Boolean(getClientId()),
      connected: active(),
      profile: active() ? { ...session.profile } : null,
      expiresAt: active() ? session.expiresAt : null
    };
  }
  // Call only from a deliberate connection gesture. No Google script is loaded
  // merely by opening this public static app when the integration is unused.
  function prepare() {
    if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
    if (gisLoading) return gisLoading;
    gisLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const finish = callback => {
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        callback();
      };
      const failed = () => finish(() => {
        script.remove();
        reject(new Error('Google sign-in did not load. Check your connection or browser content blocker and retry.'));
      });
      const timer = setTimeout(failed, 12000);
      script.src = gisURL;
      script.async = true;
      script.onload = () => window.google?.accounts?.oauth2
        ? finish(() => resolve(window.google.accounts.oauth2))
        : failed();
      script.onerror = failed;
      document.head.append(script);
    }).catch(error => { gisLoading = null; throw error; });
    return gisLoading;
  }
  function googleError(error) {
    const type = error?.type || error?.error;
    switch (type) {
      case 'popup_closed': return 'The Google window was closed. Try again when you’re ready.';
      case 'popup_failed_to_open': return 'Allow pop-ups for this site, then retry Google sign-in.';
      case 'access_denied': return 'Google permission was declined. Nothing was changed.';
      case 'invalid_client':
      case 'origin_mismatch':
      case 'redirect_uri_mismatch': return 'Check the OAuth Web client ID and authorize this site’s exact origin in Google Cloud.';
      case 'org_internal': return 'This Google OAuth client is restricted to a different Workspace organization.';
      case 'immediate_failed':
      case 'interaction_required': return 'Google needs your confirmation. Tap Connect again.';
      default: return 'Google could not complete the connection. Check the OAuth web client settings and retry.';
    }
  }
  function scoped(sessionValue, scope) {
    return !scope || !!(sessionValue?.scopes.has(scope) || (scope === calendarRead && sessionValue?.scopes.has(calendarOwn)));
  }
  async function googleJSON(url, token, options = {}) {
    const res = await fetch(url, {
      ...options,
      cache: 'no-store',
      credentials: 'omit',
      headers: { ...options.headers, Authorization: 'Bearer ' + token }
    });
    if (res.status === 401) {
      if (session?.token === token) clearSession();
      throw new Error('Your Google session expired. Reconnect and try again.');
    }
    if (res.status === 403) {
      const body = await res.json().catch(() => ({}));
      if (body.error?.status === 'SERVICE_DISABLED' || body.error?.errors?.some(x => x.reason === 'accessNotConfigured') ||
          body.error?.details?.some(x => x.reason === 'SERVICE_DISABLED')) {
        throw new Error('Enable Google Calendar API in the project that owns this OAuth client.');
      }
      if (body.error?.errors?.some(x => /quota|limit/i.test(x.reason))) {
        throw new Error('Google Calendar is temporarily at its usage limit. Wait a moment and retry.');
      }
      throw new Error('Google did not grant access. Check the selected account and Calendar permissions.');
    }
    if (!res.ok) throw new Error('Google returned an error (' + res.status + '). Please retry.');
    return res.json();
  }
  function requestToken(gis, id, scope, prior) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(value);
      };
      const timer = setTimeout(() => finish(reject, new Error('Google did not finish connecting. Close the popup and retry.')), 120000);
      const scopes = [...baseScopes, ...(scope ? [scope] : [])];
      const client = gis.initTokenClient({
        client_id: id,
        scope: scopes.join(' '),
        include_granted_scopes: true,
        ...(prior?.email ? { hint: prior.email } : {}),
        callback: result => result?.error || !result?.access_token
          ? finish(reject, new Error(googleError(result)))
          : finish(resolve, result),
        error_callback: error => finish(reject, new Error(googleError(error)))
      });
      try {
        client.requestAccessToken({ prompt: prior ? '' : 'select_account' });
      } catch (error) {
        finish(reject, new Error(googleError(error)));
      }
    });
  }
  async function connect(scope) {
    const id = getClientId();
    if (!id) throw new Error('Add your Google OAuth Web client ID to enable Google sign-in and Calendar.');
    if (active() && scoped(session, scope)) return session;
    if (pending) throw new Error('A Google connection is already in progress.');
    pending = true;
    const startEpoch = epoch;
    const prior = active() ? session.profile : null;
    try {
      const gis = await prepare();
      if (startEpoch !== epoch) throw new Error('Google connection cancelled.');
      const result = await requestToken(gis, id, scope, prior);
      const scopes = new Set(String(result.scope || '').split(/\s+/).filter(Boolean));
      if (!scoped({ scopes }, scope)) throw new Error('Google Calendar permission was not granted. Nothing was changed.');
      const profile = await googleJSON(userinfoURL, result.access_token);
      if (startEpoch !== epoch) throw new Error('Google connection cancelled.');
      if (!profile.sub || !profile.email || profile.email_verified !== true) throw new Error('Google did not return a verified email address.');
      if (prior && prior.id !== profile.sub) throw new Error('Google selected a different account. Disconnect first to switch accounts.');
      const secs = Number(result.expires_in);
      session = {
        token: result.access_token, scopes,
        expiresAt: Date.now() + (Number.isFinite(secs) && secs > 30 ? (secs - 20) * 1000 : 30000),
        profile: { id: String(profile.sub), name: String(profile.name || 'Google account'), email: String(profile.email) }
      };
      return session;
    } finally { pending = false; }
  }
  async function signIn() {
    await connect();
    return getStatus();
  }
  function signOut() {
    clearSession(); // Do not revoke permissions for other sessions or accounts.
    return getStatus();
  }
  async function listUpcoming() {
    const current = await connect(calendarRead);
    const now = new Date();
    const until = new Date(now.getTime() + 7 * 86400000);
    const query = new URLSearchParams({
      timeMin: now.toISOString(), timeMax: until.toISOString(),
      singleEvents: 'true', orderBy: 'startTime', maxResults: '15',
      fields: 'items(id,summary,start(date,dateTime),end(date,dateTime),status)'
    });
    const data = await googleJSON(eventsURL + '?' + query, current.token);
    if (session !== current) throw new Error('Google session changed. Refresh Calendar again.');
    return (data.items || []).filter(x => x.status !== 'cancelled' && (x.start?.dateTime || x.start?.date)).map(x => ({
      id: x.id, title: x.summary || 'Busy', start: x.start.dateTime || x.start.date,
      end: x.end?.dateTime || x.end?.date || '', allDay: Boolean(x.start.date)
    }));
  }
  function eventInput(input = {}) {
    const {start, end, minutes = 0, repeatDaily = false} = input;
    const startTime = new Date(start);
    if (!Number.isFinite(startTime.getTime()) || startTime.getTime() <= Date.now()) {
      throw new Error('Choose a reminder time in the future.');
    }
    const endTime = end ? new Date(end) : new Date(startTime.getTime() + 15 * 60000);
    if (!Number.isFinite(endTime.getTime()) || endTime <= startTime) throw new Error('End time must follow the start time.');
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) throw new Error('Choose a notification between 0 and 1,440 minutes before the reminder.');
    if (startTime.getTime() - minutes * 60000 <= Date.now()) throw new Error('Choose a notification time that has not passed.');
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    return {
      summary: 'Personal check-in',
      visibility: 'private',
      transparency: 'transparent',
      start: { dateTime: startTime.toISOString(), ...(repeatDaily ? {timeZone} : {}) },
      end: { dateTime: endTime.toISOString(), ...(repeatDaily ? {timeZone} : {}) },
      ...(repeatDaily ? {recurrence: ['RRULE:FREQ=DAILY']} : {}),
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes }] }
    };
  }
  async function addReminder(input) {
    eventInput(input);
    const current = await connect(calendarOwn);
    const payload = eventInput(input);
    const data = await googleJSON(eventsURL + '?sendUpdates=none', current.token, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!data.id) throw new Error('Google did not confirm the reminder.');
    return { id: data.id, title: data.summary, start: data.start?.dateTime, link: data.htmlLink || '' };
  }
  window.HabGoogle = Object.freeze({ getClientId, setClientId, getStatus, prepare, signIn, signOut, listUpcoming, addReminder });
})();
