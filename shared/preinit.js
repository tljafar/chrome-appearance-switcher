// Pre-initialization script to prevent white flash before page paint
(function () {
  try {
    const cachedTheme = localStorage.getItem("cas_theme_v2");
    const cachedAccent = localStorage.getItem("cas_accent_v2");
    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = cachedTheme || (prefersDark ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);
    if (cachedAccent) {
      document.documentElement.style.setProperty("--accent", cachedAccent);
    }
  } catch (e) {
    // Fallback gracefully
  }
})();
