const appearance = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const mode = localStorage.getItem('fitcoach-theme') || 'auto';
  const dark = mode === 'dark' || (mode === 'auto' && appearance.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#101115' : '#f3f4f6';
  document.getElementById('theme').value = mode;
}
function changeTheme(mode) {
  localStorage.setItem('fitcoach-theme',mode);
  applyTheme();
}
appearance.addEventListener('change',applyTheme);
applyTheme();
