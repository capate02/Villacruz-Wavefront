(() => {
  const API_BASE_URL = window.WavefrontApi.base + '/auth';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => document.querySelectorAll(selector);
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function toast(message) {
    const element = $('#toast');
    element.textContent = message;
    element.classList.add('show');
    clearTimeout(toast.timeout);
    toast.timeout = setTimeout(() => element.classList.remove('show'), 3500);
  }

  function flag(boxId, errorId, invalid) {
    $('#' + boxId).classList.toggle('invalid', invalid);
    $('#' + errorId).classList.toggle('show', invalid);
    return !invalid;
  }

  async function readResponse(response) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || 'The request could not be completed.');
      error.status = response.status;
      throw error;
    }
    return data;
  }

  $$('[data-eye]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.eye);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
  });

  try {
    const savedEmail = localStorage.getItem('wf_email');
    if (savedEmail) $('#lEmail').value = savedEmail;
  } catch {
    // Storage may be unavailable in private browsing.
  }

  $('#forgot').addEventListener('click', (event) => {
    event.preventDefault();
    toast('Password reset is not connected yet. Contact the resort for help.');
  });

  $$('.social').forEach((button) => {
    button.addEventListener('click', () => toast(button.dataset.provider + ' sign-in is not connected yet.'));
  });

  $('#loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = $('#lEmail').value.trim();
    const password = $('#lPass').value;
    const emailValid = flag('lEmailBox', 'lEmailErr', !emailRe.test(email));
    const passwordValid = flag('lPassBox', 'lPassErr', !password);
    if (!emailValid || !passwordValid) return;

    const submitButton = event.currentTarget.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = 'Logging in…';

    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await readResponse(response);

      try {
        if ($('#remember').checked) localStorage.setItem('wf_email', email);
        else localStorage.removeItem('wf_email');
        localStorage.setItem('wf_token', data.token);
        localStorage.setItem('wf_user', JSON.stringify(data.user));
      } catch {
        toast('Login succeeded, but this browser could not save your session.');
      }

      if (data.user?.role === 'customer') {
        window.location.href = 'Client/homepage.html';
      } else if (data.user?.role === 'admin') {
        window.location.href = 'Admin/dashboard.html';
      } else if (data.user?.role === 'staff') {
        window.location.href = 'Staff/dashboard.html';
      } else {
        toast('Your account role does not have a customer-side page. Contact the resort.');
      }
    } catch (error) {
      if (error.status === 403 &&
          /verify your email|email.*verif/i.test(error.message)) {
        try {
          sessionStorage.setItem('wf_pending_verification_email', email);
        } catch {
          // Signup can still accept the email manually.
        }
        window.location.href = 'signup.html?verify=1';
        return;
      }
      toast(error.message === 'Failed to fetch'
        ? 'Cannot reach the API. Start the backend with npm start, then try again.'
        : error.message);
    } finally {
      if (!/\/signup\.html$/.test(window.location.pathname)) {
        submitButton.disabled = false;
        submitButton.innerHTML = '<svg class="ic"><use href="#i-user-plus" /></svg>Log In';
      }
    }
  });

  $$('.input input').forEach((input) => {
    input.addEventListener('input', () => {
      input.closest('.input').classList.remove('invalid');
      input.closest('.field').querySelector('.err')?.classList.remove('show');
    });
  });
})();
