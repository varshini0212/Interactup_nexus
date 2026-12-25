// js/auth.js
// Handles registration, login, logout and the signed-in user's name.
(() => {
  const sb = window.supabaseClient;

  const $ = (id) => document.getElementById(id);
  const modal = $('auth-modal');
  const form = $('auth-form');
  const msg = $('auth-msg');
  const title = $('auth-title');
  const nameRow = $('auth-name-row');
  const fullNameInput = $('auth-fullname');
  const emailInput = $('auth-email');
  const passwordInput = $('auth-password');
  const submitBtn = $('auth-submit');
  const switchBtn = $('auth-switch');
  const userBox = $('user-box');
  const userName = $('user-name');
  const loginLink = $('login-link');
  const joinBtn = $('join-btn');
  const logoutBtn = $('logout-btn');

  let mode = 'login'; // 'login' or 'register'

  function setMode(next) {
    mode = next;
    const isRegister = mode === 'register';
    title.textContent = isRegister ? 'Create your account' : 'Log in to InteractUp';
    nameRow.hidden = !isRegister;
    fullNameInput.required = isRegister;
    submitBtn.textContent = isRegister ? 'Create account \u2192' : 'Log in \u2192';
    switchBtn.textContent = isRegister
      ? 'Already have an account? Log in'
      : 'New here? Create an account';
    showMsg('');
  }

  function showMsg(text, ok = false) {
    msg.textContent = text;
    msg.className = 'auth-msg' + (text ? (ok ? ' ok' : ' err') : '');
  }

  function openModal(nextMode) {
    setMode(nextMode);
    modal.hidden = false;
    emailInput.focus();
  }

  function closeModal() {
    modal.hidden = true;
    form.reset();
    showMsg('');
  }

  // Read the name from the profiles table (the row is created by the database trigger).
  async function loadDisplayName(user) {
    const { data, error } = await sb
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single();

    if (error || !data) {
      console.error('Could not load profile:', error ? error.message : 'no row found');
      return user.user_metadata?.full_name || user.email;
    }
    return data.full_name;
  }

  function renderSignedOut() {
    userBox.hidden = true;
    userName.textContent = '';
    loginLink.hidden = false;
    joinBtn.hidden = false;
  }

  function renderSignedIn(name) {
    userName.textContent = name; // textContent avoids HTML injection
    userBox.hidden = false;
    loginLink.hidden = true;
    joinBtn.hidden = true;
  }

  // Session state. Fires once on page load (INITIAL_SESSION) and on every login/logout.
  // The profile query runs in a timeout so it is not awaited inside the auth callback.
  sb.auth.onAuthStateChange((_event, session) => {
    setTimeout(async () => {
      if (session && session.user) {
        renderSignedIn(await loadDisplayName(session.user));
      } else {
        renderSignedOut();
      }
    }, 0);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    submitBtn.disabled = true;
    showMsg('Please wait\u2026', true);

    try {
      if (mode === 'register') {
        const fullName = fullNameInput.value.trim();
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } } // stored by the DB trigger in profiles
        });
        if (error) throw error;

        // Supabase returns a user with no identities when the email is already registered.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          throw new Error('This email is already registered. Try logging in.');
        }

        if (data.session) {
          // Email confirmation is OFF: the user is signed in immediately.
          closeModal();
        } else {
          // Email confirmation is ON: the user must click the link in their email first.
          showMsg('Account created. Check your email to confirm it, then log in.', true);
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        closeModal();
      }
    } catch (err) {
      showMsg(err.message || 'Something went wrong. Please try again.');
    } finally {
      submitBtn.disabled = false;
    }
  });

  switchBtn.addEventListener('click', () => setMode(mode === 'login' ? 'register' : 'login'));
  $('auth-close').addEventListener('click', closeModal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  // Header "Login", footer "Login" links open the login modal.
  document.querySelectorAll('a[href="#login"]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      openModal('login');
    })
  );

  // Header "Join the Community" opens the registration modal.
  joinBtn.addEventListener('click', (e) => {
    e.preventDefault();
    openModal('register');
  });

  logoutBtn.addEventListener('click', async () => {
    const { error } = await sb.auth.signOut();
    if (error) {
      console.error('Logout failed:', error.message);
    }
  });
})();
