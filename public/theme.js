// Set the theme before the first paint, so dark mode never flashes white.
(function () {
  var c = 'system'
  try { c = localStorage.getItem('yearn.theme') || 'system' } catch (e) {}
  var dark = c === 'dark' || (c === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  if (matchMedia('(prefers-contrast: more)').matches) document.documentElement.dataset.contrast = 'more'
})()
