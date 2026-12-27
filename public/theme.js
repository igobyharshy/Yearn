// Set the look before the first paint, so dark mode never flashes white and your own colour is there from the start.
(function () {
  var get = function (key, or) { try { return localStorage.getItem('yearn.' + key) || or } catch (e) { return or } }
  var theme = get('theme', 'system')
  var dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  var root = document.documentElement.dataset
  root.theme = dark ? 'dark' : 'light'
  root.style = get('style', 'playful') === 'standard' ? 'standard' : 'playful'
  root.accent = get('accent', 'orange')
  if (matchMedia('(prefers-contrast: more)').matches) root.contrast = 'more'
})()
