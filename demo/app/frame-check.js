// Web demo only (docs/WEB-DEMO.md). The app runs full screen on phones. In a desktop or tablet window opened
// straight at /demo/app/, it goes to /demo/, which shows it inside a phone frame. Same test as the host page
// (scripts/web-demo/host/host.js), so the two never bounce between each other. ?full keeps it full screen.
(function () {
  if (window.top !== window.self || /[?&]full\b/.test(location.search)) return;
  var narrow = window.matchMedia('(max-width: 600px)').matches;
  var phone = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches &&
    Math.min(screen.width, screen.height) < 600;
  if (!narrow && !phone) location.replace('../' + location.search);
})();
