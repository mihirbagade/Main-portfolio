/* Portfolio interactions. No dependencies; each feature is one init function. */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* ----- Navigation: mobile menu and active section ----- */
  function initNav() {
    const nav = $('nav');
    const menu = $('menu');
    const links = [...nav.querySelectorAll('a')];

    const setOpen = (open) => {
      nav.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
      menu.textContent = open ? 'Close' : 'Menu';
    };
    menu.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); menu.focus(); }
    });

    const spy = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const link = links.find((a) => a.hash === '#' + entry.target.id);
        if (!link) continue;
        if (entry.isIntersecting) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }, { rootMargin: '-40% 0px -59% 0px' });
    document.querySelectorAll('main > section[id]').forEach((s) => spy.observe(s));
  }

  /* ----- Reveal on scroll, once per element ----- */
  function initReveal() {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        // Also show anything already scrolled past, e.g. after a jump link
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  }

  /* ----- Hero light follows a mouse (not touch) ----- */
  function initGlow() {
    const hero = $('home');
    const glow = hero.querySelector('.glow');
    let frame = 0;
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || reducedMotion.matches || frame) return;
      frame = requestAnimationFrame(() => {
        const box = hero.getBoundingClientRect();
        glow.style.setProperty('--x', `${e.clientX - box.left}px`);
        glow.style.setProperty('--y', `${e.clientY - box.top}px`);
        frame = 0;
      });
    });
  }

  /* ----- Agent run: a simulation the visitor approves or rejects ----- */
  function initRun() {
    const run = $('run');
    const steps = [...run.querySelectorAll('.steps li')];
    const GATE = 3;
    const gateText = $('gate-text');
    const actions = $('gate-actions');
    const restart = $('run-restart');
    const status = $('run-status');
    const waitingText = gateText.textContent;
    const wait = (ms) => new Promise((done) => setTimeout(done, reducedMotion.matches ? 0 : ms));

    const mark = (step, state) => {
      step.classList.remove('done', 'now', 'busy');
      if (state) step.classList.add(state);
    };
    const work = async (from, to) => {
      for (const step of steps.slice(from, to)) {
        mark(step, 'busy');
        await wait(900);
        mark(step, 'done');
      }
    };
    const finish = (state, message) => {
      run.dataset.state = state;
      status.textContent = message;
      restart.hidden = false;
      restart.focus({ preventScroll: true });
    };

    $('approve').addEventListener('click', async () => {
      run.dataset.state = 'running';
      actions.hidden = true;
      gateText.textContent = 'Approved by you.';
      mark(steps[GATE], 'done');
      status.textContent = 'Plan approved. The agent is making the change.';
      await work(GATE + 1, steps.length);
      finish('complete', 'Run complete. 1 file modified, tests passed, no review findings.');
    });

    $('reject').addEventListener('click', () => {
      actions.hidden = true;
      gateText.textContent = 'Rejected by you. The run stopped and no code was changed.';
      finish('rejected', gateText.textContent);
    });

    restart.addEventListener('click', async () => {
      restart.hidden = true;
      run.dataset.state = 'running';
      steps.forEach((step) => mark(step));
      gateText.textContent = 'Waiting for the plan.';
      status.textContent = 'Run started.';
      await work(0, GATE);
      mark(steps[GATE], 'now');
      gateText.textContent = waitingText;
      actions.hidden = false;
      run.dataset.state = 'waiting';
      status.textContent = 'Plan ready. Your approval is needed.';
    });
  }

  /* ----- Role demo: permissions decide the fields and actions returned ----- */
  function initRoleDemo() {
    const PAGE_SIZE = 4;
    const ROLES = {
      admin: { fields: ['name', 'team', 'status', 'email'], canEdit: true, note: 'Admins get every field and can activate or deactivate users.' },
      manager: { fields: ['name', 'team', 'status', 'email'], canEdit: false, note: 'Managers get the same fields, but can’t change a user’s status.' },
      viewer: { fields: ['name', 'team', 'status'], canEdit: false, note: 'Viewers don’t get the email field. It is left out of the data, not just hidden on screen.' },
    };
    const LABELS = { name: 'Name', team: 'Team', status: 'Status', email: 'Email' };
    const users = [
      ['Asha', 'Support', 'Active'], ['Dev', 'Finance', 'Active'], ['Farah', 'Sales', 'Inactive'],
      ['Irfan', 'Support', 'Active'], ['Kiran', 'Finance', 'Active'], ['Leela', 'Sales', 'Active'],
      ['Nikhil', 'Support', 'Inactive'], ['Priya', 'Sales', 'Active'], ['Rohan', 'Finance', 'Inactive'],
      ['Tara', 'Support', 'Active'],
    ].map(([name, team, status]) => ({ name, team, status, email: `${name.toLowerCase()}@example.com` }));
    const state = { role: 'admin', status: '', page: 1 };

    // Stands in for the API: filter, then paginate, then keep permitted fields only
    function fetchUsers({ role, status, page }) {
      const matches = users.filter((u) => !status || u.status === status);
      const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
      const current = Math.min(page, pages);
      const start = (current - 1) * PAGE_SIZE;
      const rows = matches.slice(start, start + PAGE_SIZE)
        .map((u) => Object.fromEntries(ROLES[role].fields.map((f) => [f, u[f]])));
      return { rows, pages, page: current, total: matches.length, start };
    }

    const el = (tag, text, className) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      if (className) node.className = className;
      return node;
    };

    function renderHead({ fields, canEdit }) {
      const tr = el('tr');
      const labels = fields.map((f) => LABELS[f]);
      if (canEdit) labels.push('Action');
      labels.forEach((label) => {
        const th = el('th', label);
        th.scope = 'col';
        tr.append(th);
      });
      return tr;
    }

    function renderRow(row, { fields, canEdit }) {
      const tr = el('tr');
      const active = row.status === 'Active';
      fields.forEach((f) => {
        const td = el('td');
        td.append(f === 'status' ? el('span', row.status, active ? 'pill on' : 'pill') : row[f]);
        tr.append(td);
      });
      if (canEdit) {
        const button = el('button', active ? 'Deactivate' : 'Activate', 'small-btn');
        button.type = 'button';
        button.dataset.user = row.name;
        button.setAttribute('aria-label', `${button.textContent} ${row.name}`);
        const td = el('td');
        td.append(button);
        tr.append(td);
      }
      return tr;
    }

    function render() {
      const role = ROLES[state.role];
      const result = fetchUsers(state);
      state.page = result.page;

      $('demo-head').replaceChildren(renderHead(role));
      $('demo-body').replaceChildren(...result.rows.map((row) => renderRow(row, role)));

      const query = new URLSearchParams();
      if (state.status) query.set('status', state.status.toLowerCase());
      query.set('page', state.page);
      $('request').textContent = `GET /users?${query}`;
      $('role-note').textContent = role.note;
      $('page-info').textContent = result.total
        ? `${result.start + 1}–${result.start + result.rows.length} of ${result.total}`
        : 'No users match';
      $('prev').disabled = state.page === 1;
      $('next').disabled = state.page === result.pages;
    }

    const update = (change) => { Object.assign(state, change); render(); };

    $('demo').addEventListener('change', (e) => {
      if (e.target.name === 'role') update({ role: e.target.value });
      if (e.target.id === 'status') update({ status: e.target.value, page: 1 });
    });
    $('prev').addEventListener('click', () => update({ page: state.page - 1 }));
    $('next').addEventListener('click', () => update({ page: state.page + 1 }));
    $('demo-body').addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      const user = users.find((u) => u.name === button.dataset.user);
      user.status = user.status === 'Active' ? 'Inactive' : 'Active';
      render();
      // Rows are rebuilt: keep keyboard focus on this user, or on the filter if they left the list
      const next = $('demo-body').querySelector(`[data-user="${user.name}"]`) || $('status');
      next.focus({ preventScroll: true });
    });

    // Browsers may restore form values on reload, so read them instead of assuming defaults
    state.role = document.querySelector('input[name="role"]:checked').value;
    state.status = $('status').value;
    render();
    $('demo').hidden = false;
  }

  /* ----- Skills: light up where each one was used ----- */
  function initSkills() {
    const list = $('skill-list');
    const filter = $('skill-filter');
    const apply = () => {
      const where = filter.querySelector('input:checked').value;
      list.classList.toggle('filtered', Boolean(where));
      list.querySelectorAll('span').forEach((skill) => {
        const usedIn = (skill.dataset.used || '').split(' ');
        skill.classList.toggle('lit', Boolean(where) && usedIn.includes(where));
      });
    };
    filter.addEventListener('change', apply);
    apply();
    filter.hidden = false;
  }

  /* ----- Copy email, only where the clipboard is available ----- */
  function initCopy() {
    if (!navigator.clipboard) return;
    const button = $('copy');
    button.hidden = false;
    button.setAttribute('aria-live', 'polite');
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('mihirbagade0310@gmail.com');
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Could not copy';
      }
      setTimeout(() => { button.textContent = 'Copy email'; }, 2000);
    });
  }

  initNav();
  initReveal();
  initGlow();
  initRun();
  initRoleDemo();
  initSkills();
  initCopy();
})();
