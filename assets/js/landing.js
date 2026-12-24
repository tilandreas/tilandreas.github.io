/* Sørensen lab landing page: the first click anywhere shows the menu and plays the animation once. */
(function () {
  'use strict';
  var root = document.querySelector('.landing');
  if (!root) return;
  var button = root.querySelector('.welcome');
  var still = root.querySelector('img');
  var holder = document.getElementById('landing-motion');
  var proto = holder && holder.content ? holder.content.querySelector('video') : null;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var saving = !!(navigator.connection && navigator.connection.saveData);
  var video = null;

  // Load the animation ahead of time, so that it starts at once.
  function loadMotion() {
    if (video || !proto || !still || calm) return;
    video = document.importNode(proto, true);
    video.muted = true; // browsers only let silent videos start by themselves
    video.preload = 'auto';
    video.load();
  }

  // The still picture stays until the video really plays, and for good if it cannot.
  // The video plays once and rests on its last frame.
  function play() {
    loadMotion();
    if (!video) return;
    video.addEventListener('playing', function () { video.style.visibility = ''; video.classList.add('motion'); }, { once: true });
    video.classList.remove('motion'); // the fade-in starts when the class comes back
    video.style.visibility = 'hidden';
    still.insertAdjacentElement('afterend', video);
    var started = video.play();
    if (started && started.catch) started.catch(function () {});
  }

  function open() {
    if (root.classList.contains('is-open')) return;
    root.classList.add('is-open');
    if (button) button.setAttribute('aria-expanded', 'true');
    play();
  }

  root.addEventListener('click', open);

  // Load ahead of the first click, once the page itself has loaded; not for visitors who asked to save data.
  if (!calm && !saving) {
    if (document.readyState === 'complete') loadMotion();
    else window.addEventListener('load', loadMotion);
  }
})();
