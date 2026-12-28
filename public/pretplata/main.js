// Live lead pipeline: same Supabase leads table, Google Ads conversion and Meta pixel as ridepogon.com.
var SUPABASE_URL = "https://cirrgscedpitegcahklq.supabase.co";
var SUPABASE_KEY = "sb_publishable_E8KefAY_I0CO_mKMDCpMcg_RT2dXiBB";
var ADS_CONVERSION = "AW-18415875509/rDHlCKvGk-ocELXrr81E";
var initAnalytics = () => {
};
var trackEvent = (name, params) => {
  if (typeof window.gtag === "function") window.gtag("event", name, params || {});
};
var submitLead = async (lead) => {
  const response = await fetch(SUPABASE_URL + "/rest/v1/leads", {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ name: lead.name, phone: lead.phone, source: lead.source, language: lead.language, city: lead.city, comment: lead.comment })
  });
  if (!response.ok) throw new Error("LEAD_FAILED_" + response.status);
  if (typeof window.gtag === "function") window.gtag("event", "conversion", { send_to: ADS_CONVERSION });
  if (typeof window.fbq === "function") window.fbq("track", "Lead", { content_name: "Pretporuka", content_category: lead.source });
};

// ../../../tmp/stub/preorder/main.ts
var PREORDER_MODELS = {
  cargo: { name: "Cargo+", price: 134e3 },
  core: { name: "Core+", price: 145e3 }
};
var DEPOSIT_RATE = 0.25;
var WHATSAPP = "https://wa.me/381631505003";
var rsd = (amount) => `${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} RSD`;
var byId = (id) => document.getElementById(id);
var cleanPhone = (value) => {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (/^(\+|00)/.test(trimmed) && !/^(\+|00)\s*381/.test(trimmed)) {
    const foreign = trimmed.startsWith("00") ? digits.slice(2) : digits;
    return foreign.length >= 8 && foreign.length <= 15 ? `+${foreign}` : null;
  }
  const local = digits.replace(/^00/, "").replace(/^381/, "").replace(/^0/, "");
  return local.length >= 8 && local.length <= 9 ? `+381 ${local}` : null;
};
var campaign = () => {
  const params = new URLSearchParams(window.location.search);
  return ["utm_source", "utm_medium", "utm_campaign"].map((key) => params.get(key)?.replace(/[^\w .-]/g, "").slice(0, 40)).filter(Boolean).join("/");
};
var dialog = byId("order");
var form = byId("order-form");
var done = byId("order-ok");
var nameInput = byId("f-name");
var phoneInput = byId("f-phone");
var error = byId("order-err");
var submitButton = byId("order-go");
var current = "cargo";
var openOrder = (key) => {
  current = key;
  const { name, price } = PREORDER_MODELS[key];
  const deposit = price * DEPOSIT_RATE;
  byId("order-h").textContent = `Pretporu\u010Di ${name}`;
  byId("order-now").textContent = rsd(deposit);
  byId("order-rest").textContent = rsd(price - deposit);
  byId("order-wa").href = `${WHATSAPP}?text=${encodeURIComponent(`Zdravo, \u017Eelim da pretporu\u010Dim Pogon ${name} po ceni od ${rsd(price)} uz 25% avansa (${rsd(deposit)}).`)}`;
  form.hidden = false;
  done.hidden = true;
  error.textContent = "";
  dialog.showModal();
  nameInput.focus();
  trackEvent("preorder_click", { source: "preorder-page", product: key });
};
document.querySelectorAll("[data-order]").forEach((button) => {
  button.addEventListener("click", (event) => {
    if (typeof dialog.showModal !== "function") return;
    event.preventDefault();
    openOrder(button.dataset.order);
  });
});
byId("order-x").addEventListener("click", () => dialog.close());
byId("order-done").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitButton.disabled) return;
  const name = nameInput.value.trim();
  const phone = cleanPhone(phoneInput.value);
  nameInput.setAttribute("aria-invalid", String(name.length < 2));
  phoneInput.setAttribute("aria-invalid", String(!phone));
  if (name.length < 2 || !phone) {
    error.textContent = name.length < 2 ? "Upi\u0161i ime." : "Proveri broj telefona, na primer 063 123 4567.";
    (name.length < 2 ? nameInput : phoneInput).focus();
    return;
  }
  const model = PREORDER_MODELS[current];
  const via = campaign();
  error.textContent = "";
  submitButton.disabled = true;
  submitButton.textContent = "\u0160aljem...";
  try {
    await submitLead({
      name,
      phone,
      source: `preorder-page-${current}-plus`,
      language: "sr",
      city: null,
      country: null,
      date_contacted: null,
      comment: [`PRE-ORDER: Pogon ${model.name}`, `price ${rsd(model.price)}`, `25% deposit ${rsd(model.price * DEPOSIT_RATE)}`, via && `from ${via}`].filter(Boolean).join(" \xB7 ")
    });
    trackEvent("preorder_submitted", { source: "preorder-page", model: model.name });
    form.reset();
    form.hidden = true;
    done.hidden = false;
    done.focus();
  } catch {
    error.textContent = "Slanje nije uspelo. Poku\u0161aj ponovo ili nam pi\u0161i na WhatsApp.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Po\u0161alji pretporuku";
  }
});
document.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (!link) return;
  if (link.href.startsWith("https://wa.me/") && !link.dataset.order) trackEvent("whatsapp_click", { source: "preorder-page" });
  if (link.href.startsWith("tel:")) trackEvent("phone_call_click", { source: "preorder-page" });
});
initAnalytics();
export {
  PREORDER_MODELS
};
