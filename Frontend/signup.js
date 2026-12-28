(() => {
  const API_BASE_URL = window.WavefrontApi.base + '/auth';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => document.querySelectorAll(selector);
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const readPendingEmail = () => {
    try { return sessionStorage.getItem('wf_pending_verification_email') || ''; }
    catch { return ''; }
  };
  const savePendingEmail = (email) => {
    try { sessionStorage.setItem('wf_pending_verification_email', email); }
    catch { /* The user can still enter the email manually when resending. */ }
  };
  const clearPendingEmail = () => {
    try { sessionStorage.removeItem('wf_pending_verification_email'); }
    catch { /* Ignore unavailable browser storage. */ }
  };
  let verificationEmail = readPendingEmail();
  const continueVerification = new URLSearchParams(window.location.search).get('verify') === '1';
  if (continueVerification && verificationEmail) {
    $('#verifyEmailTarget').textContent = verificationEmail;
    $('#resendEmail').value = verificationEmail;
    $('#regForm').hidden = true;
    $('#verifyPanel').hidden = false;
    $('.tabs').hidden = true;
    $('.divider').hidden = true;
    $('.switch:not(.verify-login)').hidden = true;
    $('.trust-bar').hidden = true;
  }

  function toast(message) {
    const element = $('#toast');
    element.textContent = message;
    element.classList.add('show');
    clearTimeout(toast.timeout);
    toast.timeout = setTimeout(() => element.classList.remove('show'), 3500);
  }

  function flag(boxId, errorId, invalid) {
    if (boxId) $('#' + boxId).classList.toggle('invalid', invalid);
    $('#' + errorId).classList.toggle('show', invalid);
    return !invalid;
  }

  const strongPassword = (password) =>
    password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);

  async function readResponse(response) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || 'The request could not be completed.');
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

  $('#rPass').addEventListener('input', (event) => {
    $('#rHint').classList.toggle('ok', strongPassword(event.target.value));
  });

  $('#rType').addEventListener('change', () => {
    const needsAccessCode = ['staff', 'admin'].includes($('#rType').value);
    $('#rAccessCodeField').hidden = !needsAccessCode;
    if (!needsAccessCode) {
      $('#rAccessCode').value = '';
      flag('rAccessCodeBox', 'rAccessCodeErr', false);
    }
  });

  $$('.input input, .input select').forEach((control) => {
    control.addEventListener('input', clearFieldError);
    control.addEventListener('change', clearFieldError);
  });

  function clearFieldError(event) {
    const field = event.currentTarget.closest('.field');
    field.querySelector('.input')?.classList.remove('invalid');
    field.querySelector('.err')?.classList.remove('show');
  }

  $('#terms').addEventListener('change', () => $('#termsErr').classList.remove('show'));

  $('#regForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = $('#rName').value.trim();
    const email = $('#rEmail').value.trim();
    const password = $('#rPass').value;
    const confirmPassword = $('#rConfirm').value;
    const phone = $('#rPhone').value.trim();
    const userType = $('#rType').value;
    const accessCode = $('#rAccessCode').value.trim();
    const needsAccessCode = ['staff', 'admin'].includes(userType);

    const results = [
      flag('rNameBox', 'rNameErr', name.length < 2),
      flag('rEmailBox', 'rEmailErr', !emailRe.test(email)),
      flag('rConfirmBox', 'rConfirmErr', !confirmPassword || confirmPassword !== password),
      flag('rPhoneBox', 'rPhoneErr', !phone),
      flag('rTypeBox', 'rTypeErr', !$('#rType').value),
      flag('rAccessCodeBox', 'rAccessCodeErr', needsAccessCode && !accessCode),
      flag(null, 'termsErr', !$('#terms').checked)
    ];
    const passwordValid = strongPassword(password);
    flag('rPassBox', 'rPassErr', !passwordValid);
    results.push(passwordValid);

    if (!results.every(Boolean)) return;

    const submitButton = event.currentTarget.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = 'Creating account…';

    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: name,
          email,
          password,
          confirmPassword,
          phone,
          userType,
          accessCode,
          termsAccepted: $('#terms').checked
        })
      });

      const data = await readResponse(response);
      verificationEmail = email;
      savePendingEmail(email);
      $('#verifyEmailTarget').textContent = email;
      $('#resendEmail').value = email;
      $('#regForm').hidden = true;
      $('#verifyPanel').hidden = false;
      $('.tabs').hidden = true;
      $('.divider').hidden = true;
      $('.switch:not(.verify-login)').hidden = true;
      $('.trust-bar').hidden = true;
      event.currentTarget.reset();
      $('#rHint').classList.remove('ok');
      toast(data.message || 'Account created. Enter your email verification code.');
      window.history.replaceState({}, '', 'signup.html?verify=1');
      $('#verificationCode').focus();
    } catch (error) {
      toast(error instanceof TypeError
        ? 'Cannot reach the API. Keep npm start running and allow the frontend origin in ALLOWED_ORIGINS.'
        : error.message);
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = '<svg class="ic"><use href="#i-user-plus" /></svg>Create Account';
    }
  });

  $('#verificationCode').addEventListener('input', (event) => {
    event.target.value = event.target.value.replace(/\D/g, '').slice(0, 6);
  });

  $('#verifyForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const code = $('#verificationCode').value.trim();
    if (!/^\d{6}$/.test(code)) {
      flag('verificationCodeBox', 'verificationCodeErr', true);
      return;
    }

    flag('verificationCodeBox', 'verificationCodeErr', false);
    const submitButton = $('#verifySubmit');
    submitButton.disabled = true;
    submitButton.textContent = 'Verifying…';

    try {
      const response = await fetch(`${API_BASE_URL}/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: verificationEmail, code })
      });
      const data = await readResponse(response);

      try {
        localStorage.setItem('wf_email', verificationEmail);
      } catch {
        // The customer can still continue to log in if storage is unavailable.
      }
      clearPendingEmail();

      toast(data.message || 'Email verified. You can now log in.');
      setTimeout(() => { window.location.href = 'login.html'; }, 1000);
    } catch (error) {
      toast(error instanceof TypeError
        ? 'Cannot reach the API. Check that the backend is running and the frontend origin is allowed.'
        : error.message);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Verify Email';
    }
  });

  $('#resendForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = $('#resendEmail').value.trim();

    if (!emailRe.test(email)) {
      toast('Enter a valid email address to resend the code.');
      $('#resendEmail').focus();
      return;
    }

    const submitButton = $('#resendSubmit');
    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';

    try {
      const response = await fetch(`${API_BASE_URL}/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await readResponse(response);
      verificationEmail = email;
      savePendingEmail(email);
      $('#verifyEmailTarget').textContent = email;
      toast(data.message || 'If this account is awaiting verification, a new code was sent.');
    } catch (error) {
      toast(error instanceof TypeError
        ? 'Cannot reach the API. Check that the backend is running and the frontend origin is allowed.'
        : error.message);
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Resend Verification Code';
    }
  });
})();
