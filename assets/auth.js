/* Sign-up and login forms (signup.html, login.html): field checks, show/hide password.
   The cabinet does not exist yet, so a valid form (or the Google button) opens the cabinet
   placeholder with the same query (plan, coin, amount, term, utm). The inputs have no name,
   so nothing typed ever lands in a URL. */
(function () {
  'use strict';
  var form = document.querySelector('[data-auth]');
  if (!form) return;

  var email = form.querySelector('[data-email]');
  var pass = form.querySelector('[data-pass]');
  var isNew = form.getAttribute('data-rule') === 'new';
  var MIN = 8;
  var tried = false;

  function msg(input, text) {
    var ids = (input.getAttribute('aria-describedby') || '').split(' ');
    var box = document.getElementById(ids[ids.length - 1]);
    if (box) box.textContent = text || '';
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
    input.closest('.afield').classList.toggle('is-error', !!text);
  }

  function checkEmail() {
    var v = email.value.trim();
    var err = !v ? form.getAttribute('data-msg-email-empty')
      : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : form.getAttribute('data-msg-email');
    msg(email, err);
    return !err;
  }

  function checkPass() {
    var v = pass.value;
    var err = !v ? form.getAttribute('data-msg-password')
      : isNew && v.length < MIN ? form.getAttribute('data-msg-short') : '';
    msg(pass, err);
    return !err;
  }

  function go() {
    var q = location.search;
    var utm = window.__utm || {};
    if (!q && Object.keys(utm).length) q = '?' + new URLSearchParams(utm).toString();
    location.href = form.getAttribute('action') + q;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    tried = true;
    var okEmail = checkEmail();
    var okPass = checkPass();
    if (!okEmail) { email.focus(); return; }
    if (!okPass) { pass.focus(); return; }
    go();
  });

  /* after the first try, fields re-check as the person fixes them */
  email.addEventListener('input', function () { if (tried) checkEmail(); });
  pass.addEventListener('input', function () { if (tried) checkPass(); });
  email.addEventListener('blur', function () { if (tried || email.value) checkEmail(); });

  var eye = form.querySelector('.afield__eye');
  if (eye) {
    eye.addEventListener('click', function () {
      var show = pass.type === 'password';
      pass.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', show ? 'true' : 'false');
      eye.setAttribute('aria-label', eye.getAttribute(show ? 'data-hide' : 'data-show'));
      pass.focus();
    });
  }

  var social = document.querySelector('[data-auth-social]');
  if (social) social.addEventListener('click', go);
})();
