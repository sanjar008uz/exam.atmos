const root = document.documentElement;
const dark = matchMedia("(prefers-color-scheme: dark)");
function syncTheme() {
  const mode = root.dataset.theme;
  root.toggleAttribute(
    "data-dark",
    mode === "dark" || (mode === "system" && dark.matches),
  );
}
new MutationObserver(syncTheme).observe(root, {
  attributeFilter: ["data-theme"],
});
dark.addEventListener("change", syncTheme);
syncTheme();
