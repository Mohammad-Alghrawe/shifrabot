// ShifraBot online demo. Loaded before every other script of the app.
// The online edition always runs on the virtual robot: it never connects to real hardware.
// (The browser blocks it anyway: the page is https:// and the CSP allows no connections.)
(function () {
  'use strict';
  try {
    var p = new URLSearchParams(location.search);
    if (p.get('virtual') !== '1') {
      p.set('virtual', '1');
      history.replaceState(history.state, '', location.pathname + '?' + p.toString() + location.hash);
    }
  } catch (e) { /* old browser: the connect screen still offers the virtual robot */ }

  document.documentElement.classList.add('web-edition');

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('a');
    b.className = 'we-badge';
    b.href = '../';
    b.textContent = 'Online demo · virtual robot';
    b.title = 'This online version never connects to a real robot. Download the app to use your ShifraBot.';
    document.body.appendChild(b);
  });
})();
