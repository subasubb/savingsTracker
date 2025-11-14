const ThemeEngine = (function(){
  const lightTheme = {
    '--color-primary': '#2563eb',
    '--color-primary-foreground': '#ffffff',
    '--color-secondary': '#0f172a',
    '--color-muted': '#64748b',
    '--color-border': '#d4dbe5',
    '--color-bg': '#f8fafc',
    '--color-surface': '#ffffff',
    '--input-bg': '#f7f9fc',
    '--input-fg': '#0f172a',
    '--input-border': '#cbd5e1',
  };
  function applyTheme() {
    const theme = lightTheme;
    const root = document.documentElement;
    Object.entries(theme).forEach(([k,v])=>root.style.setProperty(k,v));
    root.setAttribute('data-theme', 'light');
  }
  document.addEventListener('DOMContentLoaded', applyTheme);
  return {
    applyTheme,
    defaults: { light: lightTheme }
  };
})();
window.Theme = ThemeEngine;
