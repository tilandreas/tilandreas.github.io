/* Sørensen lab landing page: the first click anywhere shows the menu and plays the animation once. */
(function () {
  'use strict';
  var root = document.querySelector('.landing');
  if (!root) return;
  var button = root.querySelector('.welcome');
  var still = root.querySelector('img');
  var holder = document.getElementById('landing-motion');
  var proto = holder && holder.content ? holder.content.querySelector('img') : null;
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var saving = !!(navigator.connection && navigator.connection.saveData);
  var source = null; // a promise of the address the animation plays from

  // Fetch the animation's bytes once and keep them, so that it starts at once and from its first frame.
  function fetchMotion() {
    if (source || !proto || !still || calm) return source;
    var url = proto.getAttribute('data-src');
    var got;
    try {
      got = fetch(url).then(function (answer) {
        if (!answer.ok) throw new Error('not found');
        return answer.blob();
      }).then(function (bytes) {
        return URL.createObjectURL(bytes);
      });
    } catch (e) {
      got = Promise.reject(e);
    }
    source = got.catch(function () { return url; }); // if that fails, play straight from the file
    return source;
  }

  function play() {
    var ready = fetchMotion();
    if (!ready) return;
    ready.then(function (address) {
      var picture = proto.cloneNode(false);
      picture.removeAttribute('data-src');
      var show = function () {
        if (!picture.parentNode) still.insertAdjacentElement('afterend', picture);
      };
      picture.src = address;
      if (picture.decode) picture.decode().then(show, show); else show();
    });
  }

  function open() {
    if (root.classList.contains('is-open')) return;
    root.classList.add('is-open');
    if (button) button.setAttribute('aria-expanded', 'true');
    play();
  }

  root.addEventListener('click', open);

  // Fetch ahead of the first click, once the page itself has loaded; not for visitors who asked to save data.
  if (!calm && !saving) {
    if (document.readyState === 'complete') fetchMotion();
    else window.addEventListener('load', function () { fetchMotion(); });
  }
})();
