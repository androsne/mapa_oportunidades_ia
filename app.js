// Configuración de conexión pública a Supabase
const SUPABASE_URL = "https://uzoyfvnbqsegbjgfnnpp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_86ju69DSbb_Xw900PdQ_0Q_l8wnHpa8";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// Estado en memoria (siempre sincronizado con Supabase)
let allOpportunities = [];

// Referencias al DOM
const form = document.getElementById("opportunity-form");
const submitBtn = document.getElementById("submit-btn");
const formStatus = document.getElementById("form-status");

const filterCountry = document.getElementById("filter-country");
const filterCity = document.getElementById("filter-city");
const filterCategory = document.getElementById("filter-category");
const clearFiltersBtn = document.getElementById("clear-filters-btn");
const refreshBtn = document.getElementById("refresh-btn");
const resultsCount = document.getElementById("results-count");
const opportunitiesList = document.getElementById("opportunities-list");

const statTotal = document.getElementById("stat-total");
const statCities = document.getElementById("stat-cities");
const statLikes = document.getElementById("stat-likes");

// Utilidades
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

function formatDate(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function potentialClass(potential) {
  const normalized = (potential || "").toLowerCase().trim();
  if (normalized === "muy alto") return "pill-potential-muy-alto";
  if (normalized === "alto") return "pill-potential-alto";
  if (normalized === "medio") return "pill-potential-medio";
  return "pill-potential-bajo";
}

function setFormStatus(message, type = "") {
  formStatus.textContent = message;
  formStatus.className = type ? `form-status ${type}` : "form-status";
}

// 1. Leer todas las oportunidades desde Supabase
async function loadOpportunities() {
  refreshBtn.disabled = true;

  const { data, error } = await supabaseClient
    .from("opportunities")
    .select("*")
    .order("created_at", { ascending: false });

  refreshBtn.disabled = false;

  if (error) {
    console.error("Error cargando oportunidades:", error);
    opportunitiesList.innerHTML = `
      <div class="empty-state">
        No se pudieron cargar las oportunidades desde Supabase.<br />
        <small>${escapeHtml(error.message)}</small>
      </div>
    `;
    resultsCount.textContent = "Error de conexión";
    return;
  }

  allOpportunities = data || [];
  updateStats(allOpportunities);
  populateFilterOptions(allOpportunities);
  renderFilteredOpportunities();
}

function updateStats(items) {
  const total = items.length;
  const uniqueCities = new Set(
    items.map((item) => `${item.city.trim().toLowerCase()}|${item.country.trim().toLowerCase()}`)
  ).size;
  const totalLikes = items.reduce((acc, item) => acc + (Number(item.likes) || 0), 0);

  statTotal.textContent = total;
  statCities.textContent = uniqueCities;
  statLikes.textContent = totalLikes;
}

function populateSelect(selectEl, values, defaultLabel, currentValue) {
  const sorted = [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es", { sensitivity: "base" })
  );

  selectEl.innerHTML = "";
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = defaultLabel;
  selectEl.appendChild(defaultOption);

  sorted.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    selectEl.appendChild(option);
  });

  if (sorted.includes(currentValue)) {
    selectEl.value = currentValue;
  } else {
    selectEl.value = "";
  }
}

function populateFilterOptions(items) {
  const selectedCountry = filterCountry.value;
  const selectedCity = filterCity.value;
  const selectedCategory = filterCategory.value;

  populateSelect(
    filterCountry,
    items.map((i) => i.country.trim()),
    "Todos los países",
    selectedCountry
  );

  const citySource = filterCountry.value
    ? items.filter((i) => i.country.trim() === filterCountry.value)
    : items;

  populateSelect(
    filterCity,
    citySource.map((i) => i.city.trim()),
    "Todas las ciudades",
    selectedCity
  );

  populateSelect(
    filterCategory,
    items.map((i) => i.category.trim()),
    "Todas las categorías",
    selectedCategory
  );
}

