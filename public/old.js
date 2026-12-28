// Runs before the course, in words any browser can read. Says so plainly if the browser is too old.
(function () {
  var ok = 'noModule' in document.createElement('script') && typeof structuredClone === 'function' && typeof [].at === 'function' && window.ResizeObserver
  if (!ok) { document.getElementById('old').hidden = false; document.getElementById('root').style.display = 'none' }
})()
