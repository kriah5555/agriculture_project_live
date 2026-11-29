/* /soil-partners enquiry dialog — see templates/website/partials/soil_partners/_enquiry_modal.html
 * Design: EnquiryButton (audience "soil-partner"). The dialog opens through site.js
 * ([data-open="sp-enquiry"]); the button's data-sp-kind picks the form:
 *   partner -> full form ("Request the partner pack")   message -> short form ("Email us")
 * Submits JSON to /website-enquiry/ with the CSRF token via Arka.sendEnquiry. That endpoint
 * needs name, phone AND email (the design accepted phone OR email). */
(function () {
  "use strict";

  var COPY = {
    partner: {
      title: "Partner with ArkaShine",
      sub: "Tell us about yourself and your region. We'll send the partner pack within two working days.",
      cta: "Send partnership request",
      msg: "Anything else we should know?",
    },
    message: {
      title: "Email us",
      sub: "Write to the ArkaShine team — we reply by email or phone.",
      cta: "Send message",
      msg: "Your message *",
    },
  };
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function init() {
    var modal = document.querySelector('[data-modal="sp-enquiry"]');
    if (!modal) return;
    var form = modal.querySelector("[data-sp-form]");
    var done = modal.querySelector("[data-sp-done]");
    var err = form.querySelector("[data-sp-error]");
    var submit = form.querySelector("[data-sp-submit]");
    var kind = "partner";
    var $ = function (s) { return modal.querySelector(s); };
    var v = function (n) { return (form.elements[n].value || "").trim(); };
    var showError = function (msg) { err.textContent = msg || ""; err.hidden = !msg; };
    var busy = function (on) {
      submit.disabled = on;
      $("[data-sp-icon-send]").hidden = on;
      $("[data-sp-icon-busy]").hidden = !on;
      $("[data-sp-cta]").textContent = on ? "Sending…" : COPY[kind].cta;
    };

    function setKind(k) {
      kind = COPY[k] ? k : "partner";
      var c = COPY[kind];
      $("[data-sp-title]").textContent = c.title;
      $("[data-sp-sub]").textContent = c.sub;
      $("[data-sp-cta]").textContent = c.cta;
      $("[data-sp-msg-label]").textContent = c.msg;
      form.querySelectorAll("[data-sp-full]").forEach(function (el) { el.hidden = kind !== "partner"; });
      // like the design, every open starts at the form (values typed earlier are kept)
      done.hidden = true;
      form.hidden = false;
      showError("");
      busy(false);
    }

    // runs before site.js's document listener opens the dialog
    document.querySelectorAll("[data-sp-kind]").forEach(function (b) {
      b.addEventListener("click", function () { setKind(b.getAttribute("data-sp-kind")); });
    });

    form.addEventListener("input", function () { if (!err.hidden) showError(""); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!v("name") || !v("phone") || !v("email")) { showError("Please add your name, phone number and email."); return; }
      if (!EMAIL.test(v("email"))) { showError("Please enter a valid email."); return; }
      showError("");
      busy(true);
      var data = { kind: kind, audience: "soil-partner", page: window.location.pathname, name: v("name"), email: v("email"), phone: v("phone"), message: v("message") };
      if (kind === "partner") {
        data.role = v("role"); data.organisation = v("organisation"); data.orgType = v("orgType"); data.city = v("city");
      }
      Arka.sendEnquiry(form, data).then(function (r) {
        busy(false);
        if (!r.ok) {
          showError(r.error && r.error !== "Could not send right now" ? r.error : "We couldn't send this right now. Please try again, or WhatsApp us on +91 96112 97893.");
          return;
        }
        $("[data-sp-first]").textContent = v("name").split(" ")[0] || "there";
        form.hidden = true;
        done.hidden = false;
        var pop = done.querySelector(".sp-pop");
        if (pop) { pop.classList.remove("sp-pop"); void pop.offsetWidth; pop.classList.add("sp-pop"); }
        form.reset();
      });
    });
  }

  Arka.onReady(init);
})();
