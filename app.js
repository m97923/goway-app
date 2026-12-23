const $ = id => document.getElementById(id);
const API = "https://api.transitous.org/api";
let installEvent;
const geocodeCache = new Map();
const suggestionTimers = {};

const today = new Date();
$("date").value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installEvent = event;
  $("install").hidden = false;
});
$("install").addEventListener("click", async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  $("install").hidden = true;
});

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}

function localDateTime(date, time) {
  // Date constructed in the device's local time zone; API receives ISO date-time.
  return new Date(`${date}T${time}:00`).toISOString();
}

function formatTime(value) {
  if (!value) return "Zeit unbekannt";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Zeit unbekannt";
  return new Intl.DateTimeFormat("de-DE", {hour:"2-digit", minute:"2-digit"}).format(d);
}

function formatDuration(seconds) {
  const mins = Math.max(0, Math.round((Number(seconds) || 0) / 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h} Std. ${m} Min.` : `${m} Min.`;
}

async function geocode(query) {
  const key = query.trim().toLocaleLowerCase("de");
  if (geocodeCache.has(key)) return geocodeCache.get(key);
  const url = new URL(`${API}/v1/geocode`);
  url.searchParams.set("text", query.trim());
  url.searchParams.set("language", "de");
  url.searchParams.set("type", "ADDRESS,PLACE,STOP");
  url.searchParams.set("numResults", "8");
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Ortssuche fehlgeschlagen (HTTP ${response.status}).`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Die Ortssuche hat eine unerwartete Antwort geliefert.");
  geocodeCache.set(key, data);
  return data;
}

function attachSuggestions(inputId, listId) {
  const input = $(inputId);
  input.addEventListener("input", () => {
    clearTimeout(suggestionTimers[inputId]);
    const query = input.value.trim();
    if (query.length < 3) return;
    suggestionTimers[inputId] = setTimeout(async () => {
      try {
        const matches = await geocode(query);
        const list = $(listId);
        list.replaceChildren();
        matches.forEach(match => {
          const option = document.createElement("option");
          option.value = match.name || "";
          option.label = `${match.name || ""}${match.type === "STOP" ? " · Haltestelle" : match.type === "ADDRESS" ? " · Adresse" : ""}`;
          list.appendChild(option);
        });
      } catch (_) {
        // Suggestions are optional; the full search will show a helpful error if needed.
      }
    }, 450);
  });
}
attachSuggestions("start", "startSuggestions");
attachSuggestions("destination", "destinationSuggestions");
document.querySelectorAll('input[name="mode"]').forEach(input => {
  input.addEventListener("change", () => {
    $("scooterTypeLabel").hidden = !document.querySelector('input[name="mode"][value="E-Scooter"]').checked;
  });
});

function selectedPlace(matches, typedText) {
  if (!matches.length) return null;
  const exact = matches.find(m => (m.name || "").toLocaleLowerCase("de") === typedText.trim().toLocaleLowerCase("de"));
  return exact || matches[0];
}

function modeLabel(mode) {
  const names = {
    WALK:"Zu Fuß", FOOT:"Zu Fuß", BUS:"Bus", COACH:"Fernbus", TRAM:"Straßenbahn",
    SUBWAY:"U-Bahn", SUBURBAN:"S-Bahn", RAIL:"Zug", REGIONAL_RAIL:"Regionalbahn",
    REGIONAL_FAST_RAIL:"Regional-Express", HIGHSPEED_RAIL:"ICE / Hochgeschwindigkeitszug",
    LONG_DISTANCE:"Fernzug", NIGHT_RAIL:"Nachtzug", FERRY:"Fähre",
    FUNICULAR:"Standseilbahn", AERIAL_LIFT:"Seilbahn"
  };
  return names[mode] || mode || "Verkehrsmittel";
}

function renderLeg(leg) {
  const mode = modeLabel(leg.mode);
  const from = leg.from?.name || "Start";
  const to = leg.to?.name || "Ziel";
  const isTransit = !["WALK","FOOT","BIKE","CAR"].includes(leg.mode);
  const service = leg.displayName || leg.routeShortName || "";
  const direction = leg.headsign ? `Richtung ${leg.headsign}` : "";
  const operator = leg.agencyName || "";
  const details = [service, direction, operator].filter(Boolean).join(" · ");
  return `<li class="journey-leg">
    <strong>${escapeHtml(mode)}${details ? " · " + escapeHtml(details) : ""}</strong>
    <div>${escapeHtml(formatTime(leg.startTime))} · ${escapeHtml(from)}</div>
    <div>${escapeHtml(formatTime(leg.endTime))} · ${escapeHtml(to)}</div>
    ${isTransit && leg.realTime === true ? '<small>Realtime-Information ist vorhanden</small>' : ""}
  </li>`;
}

function renderItinerary(item, index) {
  const legs = Array.isArray(item.legs) ? item.legs : [];
  const start = formatTime(item.startTime);
  const end = formatTime(item.endTime);
  const duration = formatDuration(item.duration);
  const transfers = Number(item.transfers ?? 0);
  return `<article class="journey-option">
    <h3>Verbindung ${index + 1}</h3>
    <p><strong>${escapeHtml(start)} – ${escapeHtml(end)}</strong> · ${escapeHtml(duration)} · ${transfers} Umstieg(e)</p>
    <ol>${legs.map(renderLeg).join("")}</ol>
  </article>`;
}

function buildTransitModes(selected) {
  const modes = new Set();
  if (selected.includes("Bus")) ["BUS","COACH"].forEach(x => modes.add(x));
  if (selected.includes("Bahn")) ["TRAM","SUBWAY","SUBURBAN","REGIONAL_RAIL","REGIONAL_FAST_RAIL","FUNICULAR"].forEach(x => modes.add(x));
  if (selected.includes("Zug")) ["RAIL","HIGHSPEED_RAIL","LONG_DISTANCE","NIGHT_RAIL","REGIONAL_RAIL","REGIONAL_FAST_RAIL"].forEach(x => modes.add(x));
  return [...modes];
}

function showMessage(html) {
  $("results").hidden = false;
  $("results").innerHTML = html;
  $("results").scrollIntoView({behavior:"smooth", block:"start"});
}

function ticketAdvice(selected, ticketStatus) {
  if (ticketStatus !== "Noch kein Ticket") {
    return `<section class="ticket-advice"><h3>Dein vorhandenes Ticket</h3>
      <p>Du hast angegeben: <strong>${escapeHtml(ticketStatus)}</strong>. Prüfe vor der Fahrt, ob es für die gesamte Strecke, die gewählte Zugart und alle Personen gilt. GoWay kann die Gültigkeit noch nicht automatisch prüfen.</p></section>`;
  }
  const usesRail = selected.includes("Bahn") || selected.includes("Zug");
  const usesBus = selected.includes("Bus");
  let links = "";
  if (usesRail) links += `<li><a href="https://www.bahn.de/buchung" target="_blank" rel="noopener">Fahrkarten bei der Deutschen Bahn suchen</a></li>`;
  if (usesBus) links += `<li>Für den lokalen Bus: Kaufe das Ticket beim Verkehrsverbund oder Verkehrsunternehmen der gewählten Strecke. GoWay kann den zuständigen Anbieter noch nicht automatisch bestimmen.</li>`;
  if (!usesRail && !usesBus) return `<section class="ticket-advice"><h3>Kein ÖPNV-Ticket nötig</h3><p>Für die ausgewählten Verkehrsmittel zeigt GoWay derzeit keinen ÖPNV-Ticketkauf an.</p></section>`;
  return `<section class="ticket-advice"><h3>Du hast noch kein Ticket</h3>
    <p>Hier kannst du nach einem passenden Ticket suchen. Prüfe vor dem Kauf Strecke, Datum, Zugart und Gültigkeit.</p>
    <ul>${links}</ul>
    <p><a href="https://www.bahn.de/angebot/pendler/deutschland-ticket" target="_blank" rel="noopener">Informationen zum Deutschlandticket</a></p>
    <p><small>Der Kauf und die Bezahlung erfolgen ausschließlich auf der Website des jeweiligen Anbieters. GoWay kauft nichts automatisch.</small></p></section>`;
}


async function searchScooterRoute(from, to) {
  // OpenStreetMap-based bicycle routing is used as an approximation only.
  // It is not a legal/safety validation for e-scooters.
  const coords = `${from.lon},${from.lat};${to.lon},${to.lat}`;
  const url = `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Der Routenplaner antwortet gerade nicht (HTTP ${response.status}).`);
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes?.length) throw new Error("Für diese Strecke wurde keine passende Näherungsroute gefunden.");
  return data.routes[0];
}

