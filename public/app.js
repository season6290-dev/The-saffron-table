const state = { menu: [], category: "all", query: "" };

const menuGrid = document.querySelector("#menu-grid");
const eventGrid = document.querySelector("#event-grid");
const searchInput = document.querySelector("#menu-search");
const reservationForm = document.querySelector("#reservation-form");
const reservationDate = document.querySelector("#reservation-date");
const reservationButton = document.querySelector("#reservation-submit");
const formMessage = document.querySelector("#form-message");
const toast = document.querySelector("#toast");

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => {
    const replacements = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
    return replacements[character];
  });
}

function formatPrice(price) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", maximumFractionDigits: 0
  }).format(price);
}

function renderMenu() {
  const normalizedQuery = state.query.trim().toLowerCase();
  const matches = state.menu.filter(item => {
    const categoryMatches = state.category === "all" || item.category === state.category;
    const text = [item.name, item.description, ...(item.dietary || [])].join(" ").toLowerCase();
    return categoryMatches && text.includes(normalizedQuery);
  });

  if (!matches.length) {
    menuGrid.innerHTML = '<p class="empty-state">No dishes match that search. Try another name or category.</p>';
    return;
  }

  menuGrid.innerHTML = matches.map(item => {
    const badge = item.featured ? "Kitchen favourite" : (item.dietary || [])[0] || "Made fresh";
    return '<article class="menu-card">' +
      '<div class="menu-photo-wrap">' +
        '<img class="menu-photo" src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" loading="lazy">' +
        '<span class="dietary-badge">' + escapeHtml(badge) + '</span>' +
      '</div>' +
      '<div class="menu-card-body">' +
        '<h3>' + escapeHtml(item.name) + '</h3>' +
        '<span class="menu-price">' + formatPrice(item.price) + '</span>' +
        '<p class="menu-description">' + escapeHtml(item.description) + '</p>' +
      '</div>' +
    '</article>';
  }).join("");

  menuGrid.querySelectorAll(".menu-photo").forEach(image => {
    image.addEventListener("error", () => {
      image.closest(".menu-photo-wrap").classList.add("image-unavailable");
      image.remove();
    }, { once: true });
  });
}

async function loadMenu() {
  try {
    const response = await fetch("/api/menu");
    if (!response.ok) throw new Error("Menu could not be loaded.");
    state.menu = await response.json();
    renderMenu();
  } catch {
    menuGrid.innerHTML = '<p class="empty-state">The menu could not load. Please refresh the page.</p>';
  }
}

function renderEvents(events) {
  if (!events.length) {
    eventGrid.innerHTML = '<p class="loading-note light">New experiences are coming soon.</p>';
    return;
  }

  eventGrid.innerHTML = events.map(event => (
    '<article class="event-card">' +
      '<div class="event-image-wrap"><img class="event-image" src="' + escapeHtml(event.image) + '" alt="" loading="lazy"></div>' +
      '<div class="event-body">' +
        '<span class="event-date">' + escapeHtml(event.label) + '</span>' +
        '<h3>' + escapeHtml(event.title) + '</h3>' +
        '<p>' + escapeHtml(event.description) + '</p>' +
        '<button class="event-action" type="button" data-occasion="' + escapeHtml(event.occasion) + '">Make an evening of it <span aria-hidden="true">↗</span></button>' +
      '</div>' +
    '</article>'
  )).join("");

  eventGrid.querySelectorAll("[data-occasion]").forEach(button => {
    button.addEventListener("click", () => {
      const occasionSelect = document.querySelector("#reservation-occasion");
      const occasion = button.dataset.occasion;
      const optionExists = Array.from(occasionSelect.options).some(option => option.value === occasion);
      if (!optionExists) occasionSelect.add(new Option(occasion, occasion));
      occasionSelect.value = occasion;
      document.querySelector("#reservation").scrollIntoView({ behavior: "smooth" });
      occasionSelect.focus({ preventScroll: true });
    });
  });
}

async function loadEvents() {
  try {
    const response = await fetch("/api/events");
    if (!response.ok) throw new Error("Events could not be loaded.");
    renderEvents(await response.json());
  } catch {
    eventGrid.innerHTML = '<p class="loading-note light">Experiences could not load. Please refresh the page.</p>';
  }
}

function localDateString(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.setTimeout(() => toast.classList.remove("is-visible"), 4500);
}

function setFormMessage(message, isError) {
  formMessage.textContent = message;
  formMessage.classList.toggle("is-error", Boolean(isError));
}

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    state.category = button.dataset.category;
    document.querySelectorAll(".filter-button").forEach(filter => {
      const active = filter === button;
      filter.classList.toggle("is-active", active);
      filter.setAttribute("aria-pressed", String(active));
    });
    renderMenu();
  });
});

searchInput.addEventListener("input", event => {
  state.query = event.target.value;
  renderMenu();
});

reservationDate.min = localDateString(new Date());
document.querySelector("#current-year").textContent = new Date().getFullYear();

reservationForm.addEventListener("submit", async event => {
  event.preventDefault();
  setFormMessage("", false);
  reservationButton.disabled = true;
  reservationButton.querySelector("span").textContent = "Sending request…";

  const payload = Object.fromEntries(new FormData(reservationForm).entries());

  try {
    const response = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "We could not send your request.");

    const confirmation = "Request received. Your reference is " + result.reference +
      ". The restaurant still needs to confirm your table.";
    setFormMessage(confirmation, false);
    showToast("Reservation request sent · " + result.reference);
    reservationForm.reset();
    reservationDate.min = localDateString(new Date());
  } catch (error) {
    setFormMessage(error.message || "Something went wrong. Please try again.", true);
  } finally {
    reservationButton.disabled = false;
    reservationButton.querySelector("span").textContent = "Request my table";
  }
});

const navToggle = document.querySelector("#nav-toggle");
const primaryNav = document.querySelector("#primary-nav");

navToggle.addEventListener("click", () => {
  const open = navToggle.getAttribute("aria-expanded") !== "true";
  navToggle.setAttribute("aria-expanded", String(open));
  primaryNav.classList.toggle("is-open", open);
});

primaryNav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    navToggle.setAttribute("aria-expanded", "false");
    primaryNav.classList.remove("is-open");
  });
});

loadMenu();
loadEvents();
