const header = document.querySelector(".site-header");
const nav = document.getElementById("siteNav");
const navToggle = document.getElementById("navToggle");
const bookModal = document.getElementById("bookModal");
const legalModal = document.getElementById("legalModal");
const insightModal = document.getElementById("insightModal");
const bookForm = document.getElementById("bookForm");
const bookSuccess = document.getElementById("bookSuccess");
const serviceSelect = bookForm ? bookForm.querySelector("[name=service]") : null;
const insightCopy = {
  engagement: {
    eyebrow: "Insights",
    title: "Reading Engagement Trends",
    body: "<p>Watch the same indicators across campaigns before calling a result a win.</p><p>A single spike can look like success when it belongs to one channel or one week. Keep reach, clicks, and responses on the campaign record so the team reads the trend, not an isolated number.</p><p>Compare the current period with the one before it. When the same indicator moves on more than one campaign, that pattern is the one worth a closer look.</p>"
  },
  compare: {
    eyebrow: "Insights",
    title: "Comparing Campaign Results",
    body: "<p>Line up initiatives side by side so the stronger pattern is obvious.</p><p>Place two campaigns on the same indicators and the same dates. The lineup shows which initiative held attention and which one only spent the budget.</p><p>Leave the comparison with both records. The next review starts from that lineup instead of a new spreadsheet.</p>"
  },
  next: {
    eyebrow: "Insights",
    title: "Writing the Next Change",
    body: "<p>Keep the optimization recommendation with the metric that prompted it.</p><p>When a result dips, write the next change beside the number that prompted it. Name the audience, the asset, and what the team will try next.</p><p>The note stays on the campaign record, so the following review can see whether that change moved the indicator.</p>"
  }
};

const legalCopy = {
  cookies: {
    eyebrow: "Cookie Settings",
    title: "Cookie Settings",
    body: "<p>Essential cookies keep the page working. The <a href=\"/privacy\">Privacy Policy</a> describes how information and cookies are used.</p><ul class=\"cookie-choices\"><li><label><input type=\"checkbox\" checked disabled> Essential <small>Always on</small></label></li><li><label><input type=\"checkbox\" disabled> Optional <small>Not used</small></label></li></ul><button class=\"btn\" type=\"button\" id=\"saveCookies\">Save settings</button>"
  }
};

function onScroll() {
  header.classList.toggle("is-stuck", window.scrollY > 8);
  const links = [...nav.querySelectorAll("a")];
  const mark = window.scrollY + header.offsetHeight + 80;
  let currentHref = "#home";
  links.forEach((link) => {
    const id = link.getAttribute("href");
    if (!id || !id.startsWith("#")) return;
    const section = document.querySelector(id);
    if (section && section.offsetTop <= mark) currentHref = id;
  });
  let marked = false;
  links.forEach((link) => {
    const active = !marked && link.getAttribute("href") === currentHref;
    if (active) marked = true;
    link.classList.toggle("is-active", active);
  });
}

function openModal(modal) {
  if (!modal) return;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  const focusable = modal.querySelector("input, select, textarea") || modal.querySelector(".modal-close");
  if (focusable) focusable.focus();
}

function closeModal(modal) {
  if (!modal) return;
  modal.hidden = true;
  const stillOpen = [bookModal, legalModal, insightModal].some((item) => item && !item.hidden);
  if (!stillOpen) document.body.classList.remove("modal-open");
}

function openBook(service) {
  if (!bookForm || !bookModal) return;
  bookForm.hidden = false;
  if (bookSuccess) bookSuccess.hidden = true;
  if (service && serviceSelect) serviceSelect.value = service;
  openModal(bookModal);
}

navToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});

nav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open menu");
  }
});

document.addEventListener("click", (event) => {
  const book = event.target.closest("[data-book]");
  if (book) {
    openBook(book.dataset.service || "");
    return;
  }
  const insight = event.target.closest("[data-insight]");
  if (insight) {
    const copy = insightCopy[insight.dataset.insight];
    document.getElementById("insightEyebrow").textContent = copy.eyebrow;
    document.getElementById("insightTitle").textContent = copy.title;
    document.getElementById("insightBody").innerHTML = copy.body;
    openModal(insightModal);
    return;
  }
  const legal = event.target.closest("[data-legal]");
  if (legal) {
    const copy = legalCopy[legal.dataset.legal];
    if (!copy || !legalModal) return;
    document.getElementById("legalEyebrow").textContent = copy.eyebrow;
    document.getElementById("legalTitle").textContent = copy.title;
    document.getElementById("legalBody").innerHTML = copy.body;
    const saveCookies = document.getElementById("saveCookies");
    if (saveCookies) {
      saveCookies.addEventListener("click", () => {
        localStorage.setItem("zenvula-cookies", "essential");
        closeModal(legalModal);
      });
    }
    openModal(legalModal);
    return;
  }
  if (event.target.closest("[data-close]")) {
    closeModal(event.target.closest(".modal"));
  }
});

