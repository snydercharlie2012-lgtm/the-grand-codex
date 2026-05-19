function runWikiExtensionSuite() {
  if (typeof window.initInventory === "function") window.initInventory();
  if (typeof window.initDiceRoller === "function") window.initDiceRoller();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", runWikiExtensionSuite);
} else {
  runWikiExtensionSuite();
}

const globalObserver = new MutationObserver(() => {
  runWikiExtensionSuite();
});
globalObserver.observe(document.body, { childList: true, subtree: true });