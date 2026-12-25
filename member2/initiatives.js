/* Initiatives + shared helpers (window.IU). Load BEFORE projects.js and events.js. */
(() => {
  'use strict';
  // Member 1's client. This file never calls createClient.
  const db = window.supabaseClient;

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  // Status line placed just before a list container
  function status(anchor, text = '', type = 'info') {
    let box = anchor.previousElementSibling;
    if (!box || !box.classList.contains('iu-status')) {
      box = el('p', { className: 'iu-status' });
      box.setAttribute('role', 'status');
      box.style.cssText = 'margin:12px 0;font-size:14px;font-weight:600';
      anchor.before(box);
    }
    box.textContent = text;
    box.style.color = { error: '#ae3025', success: '#2f7d32', info: 'inherit' }[type];
  }

  async function userId() {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    return data.session?.user.id ?? null;
  }

  // Runs on first load and whenever the signed-in user changes
  function onUser(callback) {
    let last;
    db.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      if (id === last) return;
      last = id;
      setTimeout(callback, 0); // no Supabase calls inside the auth callback itself
    });
  }

  /* One list with an action button: used for initiatives, projects and events */
  function list({ container, name, fetchItems, joinTable, key, labels, render }) {
    if (!container) return console.warn(`InteractUp: ${name} container not found`);
    if (!db) return status(container, 'Connection is not set up (window.supabaseClient is missing).', 'error');
    let run = 0;

    async function load() {
      const current = ++run;
      status(container, `Loading ${name}…`);
      try {
        const uid = await userId();
        const { data: items, error } = await fetchItems(db);
        if (error) throw error;
        let mine = new Set();
        if (uid) {
          const res = await db.from(joinTable).select(key).eq('user_id', uid);
          if (res.error) throw res.error;
          mine = new Set(res.data.map(row => row[key]));
        }
        if (current !== run) return; // a newer load has started
        container.replaceChildren(...items.map((item, i) => {
          const done = mine.has(item.id);
          const button = el('button', {
            type: 'button',
            className: 'btn sm iu-action',
            textContent: done ? labels.done : labels.idle,
            disabled: done
          });
          button.dataset.id = item.id;
          button.style.alignSelf = 'flex-start';
          return render(item, button, i, el);
        }));
        status(container, items.length ? '' : `No ${name} available right now.`);
      } catch (err) {
        console.error(err);
        if (current === run) status(container, `Could not load ${name}. Please refresh to try again.`, 'error');
      }
    }

    // One delegated listener survives every re-render
    container.addEventListener('click', async event => {
      const button = event.target.closest('button.iu-action');
      if (!button || button.disabled) return;
      button.disabled = true; // stops double clicks
      button.textContent = labels.busy;
      try {
        if (!(await userId())) {
          status(container, 'Please log in first.', 'error');
          button.disabled = false;
          button.textContent = labels.idle;
          location.hash = 'login';
          return;
        }
        const { error } = await db.from(joinTable).insert({ [key]: Number(button.dataset.id) });
        if (error && error.code !== '23505') throw error; // 23505 = already exists
        button.textContent = labels.done;
        status(container, error ? labels.duplicate : labels.success, 'success');
      } catch (err) {
        console.error(err);
        button.disabled = false;
        button.textContent = labels.idle;
        status(container, 'Something went wrong. Please try again.', 'error');
      }
    });

    onUser(load);
  }

  window.IU = { list };

  const tones = { 'Community': '', 'Careers': 'tone', 'Soft Skills': 'feat', 'Execution': 'dk' };

  list({
    container: document.getElementById('grid'),
    name: 'initiatives',
    fetchItems: client => client.from('initiatives').select('id,category,title,description').order('sort_order'),
    joinTable: 'initiative_members',
    key: 'initiative_id',
    labels: { idle: 'Join initiative', busy: 'Joining…', done: 'Joined ✓',
      success: 'You have joined the initiative.', duplicate: 'You are already a member.' },
    render(item, button, i) {
      if (item.category === 'Execution') button.classList.add('lime'); // dark card
      button.style.marginTop = 'auto';
      // Respect the tab that is currently selected (the page's own script handles later clicks)
      const filter = document.querySelector('.tab.on')?.dataset.f ?? 'all';
      const hidden = filter !== 'all' && filter !== item.category ? 'hide' : '';
      const card = el('article', { className: ['init', tones[item.category], hidden].filter(Boolean).join(' ') },
        el('div', { className: 'meta' },
          el('em', { textContent: item.category }),
          el('span', { textContent: String(i + 1).padStart(2, '0') })),
        el('div', {},
          el('h3', { textContent: item.title }),
          el('p', { textContent: item.description })),
        button);
      card.dataset.cat = item.category;
      return card;
    }
  });
})();
