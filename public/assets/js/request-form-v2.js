// JoeGetta MoBetta — /request form.
// Sends the request to /api/lead (Cloudflare Pages Function), which saves the
// lead in Supabase and emails Joseph. No mailto step.
(function () {
  "use strict";

  var form = document.getElementById("request-form");
  if (!form) return;

  var heading = document.getElementById("request-heading");
  var intro = document.getElementById("request-intro");
  var statusEl = document.getElementById("form-status");
  var submitBtn = document.getElementById("request-submit");
  var successBox = document.getElementById("request-success");
  var successHeading = document.getElementById("success-heading");
  var successText = document.getElementById("success-text");
  var successPhoto = document.getElementById("success-photo");
  var againBtn = document.getElementById("request-again");
  var photoInput = document.getElementById("photo");
  var photoHint = document.getElementById("photo-hint");
  var tsField = document.getElementById("request-ts");

  var NOT_SURE = "Not sure yet";
  var MAX_PHOTO_BYTES = 10 * 1024 * 1024;
  var PHOTO_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
  var PHOTO_MIME = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/heic", "image/heif"];
  var PHONE_RE = /^[0-9+(). \-xX]+$/;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var photoHintDefault = photoHint ? photoHint.textContent : "";
  var submitting = false;

  function stamp() {
    if (tsField) tsField.value = String(Date.now());
  }
  stamp();

  function setStatus(text, isError) {
    if (!statusEl) return;
    statusEl.textContent = text || "";
    statusEl.classList.toggle("is-error", !!isError);
  }

  function focusField(name) {
    var field = form.elements[name];
    if (field && typeof field.focus === "function") {
      field.focus();
      return;
    }
    if (field && field.length) {
      field = field[0];
      if (field && typeof field.focus === "function") field.focus();
    }
  }

  function fieldError(message, name) {
    setStatus(message, true);
    focusField(name);
  }

  function serviceBoxes() {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="services"]'));
  }

  function selectedServices() {
    return serviceBoxes()
      .filter(function (box) { return box.checked; })
      .map(function (box) { return box.value; });
  }

  // "Not sure yet" clears any ticked service, and ticking a service clears it.
  form.addEventListener("change", function (event) {
    var target = event.target;
    if (!target || target.name !== "services") return;
    if (target.value === NOT_SURE && target.checked) {
      serviceBoxes().forEach(function (box) {
        if (box !== target) box.checked = false;
      });
    } else if (target.value !== NOT_SURE && target.checked) {
      serviceBoxes().forEach(function (box) {
        if (box.value === NOT_SURE) box.checked = false;
      });
    }
  });

  function formatBytes(bytes) {
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function resetPhotoHint() {
    if (!photoHint) return;
    photoHint.textContent = photoHintDefault;
    photoHint.classList.remove("is-error");
  }

  function setPhotoHint(text, isError) {
    if (!photoHint) return;
    photoHint.textContent = text;
    photoHint.classList.toggle("is-error", !!isError);
  }

  function isAllowedPhoto(file) {
    var type = String(file.type || "").toLowerCase();
    if (PHOTO_MIME.indexOf(type) !== -1) return true;
    if (type && type.indexOf("image/") !== 0) return false;
    var name = String(file.name || "");
    if (type === "image/gif" || type === "image/svg+xml" || type === "image/bmp") return false;
    return PHOTO_EXT.test(name) || type === "image/*";
  }

  function checkPhoto() {
    var file = photoInput && photoInput.files && photoInput.files[0];
    if (!file) {
      resetPhotoHint();
      return true;
    }
    if (!isAllowedPhoto(file)) {
      photoInput.value = "";
      setPhotoHint("Please choose a JPG, PNG, WEBP, or HEIC photo.", true);
      return false;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      photoInput.value = "";
      setPhotoHint("That photo is larger than 10 MB. Please choose a smaller photo.", true);
      return false;
    }
    resetPhotoHint();
    setPhotoHint(file.name + " · " + formatBytes(file.size) + " — ready to upload", false);
    return true;
  }

  if (photoInput) {
    photoInput.addEventListener("change", function () {
      setStatus("");
      checkPhoto();
    });
  }

  // Shrink big phone photos and turn HEIC/PNG into JPEG when the browser can.
  // If anything fails, the original file is sent as-is.
  function preparePhoto(file) {
    return new Promise(function (resolve) {
      var type = String(file.type || "").toLowerCase();
      var smallJpeg = (type === "image/jpeg" || type === "image/jpg" || type === "image/webp") && file.size <= 1.5 * 1024 * 1024;
      if (smallJpeg) {
        resolve(file);
        return;
      }

      var objectUrl = null;
      var settled = false;
      function finish(blob) {
        if (settled) return;
        settled = true;
        if (objectUrl) {
          try { URL.revokeObjectURL(objectUrl); } catch (_) {}
        }
        if (!blob || blob.size >= file.size) {
          resolve(file);
          return;
        }
        var baseName = String(file.name || "photo").replace(/\.[^.]+$/, "") || "photo";
        try {
          resolve(new File([blob], baseName + ".jpg", { type: "image/jpeg", lastModified: Date.now() }));
        } catch (_) {
          resolve(file);
        }
      }

      function draw(source, width, height) {
        try {
          var maxSide = 1600;
          var scale = Math.min(1, maxSide / Math.max(width || 1, height || 1));
          var canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round((width || 1) * scale));
          canvas.height = Math.max(1, Math.round((height || 1) * scale));
          var ctx = canvas.getContext("2d");
          if (!ctx || typeof canvas.toBlob !== "function") {
            finish(null);
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(function (blob) { finish(blob); }, "image/jpeg", 0.82);
        } catch (_) {
          finish(null);
        }
      }

      function fromImageElement() {
        try {
          objectUrl = URL.createObjectURL(file);
          var img = new Image();
          img.onload = function () {
            draw(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
          };
          img.onerror = function () { finish(null); };
          img.src = objectUrl;
        } catch (_) {
          finish(null);
        }
      }

      if (typeof createImageBitmap === "function") {
        createImageBitmap(file).then(function (bitmap) {
          draw(bitmap, bitmap.width, bitmap.height);
          if (typeof bitmap.close === "function") bitmap.close();
        }).catch(fromImageElement);
      } else {
        fromImageElement();
      }
    });
  }

  function showSuccess(name, phone, photoStatus) {
    var firstName = String(name || "").trim().split(/\s+/)[0] || "there";
    if (successHeading) successHeading.textContent = "Request sent. Thank you, " + firstName + "!";
    if (successText) {
      successText.textContent = "Joseph will call or text you at " + phone + " to talk about your free estimate.";
    }
    if (successPhoto) {
      if (photoStatus === "attached") {
        successPhoto.textContent = "Your photo came through with the request.";
        successPhoto.hidden = false;
      } else if (photoStatus === "failed" || photoStatus === "invalid" || photoStatus === "too_large") {
        successPhoto.textContent = "The request was saved, but the photo did not upload. You can text the photo to 816-955-1803.";
        successPhoto.hidden = false;
      } else {
        successPhoto.textContent = "";
        successPhoto.hidden = true;
      }
    }

    if (heading) heading.hidden = true;
    if (intro) intro.hidden = true;
    form.hidden = true;
    if (successBox) successBox.hidden = false;
    setStatus("");

    if (successHeading && typeof successHeading.focus === "function") {
      try { successHeading.focus({ preventScroll: true }); } catch (_) { successHeading.focus(); }
    }
    if (successBox && typeof successBox.scrollIntoView === "function") {
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      try { successBox.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }); } catch (_) {}
    }
  }

  function showFormAgain() {
    if (successBox) successBox.hidden = true;
    if (heading) heading.hidden = false;
    if (intro) intro.hidden = false;
    form.hidden = false;
    form.reset();
    stamp();
    resetPhotoHint();
    setStatus("");
    focusField("name");
  }

  if (againBtn) againBtn.addEventListener("click", showFormAgain);

  function setBusy(busy) {
    submitting = busy;
    if (!submitBtn) return;
    submitBtn.disabled = busy;
    submitBtn.textContent = busy ? "Sending…" : "Send request";
  }

  function postForm(formData) {
    return fetch("/api/lead", {
      method: "POST",
      body: formData,
      headers: { Accept: "application/json" }
    });
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (submitting) return;
    setStatus("");

    if (typeof form.reportValidity === "function" && !form.reportValidity()) return;

    var name = form.elements.name.value.trim();
    var phone = form.elements.phone.value.trim();
    var email = form.elements.email.value.trim();
    var location = form.elements.location.value.trim();
    var details = form.elements.message.value.trim();
    var services = selectedServices();
    var timingEl = form.querySelector('input[name="timing"]:checked');
    var timing = timingEl ? timingEl.value : "";
    var contactEl = form.querySelector('input[name="contact_pref"]:checked');
    var contactPref = contactEl ? contactEl.value : "Call";

    if (!name) { fieldError("Enter your name.", "name"); return; }
    var digits = phone.replace(/\D/g, "");
    if (!PHONE_RE.test(phone) || digits.length < 7) {
      fieldError("Enter a valid phone number.", "phone");
      return;
    }
    if (email && !EMAIL_RE.test(email)) {
      fieldError("Enter a valid email address or leave it blank.", "email");
      return;
    }
    if (!location) {
      fieldError("Enter your address or neighborhood.", "location");
      return;
    }
    if (!checkPhoto()) {
      if (photoInput && typeof photoInput.focus === "function") photoInput.focus();
      return;
    }

    setBusy(true);
    try {
      var formData = new FormData();
      formData.append("name", name);
      formData.append("phone", phone);
      formData.append("email", email);
      formData.append("location", location);
      formData.append("details", details);
      formData.append("timing", timing);
      formData.append("contact_pref", contactPref);
      services.forEach(function (service) { formData.append("services", service); });
      formData.append("_ts", tsField && tsField.value ? tsField.value : String(Date.now()));

      var file = photoInput && photoInput.files && photoInput.files[0];
      if (file) {
        var prepared = await preparePhoto(file);
        try {
          formData.append("photo", prepared, prepared.name || "photo.jpg");
        } catch (_) {
          formData.append("photo", prepared);
        }
      }

      var res;
      try {
        res = await postForm(formData);
      } catch (_) {
        // One retry on a network error. The server ignores a double submit
        // from the same phone within 90 seconds, so no duplicate lead is made.
        res = await postForm(formData);
      }

      var data = null;
      try { data = await res.json(); } catch (_) { data = null; }

      if (res.ok && data && data.ok) {
        showSuccess(name, phone, data.photo);
        return;
      }

      var message = data && data.error
        ? data.error
        : "We could not send your request. Please call or text 816-955-1803.";
      if (data && data.error && message.indexOf("816-955-1803") === -1) {
        message += " Or call or text 816-955-1803.";
      }
      setStatus(message, true);
      if (data && data.field) focusField(data.field);
    } catch (_) {
      setStatus("We could not send your request. Please try again, or call or text 816-955-1803.", true);
    } finally {
      setBusy(false);
    }
  });
})();
