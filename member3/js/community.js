// js/community.js
// Member 3 - Connect Circles, Campus Chapter applications, Builder applications.
// Every part checks for its own HTML element first, so the file never breaks the page.
(() => {
  const sb = window.supabaseClient; // created in js/supabase.js (Member 1)
  if (!sb) {
    console.error('community.js: window.supabaseClient is missing. Check the script order in index.html.');
    return;
  }

  const $ = (id) => document.getElementById(id);
  const DUPLICATE_ERROR = '23505'; // Postgres code for a unique-constraint violation

  function setMsg(el, text, ok = false) {
    if (!el) return;
    el.textContent = text;
    el.className = 'auth-msg' + (text ? (ok ? ' ok' : ' err') : '');
  }

  function openLogin() {
    const link = $('login-link');
    if (link) link.click();
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  async function getUser() {
    const { data, error } = await sb.auth.getSession();
    if (error || !data.session) return null;
    return data.session.user;
  }

  let currentUser = null;

  // =====================================================
  // 1) CONNECT CIRCLES
  // =====================================================
  const circlesList = $('circles-list');
  const circlesMsg = $('circles-msg');
  let circles = [];
  let myCircleIds = new Set();

  function renderCircles() {
    if (!circlesList) return;
    circlesList.textContent = '';

    if (circles.length === 0) {
      circlesList.appendChild(makeEl('p', '', 'No circles available yet.'));
      return;
    }

    circles.forEach((c, i) => {
      const joined = myCircleIds.has(c.id);

      const article = makeEl('article', 'init');
      const meta = makeEl('div', 'meta');
      meta.appendChild(makeEl('em', '', 'Circle'));
      meta.appendChild(makeEl('span', '', String(i + 1).padStart(2, '0')));

      const body = makeEl('div');
      body.appendChild(makeEl('h3', '', c.name));
      body.appendChild(makeEl('p', '', c.description));

      const btn = makeEl('button', 'link', joined ? 'Joined \u2713' : (currentUser ? 'Join circle \u2192' : 'Log in to join \u2192'));
      btn.type = 'button';
      btn.dataset.circleId = c.id;
      btn.disabled = joined;

      article.appendChild(meta);
      article.appendChild(body);
      article.appendChild(btn);
      circlesList.appendChild(article);
    });
  }

  async function loadCircles() {
    if (!circlesList) return;
    setMsg(circlesMsg, 'Loading circles\u2026', true);

    const { data, error } = await sb
      .from('circles')
      .select('id, name, description')
      .order('name', { ascending: true });

    if (error) {
      setMsg(circlesMsg, 'Could not load circles: ' + error.message);
      return;
    }
    circles = data || [];

    myCircleIds = new Set();
    if (currentUser) {
      const { data: mine, error: mineError } = await sb
        .from('circle_members')
        .select('circle_id')
        .eq('user_id', currentUser.id);

      if (mineError) {
        setMsg(circlesMsg, 'Could not load your memberships: ' + mineError.message);
      } else {
        myCircleIds = new Set(mine.map((m) => m.circle_id));
      }
    }

    renderCircles();
    setMsg(circlesMsg, '');
  }

  if (circlesList) {
    circlesList.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-circle-id]');
      if (!btn) return;

      const user = await getUser();
      if (!user) {
        setMsg(circlesMsg, 'Log in to join a circle.');
        openLogin();
        return;
      }

      const circleId = btn.dataset.circleId;
      btn.disabled = true;

      const { error } = await sb
        .from('circle_members')
        .insert({ circle_id: circleId, user_id: user.id });

      if (error && error.code !== DUPLICATE_ERROR) {
        btn.disabled = false;
        setMsg(circlesMsg, 'Could not join this circle: ' + error.message);
        return;
      }

      myCircleIds.add(circleId);
      setMsg(circlesMsg,
        error ? 'You are already a member of this circle.' : 'You joined the circle.',
        true);
      renderCircles();
    });
  }

  // =====================================================
  // 2) CAMPUS CHAPTER APPLICATION
  // =====================================================
  const chapterForm = $('chapter-form');
  const chapterMsg = $('chapter-msg');
  const chapterSubmit = $('chapter-submit');

  if (chapterForm) {
    chapterForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const user = await getUser();
      if (!user) {
        setMsg(chapterMsg, 'Log in to submit a chapter application.');
        openLogin();
        return;
      }

      const payload = {
        user_id: user.id,
        full_name: $('chapter-name').value.trim(),
        email: $('chapter-email').value.trim(),
        college_name: $('chapter-college').value.trim(),
        application_details: $('chapter-details').value.trim()
      };

      if (chapterSubmit) chapterSubmit.disabled = true;
      setMsg(chapterMsg, 'Submitting\u2026', true);

      const { error } = await sb.from('chapter_applications').insert(payload);

      if (chapterSubmit) chapterSubmit.disabled = false;

      if (error) {
        setMsg(chapterMsg, 'Could not submit your application: ' + error.message);
        return;
      }

      chapterForm.reset();
      setMsg(chapterMsg, 'Thank you! Your campus chapter application has been received.', true);
    });
  }

  // =====================================================
  // 3) BUILDER APPLICATIONS (Founder Circles, Pitch Practice)
  // =====================================================
  const builderMsg = $('builder-msg');
  const builderButtons = document.querySelectorAll('button[data-program]');

  function renderBuilderButtons(appliedPrograms) {
    builderButtons.forEach((btn) => {
      const done = appliedPrograms.has(btn.dataset.program);
      btn.disabled = done;
      btn.textContent = done ? 'Applied \u2713' : 'Apply \u2192';
    });
  }

  async function loadBuilderStatus() {
    if (builderButtons.length === 0) return;

    let applied = new Set();
    if (currentUser) {
      const { data, error } = await sb
        .from('builder_applications')
        .select('program')
        .eq('user_id', currentUser.id);

      if (error) {
        setMsg(builderMsg, 'Could not load your applications: ' + error.message);
      } else {
        applied = new Set(data.map((r) => r.program));
      }
    }
    renderBuilderButtons(applied);
  }

  builderButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const program = btn.dataset.program;

      const user = await getUser();
      if (!user) {
        setMsg(builderMsg, 'Log in to apply for ' + program + '.');
        openLogin();
        return;
      }

      btn.disabled = true;
      const { error } = await sb
        .from('builder_applications')
        .insert({ user_id: user.id, program: program });

      if (error && error.code !== DUPLICATE_ERROR) {
        btn.disabled = false;
        setMsg(builderMsg, 'Could not submit your application: ' + error.message);
        return;
      }

      setMsg(builderMsg,
        error ? 'You have already applied to ' + program + '.' : 'Application received for ' + program + '.',
        true);
      btn.textContent = 'Applied \u2713';
    });
  });

  // =====================================================
  // Keep everything in sync with login state
  // =====================================================
  sb.auth.onAuthStateChange((_event, session) => {
    setTimeout(async () => {
      currentUser = session ? session.user : null;
      await loadCircles();
      await loadBuilderStatus();
    }, 0);
  });
})();
