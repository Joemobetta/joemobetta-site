// JoeGetta MoBetta — recent work before/after gallery.
// Adds the "js" class so CSS can stack the photos and crossfade between them.
// Without JavaScript, both photos stay visible, stacked with Before/After labels.
(function () {
  document.documentElement.classList.add("js");

  function init() {
    var buttons = document.querySelectorAll(".work-toggle");
    Array.prototype.forEach.call(buttons, function (button) {
      var hint = button.querySelector(".work-hint");
      button.addEventListener("click", function () {
        var pressed = button.getAttribute("aria-pressed") === "true";
        button.setAttribute("aria-pressed", pressed ? "false" : "true");
        if (hint) {
          hint.textContent = pressed ? "Tap to see after" : "Tap to see before";
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
