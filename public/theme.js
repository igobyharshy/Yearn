// Set the look before the first paint, so dark mode never flashes white and your own colour is there from the start.
(function () {
  var get = function (key, or) { try { return localStorage.getItem('yearn.' + key) || or } catch (e) { return or } }
  var theme = get('theme', 'system')
  var dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  var root = document.documentElement.dataset
  root.theme = dark ? 'dark' : 'light'
  root.style = get('style', 'playful') === 'standard' ? 'standard' : 'playful'
  // The twelve colours of before, as the pastel nearest to each.
  var accent = get('accent', 'pink')
  var now = { rose: 'pink', purple: 'lavender', teal: 'green', olive: 'green', amber: 'yellow', orange: 'yellow', brown: 'yellow', slate: 'blue', midnight: 'blue', mono: 'pink' }[accent]
  if (now) try { localStorage.setItem('yearn.accent', accent = now) } catch (e) { accent = now }
  root.accent = accent
  if (matchMedia('(prefers-contrast: more)').matches) root.contrast = 'more'
})()