document.querySelectorAll(".modal").forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal(modal);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    document.querySelectorAll(".modal").forEach((modal) => {
      if (!modal.hidden) closeModal(modal);
    });
  }
});

if (bookForm) bookForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!bookForm.reportValidity()) return;
  bookForm.hidden = true;
  bookSuccess.hidden = false;
  bookForm.reset();
});

const ideaForm = document.getElementById("ideaForm");
const ideaOutput = document.getElementById("ideaOutput");
const ideaButton = ideaForm ? ideaForm.querySelector("button") : null;
let ideaRequest = null;

async function streamIdeas(fields, onDelta, signal) {
  const response = await fetch("/api/ideas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify(fields)
  });
  if (!response.ok || !response.body) throw new Error("The idea API did not respond.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      let chunk;
      try {
        chunk = JSON.parse(payload);
      } catch {
        continue;
      }
      const text = chunk.choices?.[0]?.delta?.content;
      if (typeof text === "string" && text) onDelta(text);
    }
  }
}

if (ideaForm && ideaButton) ideaForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!ideaForm.reportValidity()) return;
  if (ideaRequest) ideaRequest.abort();
  ideaRequest = new AbortController();
  const data = new FormData(ideaForm);
  ideaButton.disabled = true;
  ideaButton.textContent = "Writing…";
  ideaOutput.classList.remove("is-waiting", "is-error");
  ideaOutput.textContent = "";
  try {
    await streamIdeas({
      offer: data.get("offer"),
      audience: data.get("audience"),
      channel: data.get("channel")
    }, (text) => {
      ideaOutput.textContent += text;
    }, ideaRequest.signal);
    if (!ideaOutput.textContent.trim()) {
      ideaOutput.classList.add("is-error");
      ideaOutput.textContent = "The live API returned an empty idea. Try again.";
    }
  } catch (error) {
    if (error.name === "AbortError") return;
    ideaOutput.classList.add("is-error");
    ideaOutput.textContent = "The live idea API could not be reached. Check the connection and try again.";
  } finally {
    ideaButton.disabled = false;
    ideaButton.textContent = "Generate Ideas";
    ideaRequest = null;
  }
});

const contactForm = document.getElementById("contactForm");
const contactSuccess = document.getElementById("contactSuccess");
const contactError = document.getElementById("contactError");
if (contactForm && contactSuccess && contactError) contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!contactForm.reportValidity()) return;
  const token = window.grecaptcha ? grecaptcha.getResponse() : "";
  if (!token) {
    contactError.hidden = false;
    contactError.textContent = "Please confirm you are not a robot.";
    return;
  }
  contactError.hidden = true;
  const button = contactForm.querySelector("[type=submit]");
  button.disabled = true;
  try {
    const response = await fetch("/api/contact.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) {
      contactError.hidden = false;
      contactError.textContent = "The check did not pass. Please try again.";
      if (window.grecaptcha) grecaptcha.reset();
      return;
    }
    const fields = new FormData(contactForm);
    const delivery = await fetch("https://formspree.io/f/xwlbewjl", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: fields.get("name"),
        email: fields.get("email"),
        phone: fields.get("phone"),
        company: fields.get("company"),
        message: fields.get("message"),
        _subject: "New message from the Zenvula site"
      })
    });
    const delivered = await delivery.json().catch(() => ({}));
    if (!delivery.ok) {
      const detail = Array.isArray(delivered.errors)
        ? delivered.errors.map((error) => error.message).filter(Boolean).join(" ")
        : "";
      contactError.hidden = false;
      contactError.textContent = detail || "The message could not be sent. Please try again.";
      return;
    }
  } catch {
    contactError.hidden = false;
    contactError.textContent = "The message could not be sent. Please try again.";
    return;
  } finally {
    button.disabled = false;
  }
  contactForm.hidden = true;
  contactSuccess.hidden = false;
  contactForm.reset();
  if (window.grecaptcha) grecaptcha.reset();
});

window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const cookieNotice = document.getElementById("cookieNotice");
const cookieKey = "zenvula-cookies";

function hideCookieNotice() {
  cookieNotice.hidden = true;
}

function showCookieNotice() {
  const saved = localStorage.getItem(cookieKey);
  const closed = sessionStorage.getItem("zenvula-cookies-closed");
  cookieNotice.hidden = Boolean(saved || closed);
}

document.getElementById("cookieAccept").addEventListener("click", () => {
  localStorage.setItem(cookieKey, "accepted");
  sessionStorage.removeItem("zenvula-cookies-closed");
  hideCookieNotice();
});

document.getElementById("cookieDecline").addEventListener("click", () => {
  localStorage.setItem(cookieKey, "declined");
  sessionStorage.removeItem("zenvula-cookies-closed");
  hideCookieNotice();
});

document.getElementById("cookieClose").addEventListener("click", () => {
  sessionStorage.setItem("zenvula-cookies-closed", "1");
  hideCookieNotice();
});

showCookieNotice();
