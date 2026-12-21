// Runs before the first paint, so the page never flashes the wrong theme.
(function () { var t = "auto"; try { t = localStorage.getItem("cc-theme") || "auto"; } catch (e) {} var d = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches); document.documentElement.dataset.theme = d ? "dark" : "light"; document.documentElement.dataset.pref = t; })();