function renderScooterResult(route, from, to, scooterType) {
  const km = (route.distance / 1000).toFixed(1).replace(".", ",");
  // Use a cautious planning estimate rather than presenting bicycle ETA as scooter ETA.
  const minutes = Math.round((route.distance / 1000) / 15 * 60);
  const time = minutes < 60 ? `${minutes} Min.` : `${Math.floor(minutes/60)} Std. ${minutes%60} Min.`;
  showMessage(`<h3>🛴 E-Scooter-Strecke gefunden</h3>
    <p><strong>${escapeHtml(from.name)}</strong> → <strong>${escapeHtml(to.name)}</strong></p>
    <article class="journey-option">
      <p><strong>Entfernung:</strong> ${km} km</p>
      <p><strong>Ungefähre Fahrzeit:</strong> ${time}</p>
      <p><strong>Auswahl:</strong> ${escapeHtml(scooterType)}</p>
    </article>
    <div id="scooterMap" class="scooter-map" role="region" aria-label="Karte der ungefähren Route"></div>
    <p><strong>Wichtig zur Route:</strong> Diese Strecke basiert auf einer Fahrrad-Routenberechnung und ist nur eine Orientierung. Sie prüft nicht automatisch, ob alle Wege für E-Scooter zugelassen oder sicher sind. Bitte beachte Verkehrszeichen und örtliche Regeln und prüfe den Weg vor Ort.</p>
    <p>Die Karte zeigt nur die ungefähre Strecke mit Start und Ziel. Sie zeigt keine verfügbaren Leih-Scooter, Anbieter-Standorte oder Mietpreise.</p>
    <p><small>Routenbasis: OpenStreetMap / routing.openstreetmap.de. Kartendarstellung: OpenStreetMap mit Leaflet. Die Fahrzeit ist eine grobe Schätzung, keine Live-Angabe.</small></p>`);
  const mapElement = $("scooterMap");
  if (mapElement && window.L && route.geometry?.coordinates?.length) {
    const points = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
    const map = L.map(mapElement).setView(points[0], 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    const line = L.polyline(points).addTo(map);
    L.marker(points[0]).addTo(map).bindPopup("Start");
    L.marker(points[points.length - 1]).addTo(map).bindPopup("Ziel");
    map.fitBounds(line.getBounds(), {padding:[20,20]});
    setTimeout(() => map.invalidateSize(), 100);
  } else {
    mapElement?.insertAdjacentHTML("beforeend", "<p>Karte konnte gerade nicht geladen werden. Die Streckenangaben stehen oben.</p>");
  }
}

$("routeForm").addEventListener("submit", async event => {
  event.preventDefault();
  const startText = $("start").value.trim();
  const destinationText = $("destination").value.trim();
  const selected = [...document.querySelectorAll('input[name="mode"]:checked')].map(x => x.value);
  const transitModes = buildTransitModes(selected);

  if (!selected.length) {
    alert("Bitte wähle mindestens eine Reiseart aus.");
    return;
  }
  if (!transitModes.length) {
    if (selected.length === 1 && selected.includes("E-Scooter")) {
      const button = $("routeForm").querySelector('button[type="submit"]');
      button.disabled = true;
      button.textContent = "E-Scooter-Route wird gesucht …";
      showMessage("<h3>Wir suchen eine E-Scooter-Strecke …</h3><p>GoWay sucht zuerst die beiden Orte und berechnet dann eine ungefähre Route.</p>");
      try {
        const [fromMatches, toMatches] = await Promise.all([geocode(startText), geocode(destinationText)]);
        const from = selectedPlace(fromMatches, startText);
        const to = selectedPlace(toMatches, destinationText);
        if (!from || !to) {
          showMessage("<h3>Ort nicht gefunden</h3><p>Bitte gib Start und Ziel genauer ein, zum Beispiel mit Stadt oder Straßenname.</p>");
          return;
        }
        const route = await searchScooterRoute(from, to);
        renderScooterResult(route, from, to, $("scooterType").value);
      } catch (error) {
        showMessage(`<h3>Die E-Scooter-Suche hat nicht geklappt</h3><p>${escapeHtml(error.message || "Unbekannter Fehler")}</p><p>Prüfe deine Internetverbindung und versuche es erneut.</p>`);
      } finally {
        button.disabled = false;
        button.innerHTML = 'Verbindungen suchen <span>→</span>';
      }
      return;
    }
    showMessage(`<h3>Diese Reiseart kommt als Nächstes</h3>
      <p>Die Verbindungssuche ist derzeit für Bus und Bahn verfügbar. Auto, Fahrrad und reine Fußwege können noch nicht als vollständige Route berechnet werden. Für eine eigenständige E-Scooter-Route wähle bitte nur E-Scooter aus. Eine Kombination mit Bus oder Bahn wird noch nicht als durchgehende Reise geplant.</p>`);
    return;
  }

  const button = $("routeForm").querySelector('button[type="submit"]');
  const oldText = button.textContent;
  button.disabled = true;
  button.textContent = "Suche läuft …";
  showMessage("<h3>Wir suchen Verbindungen …</h3><p>GoWay sucht passende Adressen, Haltestellen und Fahrten. Das kann einen Moment dauern.</p>");

  try {
    const [fromMatches, toMatches] = await Promise.all([geocode(startText), geocode(destinationText)]);
    const from = selectedPlace(fromMatches, startText);
    const to = selectedPlace(toMatches, destinationText);
    if (!from || !to) {
      showMessage(`<h3>Ort nicht gefunden</h3><p>Bitte prüfe Start und Ziel. Versuche es mit einem genaueren Haltestellennamen, einer Adresse oder einem Bahnhof.</p>`);
      return;
    }

    const query = new URLSearchParams();
    query.set("fromPlace", `${from.lat},${from.lon}`);
    query.set("toPlace", `${to.lat},${to.lon}`);
    query.set("time", localDateTime($("date").value, $("time").value || "12:30"));
    query.set("arriveBy", "false");
    query.set("timetableView", "true");
    query.set("searchWindow", "3600");
    query.set("numItineraries", "5");
    query.set("maxItineraries", "5");
    query.set("maxTransfers", "5");
    query.set("transitModes", transitModes.join(","));
    query.set("preTransitModes", "WALK");
    query.set("postTransitModes", "WALK");
    query.set("detailedLegs", "true");
    query.set("detailedTransfers", "true");
    query.set("realtimeMode", "REALTIME");
    query.set("language", "de");

    const response = await fetch(`${API}/v6/plan?${query.toString()}`);
    if (!response.ok) {
      throw new Error(`Die Fahrplanauskunft antwortet gerade nicht (HTTP ${response.status}). Bitte versuche es später erneut.`);
    }
    const result = await response.json();
    const itineraries = Array.isArray(result.itineraries) ? result.itineraries : [];
    const direct = Array.isArray(result.direct) ? result.direct : [];
    const all = [...itineraries, ...direct];

    if (!all.length) {
      showMessage(`<h3>Keine Verbindung gefunden</h3>
        <p>Für <strong>${escapeHtml(from.name)}</strong> nach <strong>${escapeHtml(to.name)}</strong> wurde mit den ausgewählten Verkehrsmitteln keine passende Verbindung gefunden.</p>
        <p>Versuche eine andere Uhrzeit oder prüfe die Schreibweise der Orte. Die Datenabdeckung kann regional unterschiedlich sein.</p>`);
      return;
    }

    const ticketText = $("ticket").value;
    const note = `Ticketangabe: ${escapeHtml(ticketText)} · ${escapeHtml($("people").value)} Person(en)${$("bahncard").value !== "Nein" ? " · BahnCard " + escapeHtml($("bahncard").value) : ""}. Diese Angaben werden noch nicht zur Preisberechnung verwendet.`;
    const priorityText = $("priority").value;
    showMessage(`<h3>Gefundene Verbindungen</h3>
      <p><strong>${escapeHtml(from.name)}</strong> → <strong>${escapeHtml(to.name)}</strong></p>
      <p>Sortierwunsch: ${escapeHtml(priorityText)}. Die API-Ergebnisse sind Fahrplanvorschläge; GoWay sortiert sie in dieser ersten Version noch nicht zuverlässig nach Ticketpreis oder Umweltwirkung.</p>
      ${all.slice(0, 5).map(renderItinerary).join("")}
      <p>${note}</p>
      ${selected.includes("E-Scooter") ? `<p><strong>E-Scooter:</strong> ${escapeHtml($("scooterType").value)} ausgewählt. Die Scooter-Strecke und verfügbare Leihfahrzeuge werden noch nicht in die Route eingerechnet.</p>` : ""}
      ${ticketAdvice(selected, ticketText)}
      <p><small>Fahrplandaten über Transitous. Echtzeitdaten werden nur angezeigt, wenn der jeweilige Datenanbieter sie liefert. Bitte wichtige Fahrten vor Abfahrt beim Verkehrsunternehmen prüfen.</small></p>`);

    localStorage.setItem("goway-last-search", JSON.stringify({
      start:startText, destination:destinationText, modes:selected,
      date:$("date").value, time:$("time").value, priority:priorityText, ticket:ticketText
    }));
  } catch (error) {
    showMessage(`<h3>Die Suche hat nicht geklappt</h3><p>${escapeHtml(error.message || "Unbekannter Fehler")}</p>
      <p>Prüfe deine Internetverbindung und versuche es erneut. Wenn es wieder passiert, können wir den Fehler gemeinsam untersuchen.</p>`);
  } finally {
    button.disabled = false;
    button.innerHTML = 'Verbindungen suchen <span>→</span>';
  }
});

$("savePlaces").addEventListener("click", () => {
  const start=$("start").value.trim(), destination=$("destination").value.trim();
  if(!start && !destination){alert("Trage zuerst einen Startpunkt oder ein Ziel ein.");return;}
  localStorage.setItem("goway-places",JSON.stringify({start,destination}));
  showSaved();
});
function showSaved(){
  const p=JSON.parse(localStorage.getItem("goway-places")||"{}");
  $("savedText").textContent = p.start||p.destination ? `Start: ${p.start||"–"} · Ziel: ${p.destination||"–"}` : "Noch keine gespeicherten Orte.";
}
showSaved();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
