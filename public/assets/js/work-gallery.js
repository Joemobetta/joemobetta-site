// JoeGetta MoBetta — recent work before/after comparison sliders.
// Adds the "js" class so CSS can stack and mask the photos.
// Without JavaScript, the two photos stay visible, stacked with Before/After labels.
(function () {
  document.documentElement.classList.add("js");

  function clamp(value) {
    return Math.max(0, Math.min(100, value));
  }

  function setPos(slider, value) {
    var pos = clamp(value);
    slider.style.setProperty("--pos", pos + "%");
    slider.setAttribute("aria-valuenow", String(Math.round(pos)));
    slider.setAttribute(
      "aria-valuetext",
      Math.round(pos) + "% before, " + Math.round(100 - pos) + "% after"
    );
  }

  function init() {
    var sliders = document.querySelectorAll(".comparison-slider");

    Array.prototype.forEach.call(sliders, function (slider) {
      var dragging = false;
      var pointerId = null;

      function updateFromEvent(event) {
        var rect = slider.getBoundingClientRect();
        if (!rect.width) {
          return;
        }
        setPos(slider, ((event.clientX - rect.left) / rect.width) * 100);
      }

      slider.addEventListener("pointerdown", function (event) {
        if (event.pointerType === "mouse" && event.button !== 0) {
          return;
        }
        dragging = true;
        pointerId = event.pointerId;
        slider.classList.add("is-dragging");
        if (slider.setPointerCapture) {
          try {
            slider.setPointerCapture(pointerId);
          } catch (err) {}
        }
        if (slider.focus) {
          slider.focus({ preventScroll: true });
        }
        updateFromEvent(event);
        if (event.pointerType === "mouse") {
          event.preventDefault();
        }
      });

      slider.addEventListener("pointermove", function (event) {
        if (!dragging) {
          return;
        }
        updateFromEvent(event);
      });

      function endDrag() {
        if (!dragging) {
          return;
        }
        dragging = false;
        slider.classList.remove("is-dragging");
        if (pointerId !== null && slider.releasePointerCapture) {
          try {
            slider.releasePointerCapture(pointerId);
          } catch (err) {}
        }
        pointerId = null;
      }

      slider.addEventListener("pointerup", endDrag);
      slider.addEventListener("pointercancel", endDrag);
      slider.addEventListener("lostpointercapture", endDrag);

      slider.addEventListener("keydown", function (event) {
        var step = event.shiftKey ? 10 : 2;
        var current = parseFloat(slider.getAttribute("aria-valuenow"));
        if (isNaN(current)) {
          current = 50;
        }

        if (event.key === "ArrowLeft") {
          setPos(slider, current - step);
          event.preventDefault();
        } else if (event.key === "ArrowRight") {
          setPos(slider, current + step);
          event.preventDefault();
        }
      });

      setPos(slider, 50);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
