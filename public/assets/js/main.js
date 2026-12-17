// JoeGetta MoBetta — contact form (mailto fallback, no paid services).
(function () {
  var form = document.getElementById("request-form");
  if (!form) return;

  var status = document.getElementById("form-status");
  var EMAIL = "joseph@joemobetta.com";

  function value(name) {
    var field = form.elements[name];
    return field && typeof field.value === "string" ? field.value.trim() : "";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    if (typeof form.reportValidity === "function" && !form.reportValidity()) {
      return;
    }

    var name = value("name");
    var phone = value("phone");
    var email = value("email");
    var service = value("service") || "General request";
    var location = value("location");
    var message = value("message");

    var lines = [
      "Name: " + name,
      "Phone: " + phone,
      "Email: " + (email || "Not provided"),
      "Service: " + service,
      "Address or neighborhood: " + (location || "Not provided"),
      "",
      "Details:",
      message || "(No extra details provided)"
    ];

    var subject = "Service request: " + service + " - " + name;
    var href = "mailto:" + EMAIL +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(lines.join("\n"));

    window.location.href = href;

    if (status) {
      status.textContent = "Your email app should open with this request ready to send. If it does not open, email " + EMAIL + " or call or text +1 660 620 4877.";
    }
  });
})();
