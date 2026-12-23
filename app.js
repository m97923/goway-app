
const API = "https://api.transitous.org/api";
const ROUTING = "https://routing.openstreetmap.de";

const $ = (id) => document.getElementById(id);

function message(text) {
  const el = $("message") || $("status") || $("result");
  if (el) el.textContent = text;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

async function geocode(place) {
  const url = `${API}/v1/geocode?text=${encodeURIComponent(place)}&lang=de`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Ort konnte nicht gesucht werden.");
  const data = await response.json();
  const item = data.features?.[0];
  if (!item) throw new Error(`Ort nicht gefunden: ${place}`);
  const [lon, lat] = item.geometry.coordinates;
  return { lat, lon, name: item.properties?.name || place };
}

function duration(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} Minuten`;
  return `${Math.floor(minutes / 60)} Std. ${minutes % 60} Min.`;
}

async function roadRoute(start, end, mode) {
  const profiles = {
    "Auto": { path: "routed-car", profile: "driving" },
    "Fahrrad": { path: "routed-bike", profile: "driving" },
    "Zu Fuß": { path: "routed-foot", profile: "driving" },
    "E-Scooter": { path: "routed-bike", profile: "driving" }
  };

  const config = profiles[mode];
  const url = `${ROUTING}/${config.path}/route/v1/${config.profile}/${start.lon},${start.lat};${end.lon},${end.lat}?overview=false&steps=true`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`${mode}: Route nicht verfügbar.`);
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes?.length) {
    throw new Error(`${mode}: Keine Route gefunden.`);
  }

  const route = data.routes[0];
  const distance = (route.distance / 1000).toFixed(1);
  return {
    mode,
    summary: `${mode}: ${distance} km, etwa ${duration(route.duration)}`,
    details: route.legs?.flatMap(leg =>
      (leg.steps || []).map(step => step.name
        ? `${step.name} (${(step.distance / 1000).toFixed(1)} km)`
        : `${step.maneuver?.type || "Weiterfahren"}`)
    ).slice(0, 12) || [],
    warning: mode === "E-Scooter"
      ? "Hinweis: Fahrrad-Routen-Näherung. Keine Garantie, dass die Strecke für E-Scooter erlaubt ist."
      : ""
  };
}

async function transitRoute(start, end) {
  const url = `${API}/v6/plan?fromPlace=${start.lat},${start.lon}&toPlace=${end.lat},${end.lon}&numItineraries=4`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("Bus- und Bahnsuche ist gerade nicht erreichbar.");
  const data = await response.json();
  const itineraries = data.plan?.itineraries || [];
  if (!itineraries.length) throw new Error("Keine Bus- oder Bahnverbindung gefunden.");

  return itineraries.map((trip, index) => {
    const legs = (trip.legs || []).map(leg => {
      const from = leg.from?.name || "Start";
      const to = leg.to?.name || "Ziel";
      const line = leg.routeShortName || leg.route || leg.mode || "Verbindung";
      return `${from} → ${to} (${line})`;
    });
    return {
      mode: `Bus/Bahn Verbindung ${index + 1}`,
      summary: `Dauer: ${duration(trip.duration)}`,
      details: legs,
      warning: ""
    };
  });
}

function displayResults(results) {
  const target = $("results") || $("result") || $("output");
  if (!target) {
    message(results.map(r => `${r.mode}: ${r.summary}`).join("\n"));
    return;
  }

  target.innerHTML = results.map(result => `
    <section class="route-result">
      <h3>${escapeHTML(result.mode)}</h3>
      <p>${escapeHTML(result.summary)}</p>
      ${result.warning ? `<p>${escapeHTML(result.warning)}</p>` : ""}
      <ol>${result.details.map(step => `<li>${escapeHTML(step)}</li>`).join("")}</ol>
    </section>
  `).join("");
}

async function searchGoWay() {
  const startText = $("start")?.value?.trim();
  const endText = $("destination")?.value?.trim()
    || $("end")?.value?.trim();

  if (!startText || !endText) {
    message("Bitte Start und Ziel eingeben.");
    return;
  }

  const selected = [...document.querySelectorAll(
    'input[type="checkbox"]:checked'
  )].map(input => input.value || input.id || input.dataset.mode || "");

  const modes = selected.map(value => {
    const v = value.toLowerCase();
    if (v.includes("bus")) return "Bus";
    if (v.includes("bahn") || v.includes("zug")) return "Bahn";
    if (v.includes("auto")) return "Auto";
    if (v.includes("fahrrad") || v.includes("bike")) return "Fahrrad";
    if (v.includes("fuß") || v.includes("fuss") || v.includes("walk")) return "Zu Fuß";
    if (v.includes("scooter")) return "E-Scooter";
    return "";
  }).filter(Boolean);

  if (!modes.length) {
    message("Bitte mindestens eine Reiseart auswählen.");
    return;
  }

  message("GoWay sucht deine Routen …");

  try {
    const [start, end] = await Promise.all([
      geocode(startText),
      geocode(endText)
    ]);

    const results = [];
    const roadModes = [...new Set(modes.filter(m =>
      ["Auto", "Fahrrad", "Zu Fuß", "E-Scooter"].includes(m)
    ))];

    for (const mode of roadModes) {
      try {
        results.push(await roadRoute(start, end, mode));
      } catch (error) {
        results.push({
          mode,
          summary: error.message,
          details: [],
          warning: ""
        });
      }
    }

    if (modes.includes("Bus") || modes.includes("Bahn")) {
      try {
        results.push(...await transitRoute(start, end));
      } catch (error) {
        results.push({
          mode: "Bus/Bahn",
          summary: error.message,
          details: [],
          warning: ""
        });
      }
    }

    displayResults(results);
    message("Suche abgeschlossen.");
  } catch (error) {
    message(error.message || "Bei der Suche ist ein Fehler aufgetreten.");
  }
}

const searchButton = $("searchButton") || $("searchBtn") || $("search");
if (searchButton) {
  searchButton.addEventListener("click", searchGoWay);
}

const form = $("routeForm") || $("searchForm");
if (form) {
  form.addEventListener("submit", event => {
    event.preventDefault();
    searchGoWay();
  });
}