// 2. Filtrar y renderizar tarjetas
function renderFilteredOpportunities() {
  const country = filterCountry.value;
  const city = filterCity.value;
  const category = filterCategory.value;

  const hasFilters = Boolean(country || city || category);
  clearFiltersBtn.hidden = !hasFilters;

  const filtered = allOpportunities.filter((item) => {
    if (country && item.country.trim() !== country) return false;
    if (city && item.city.trim() !== city) return false;
    if (category && item.category.trim() !== category) return false;
    return true;
  });

  const label = filtered.length === 1 ? "oportunidad" : "oportunidades";
  resultsCount.textContent = hasFilters
    ? `Mostrando ${filtered.length} ${label} (de ${allOpportunities.length})`
    : `${filtered.length} ${label} publicadas`;

  if (filtered.length === 0) {
    opportunitiesList.innerHTML = `
      <div class="empty-state">
        ${
          hasFilters
            ? "No hay oportunidades que coincidan con los filtros seleccionados."
            : "Todavía no hay oportunidades publicadas. ¡Sé la primera persona en publicar una!"
        }
      </div>
    `;
    return;
  }

  opportunitiesList.innerHTML = filtered
    .map(
      (item) => `
      <article class="card">
        <div class="card-badges">
          <span class="pill pill-category">${escapeHtml(item.category)}</span>
          <span class="pill ${potentialClass(item.potential)}">
            Potencial: ${escapeHtml(item.potential)}
          </span>
        </div>

        <div>
          <h3 class="card-title">${escapeHtml(item.name)}</h3>
          <div class="card-location">
            📍 ${escapeHtml(item.city)}, ${escapeHtml(item.country)}
          </div>
        </div>

        <div class="card-block">
          <span class="card-block-label">Problema</span>
          <p>${escapeHtml(item.problem)}</p>
        </div>

        <div class="card-block card-ai-box">
          <span class="card-block-label">✨ Solución con IA</span>
          <p>${escapeHtml(item.ai_solution)}</p>
        </div>

        <div class="card-footer">
          <span class="card-date">${formatDate(item.created_at)}</span>
          <button
            type="button"
            class="like-btn"
            data-id="${item.id}"
            data-likes="${item.likes}"
            aria-label="Dar like a ${escapeHtml(item.name)}"
          >
            ❤️ <span>${Number(item.likes) || 0}</span>
          </button>
        </div>
      </article>
    `
    )
    .join("");
}

// 3. Publicar nueva oportunidad en Supabase
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setFormStatus("");

  const formData = new FormData(form);
  const payload = {
    name: String(formData.get("name") || "").trim(),
    city: String(formData.get("city") || "").trim(),
    country: String(formData.get("country") || "").trim(),
    category: String(formData.get("category") || "").trim(),
    potential: String(formData.get("potential") || "").trim(),
    problem: String(formData.get("problem") || "").trim(),
    ai_solution: String(formData.get("ai_solution") || "").trim(),
    likes: 0,
  };

  const missingField = Object.entries(payload).find(
    ([key, value]) => key !== "likes" && !value
  );

  if (missingField) {
    setFormStatus("Por favor, completa todos los campos antes de publicar.", "error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Publicando…";

  const { error } = await supabaseClient.from("opportunities").insert([payload]);

  submitBtn.disabled = false;
  submitBtn.textContent = "Publicar oportunidad";

  if (error) {
    console.error("Error publicando oportunidad:", error);
    setFormStatus(`Error al publicar: ${error.message}`, "error");
    return;
  }

  form.reset();
  setFormStatus("¡Oportunidad publicada correctamente!", "success");

  // Recargar la lista desde Supabase
  await loadOpportunities();
});

// 4. Actualizar likes en Supabase y recargar la lista
opportunitiesList.addEventListener("click", async (event) => {
  const button = event.target.closest(".like-btn");
  if (!button) return;

  const id = Number(button.dataset.id);
  const currentLikes = Number(button.dataset.likes) || 0;

  button.disabled = true;

  const { error } = await supabaseClient
    .from("opportunities")
    .update({ likes: currentLikes + 1 })
    .eq("id", id);

  if (error) {
    console.error("Error actualizando likes:", error);
    button.disabled = false;
    return;
  }

  // Recargar la lista desde Supabase
  await loadOpportunities();
});

// Eventos de filtros y recarga manual
filterCountry.addEventListener("change", () => {
  populateFilterOptions(allOpportunities);
  renderFilteredOpportunities();
});

filterCity.addEventListener("change", renderFilteredOpportunities);
filterCategory.addEventListener("change", renderFilteredOpportunities);

clearFiltersBtn.addEventListener("click", () => {
  filterCountry.value = "";
  filterCity.value = "";
  filterCategory.value = "";
  populateFilterOptions(allOpportunities);
  renderFilteredOpportunities();
});

refreshBtn.addEventListener("click", loadOpportunities);

// Carga inicial
loadOpportunities();
