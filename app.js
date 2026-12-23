const $ = id => document.getElementById(id);
let installEvent;
const today = new Date();
$("date").value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault(); installEvent = event; $("install").hidden = false;
});
$("install").addEventListener("click", async () => {
  if (!installEvent) return;
  installEvent.prompt(); await installEvent.userChoice; installEvent = null; $("install").hidden = true;
});

$("routeForm").addEventListener("submit", event => {
  event.preventDefault();
  const modes = [...document.querySelectorAll('input[name="mode"]:checked')].map(x => x.value);
  const start = $("start").value.trim(), destination = $("destination").value.trim();
  if (!modes.length) { alert("Bitte wähle mindestens eine Reiseart aus."); return; }
  const ticket = $("ticket").value;
  const transitSelected = modes.some(m => ["Bus","Bahn","Zug"].includes(m));
  $("results").hidden = false;
  $("results").innerHTML = `
    <h3>Deine Suche ist bereit</h3>
    <p><strong>${escapeHtml(start)}</strong> → <strong>${escapeHtml(destination)}</strong></p>
    <div>${modes.map(m=>`<span class="tag">${m}</span>`).join("")}</div>
    <p>Priorität: <strong>${escapeHtml($("priority").value)}</strong> · ${$("date").value} um ${$("time").value} · ${$("people").value} Person(en)</p>
    <p>Ticketangabe: <strong>${escapeHtml(ticket)}</strong>${$("bahncard").value!=="Nein" ? " · BahnCard "+$("bahncard").value : ""}</p>
    <p>${transitSelected ? "Für Bus und Bahn werden in der nächsten Ausbaustufe echte Fahrplandaten und passende Ticketanbieter angebunden." : "Du hast keine öffentlichen Verkehrsmittel ausgewählt – deshalb werden hier auch keine ÖPNV-Tickets angezeigt."}</p>
    <p><strong>Wichtig:</strong> Es werden noch keine echten Verbindungen berechnet. Die Demo speichert deine Suche nur lokal auf diesem Gerät.</p>`;
  localStorage.setItem("goway-last-search", JSON.stringify({start,destination,modes,priority:$("priority").value,ticket}));
  $("results").scrollIntoView({behavior:"smooth",block:"start"});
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
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
showSaved();
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
