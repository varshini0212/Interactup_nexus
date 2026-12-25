/* Live projects. Requires initiatives.js (window.IU). */
(() => {
  'use strict';
  window.IU.list({
    container: document.querySelector('#opportunities .proj-list'),
    name: 'projects',
    fetchItems: db => db.from('projects').select('id,title,description').eq('status', 'open').order('id'),
    joinTable: 'project_applications',
    key: 'project_id',
    labels: { idle: 'Apply now', busy: 'Applying…', done: 'Applied ✓',
      success: 'Application submitted.', duplicate: 'You have already applied.' },
    render(item, button, _i, el) {
      button.style.marginTop = '14px';
      // The page styles every div in .proj-list as a cell, so add no nested divs
      return el('div', {},
        el('h3', { textContent: item.title }),
        el('p', { textContent: item.description }),
        button);
    }
  });
})();
