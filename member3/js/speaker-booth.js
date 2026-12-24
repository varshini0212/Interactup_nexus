// js/speaker-booth.js
// Member 3 - Speaker Booth.
// Adds: "Save my session" (after the 30-second countdown finishes) and a list of
// previous sessions. The existing countdown, topic and waveform are NOT changed.
// This file does NOT analyse speech. The sample scores on the page are never saved.
(() => {
  const sb = window.supabaseClient; // created in js/supabase.js (Member 1)
  if (!sb) {
    console.error('speaker-booth.js: window.supabaseClient is missing. Check the script order in index.html.');
    return;
  }

  const $ = (id) => document.getElementById(id);
  const startBtn = $('start');
  const finishBtn = $('finish-session');
  const promptEl = $('prompt');
  const clockEl = $('clock');
  const msgEl = $('session-msg');
  const historyEl = $('session-history');

  const BOOTH_SECONDS = 30;
  let roundStarted = false; // true after "Try the Speaker Booth" is clicked
  let roundSaved = false;   // stops the same round being saved twice
  let roundTopic = '';      // the topic that was on screen when the round started

  function setMsg(text, ok = false) {
    if (!msgEl) return;
    msgEl.textContent = text;
    msgEl.className = 'auth-msg' + (text ? (ok ? ' ok' : ' err') : '');
  }

  function readTopic() {
    // The page shows the topic inside curly quotes. Remove them before saving.
    const raw = promptEl ? promptEl.textContent : '';
    return raw.replace(/^[\s\u201C\u201D"]+|[\s\u201C\u201D"]+$/g, '').trim();
  }

  function openLogin() {
    // auth.js opens the login modal when this header link is clicked.
    const link = $('login-link');
    if (link) link.click();
  }

  async function getUser() {
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session) return null;
    return data.session.user;
  }

  // ---- Start: remember the topic for this round ----
  // The inline script in index.html runs its own click handler first and resets the clock to 00:30.
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      roundTopic = readTopic();
      roundStarted = true;
      roundSaved = false;
      setMsg('');
    });
  }

  // ---- Save the completed round ----
  if (finishBtn) {
    finishBtn.addEventListener('click', async () => {
      if (!roundStarted) {
        setMsg('Start a round with "Try the Speaker Booth" first.');
        return;
      }
      if (roundSaved) {
        setMsg('This round is already saved.', true);
        return;
      }
      if (clockEl && clockEl.textContent.trim() !== '00:00') {
        setMsg('Let the 30 seconds finish before saving.');
        return;
      }
      if (!roundTopic) {
        setMsg('This round has no topic. Click New Topic and start again.');
        return;
      }

      const user = await getUser();
      if (!user) {
        setMsg('Log in to save your session.');
        openLogin();
        return;
      }

      finishBtn.disabled = true;
      setMsg('Saving\u2026', true);

      const { error } = await sb.from('speaker_sessions').insert({
        user_id: user.id,
        topic: roundTopic,
        duration_seconds: BOOTH_SECONDS
      });

      finishBtn.disabled = false;

      if (error) {
        setMsg('Could not save your session: ' + error.message);
        return;
      }

      roundSaved = true;
      setMsg('Session saved.', true);
      loadHistory(user);
    });
  }

  // ---- Previous sessions list ----
  function showHistoryNote(text) {
    if (!historyEl) return;
    historyEl.textContent = '';
    const li = document.createElement('li');
    li.textContent = text;
    historyEl.appendChild(li);
  }

  async function loadHistory(user) {
    if (!historyEl) return;
    if (!user) {
      showHistoryNote('Log in to see your previous sessions.');
      return;
    }

    showHistoryNote('Loading\u2026');

    const { data, error } = await sb
      .from('speaker_sessions')
      .select('id, topic, duration_seconds, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) {
      showHistoryNote('Could not load previous sessions.');
      return;
    }
    if (!data || data.length === 0) {
      showHistoryNote('No saved sessions yet. Complete a round and save it.');
      return;
    }

    historyEl.textContent = '';
    data.forEach((s) => {
      const li = document.createElement('li');
      const date = new Date(s.created_at).toLocaleDateString();
      li.textContent = `${date} \u00B7 ${s.duration_seconds}s \u2014 ${s.topic}`;
      historyEl.appendChild(li);
    });
  }

  // Runs once on page load (INITIAL_SESSION) and on every login/logout.
  sb.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => loadHistory(session ? session.user : null), 0);
  });
})();
