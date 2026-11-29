/* Enquiry dialog — templates/website/partials/school_lab/_enquiry_modal.html
 * Design: site/EnquiryButton (kind = partner | proposal | message, audience "school").
 * Any [data-enquiry="<kind>"] button opens it; the form posts JSON to Django's
 * /website-enquiry/ through Arka.sendEnquiry (CSRF handled there). Used by the School
 * Innovation Lab and Skill Development pages. */
(function () {
  "use strict";

  var COPY = {
    partner: { title: "Partner with ArkaShine", sub: "Tell us about your institution and we'll get back within two working days.", cta: "Send partnership request" },
    proposal: { title: "Request a proposal", sub: "Share a few details and we'll send a tailored School Innovation Lab proposal.", cta: "Request proposal" },
    message: { title: "Email us", sub: "Write to the ArkaShine team — we reply by email or phone.", cta: "Send message" },
  };
  var FAIL = "We couldn't send this right now. Please try again, or WhatsApp us on +91 96112 97893.";

  function init() {
    var modal = document.querySelector('[data-modal="enquiry"]');
    if (!modal) return;
    var form = modal.querySelector("[data-enq-form]");
    var done = modal.querySelector("[data-enq-done]");
    var err = modal.querySelector("[data-enq-error]");
    var submit = modal.querySelector("[data-enq-submit]");
    var q = function (s) { return modal.querySelector(s); };
    var kind = "partner";

    var showError = function (msg) { err.textContent = msg || ""; err.hidden = !msg; };
    var busy = function (on) {
      submit.disabled = on;
      q("[data-enq-icon-send]").hidden = on;
      q("[data-enq-icon-wait]").hidden = !on;
      q("[data-enq-cta]").textContent = on ? "Sending…" : COPY[kind].cta;
    };

    var open = function (k) {
      kind = COPY[k] ? k : "partner";
      var c = COPY[kind];
      q("[data-enq-title]").textContent = c.title;
      q("[data-enq-sub]").textContent = c.sub;
      q("[data-enq-msg-label]").textContent = kind === "message" ? "Your message *" : "Anything else we should know?";
      modal.querySelectorAll("[data-enq-full]").forEach(function (el) { el.hidden = kind === "message"; });
      modal.querySelectorAll("[data-enq-proposal]").forEach(function (el) { el.hidden = kind !== "proposal"; });
      done.hidden = true;
      form.hidden = false;
      showError("");
      busy(false);
      Arka.openModal("enquiry");
    };

    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-enquiry]");
      if (!b) return;
      e.preventDefault();
      open(b.getAttribute("data-enquiry"));
    });

    form.addEventListener("input", function () { if (!err.hidden) showError(""); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = function (n) { var el = form.elements[n]; return el && !el.closest("[hidden]") ? (el.value || "").trim() : ""; };
      // the Django endpoint needs all three (the design accepted phone OR email)
      if (!v("name") || !v("phone") || !v("email")) { showError("Please add your name, phone number and email."); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) { showError("Please enter a valid email."); return; }
      if (kind === "message" && !v("message")) { showError("Please write your message."); return; }
      showError("");
      busy(true);
      var data = { kind: kind, audience: "school", page: window.location.pathname };
      ["name", "role", "email", "phone", "organisation", "orgType", "city", "students", "start", "message"].forEach(function (n) {
        var val = v(n);
        if (val) data[n] = val;
      });
      Arka.sendEnquiry(form, data).then(function (r) {
        busy(false);
        if (!r.ok) { showError(r.error && r.error !== "Could not send right now" ? r.error : FAIL); return; }
        q("[data-enq-name]").textContent = v("name").split(" ")[0] || "there";
        form.hidden = true;
        done.hidden = false;
        form.reset();
      });
    });
  }

  Arka.onReady(init);
})();
