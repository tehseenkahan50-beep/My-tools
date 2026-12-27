// FileFlip cookie consent banner — self-contained, no tracking of its own.
// Stores the visitor choice in localStorage only. Decline = no non-essential cookies.
(function () {
  try {
    if (localStorage.getItem("fileflip-cookie-choice")) return;
  } catch (e) { return; }
  var bar = document.createElement("div");
  bar.setAttribute("role", "dialog");
  bar.setAttribute("aria-label", "Cookie consent");
  bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:560px;margin:0 auto;background:#0A0F2E;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:14px;padding:14px 16px;font:14px/1.5 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)";
  bar.innerHTML = '<p style="margin:0 0 10px">We use cookies for advertising. Your files and numbers always stay on your device. See our <a href="/privacy-policy/" style="color:#FFD166">Privacy Policy</a>.</p>' +
    '<button id="ff-accept" style="min-height:44px;padding:10px 18px;border:0;border-radius:10px;background:#FFD166;color:#0A0F2E;font-weight:700;cursor:pointer">Accept</button> ' +
    '<button id="ff-decline" style="min-height:44px;padding:10px 18px;border:1px solid rgba(255,255,255,.4);border-radius:10px;background:transparent;color:#fff;cursor:pointer">Decline</button>';
  document.body.appendChild(bar);
  function choose(v) {
    try { localStorage.setItem("fileflip-cookie-choice", v); } catch (e) {}
    bar.remove();
  }
  document.getElementById("ff-accept").addEventListener("click", function () { choose("accepted"); });
  document.getElementById("ff-decline").addEventListener("click", function () { choose("declined"); });
})();
