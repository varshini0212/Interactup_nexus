/* Upcoming competitions and events. Requires initiatives.js (window.IU). */
(() => {
  'use strict';
  window.IU.list({
    container: document.querySelector('.comp-list'),
    name: 'upcoming events',
    fetchItems: db => db.from('events').select('id,title,description,starts_at')
      .eq('is_published', true)
      .gt('starts_at', new Date().toISOString())
      .order('starts_at'),
    joinTable: 'event_registrations',
    key: 'event_id',
    labels: { idle: 'Register', busy: 'Registering…', done: 'Registered ✓',
      success: 'You are registered.', duplicate: 'You are already registered.' },
    render(item, button, i, el) {
      const when = new Date(item.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      button.style.marginTop = '10px';
      return el('div', {},
        el('b', { textContent: String(i + 1).padStart(2, '0') }),
        el('div', {},
          el('h3', { textContent: item.title }),
          el('p', { textContent: item.description }),
          el('p', {}, el('small', { textContent: when })),
          button));
    }
  });
})();
