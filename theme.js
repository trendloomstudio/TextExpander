(function () {
  var html = document.documentElement;
  var themeToggle = document.getElementById('themeToggle');
  if (!themeToggle) return;
  var moon = themeToggle.querySelector('.moon-icon');
  var sun = themeToggle.querySelector('.sun-icon');

  function setTheme(theme) {
    html.setAttribute('data-theme', theme);
    try { localStorage.setItem('te-theme', theme); } catch (e) {}
    if (theme === 'dark') {
      if (moon) moon.style.display = 'none';
      if (sun) sun.style.display = 'block';
    } else {
      if (moon) moon.style.display = 'block';
      if (sun) sun.style.display = 'none';
    }
  }

  var saved = 'light';
  try { saved = localStorage.getItem('te-theme') || 'light'; } catch (e) {}
  setTheme(saved);

  themeToggle.addEventListener('click', function () {
    var current = html.getAttribute('data-theme');
    setTheme(current === 'dark' ? 'light' : 'dark');
  });
})();
