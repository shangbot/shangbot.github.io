// Country tracker for scratch.html
// Luke's countries (from the "been" list in his travel app)
const LUKE = [
  // Africa
  "Kenya", "South Africa", "Tanzania",
  // Asia
  "Cambodia", "China", "Hong Kong", "Indonesia", "Israel", "Japan", "Jordan",
  "Kyrgyzstan", "Laos", "Malaysia", "Maldives", "Nepal", "Palestine",
  "Philippines", "Singapore", "South Korea", "Taiwan", "Thailand", "Turkey",
  "United Arab Emirates", "Uzbekistan", "Vietnam",
  // Europe
  "Bulgaria", "Croatia", "France", "Greece", "Hungary", "Italy", "Monaco",
  "Montenegro", "Romania", "Serbia", "Spain", "Switzerland", "United Kingdom",
  "Vatican",
  // North America
  "Bahamas", "British Virgin Is.", "Canada", "Cayman Is.", "Costa Rica",
  "Guatemala", "Mexico", "Turks and Caicos Is.", "United States of America",
  "U.S. Virgin Is.",
  // Oceania
  "Australia", "Fr. Polynesia", "New Zealand",
  // South America
  "Chile", "Peru"
];

const COLORS = {
  luke: "#2a6f97",
  you: "#e76f51",
  both: "#6a4c93",
  none: "#e4dccd"
};

const STORAGE_KEY = "lukeTrackerVisited";
const lukeSet = new Set(LUKE);
let youSet = new Set(loadYou());

function loadYou() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch (e) { return []; }
}
function saveYou() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...youSet])); }
  catch (e) { /* storage blocked, keep in memory */ }
}

// ---------- Map setup ----------
const world = topojson.feature(WORLD, WORLD.objects.countries);
const features = world.features.filter(f => f.properties.name !== "Antarctica");
const allNames = features.map(f => f.properties.name).sort();

const svg = d3.select("#map");
const W = 960, H = 500;
svg.attr("viewBox", `0 0 ${W} ${H}`);

const projection = d3.geoNaturalEarth1().fitSize([W, H], { type: "FeatureCollection", features });
const path = d3.geoPath(projection);
const g = svg.append("g");

g.append("path")
  .attr("d", path({ type: "Sphere" }))
  .attr("class", "ocean");

// country shapes
const shapes = g.selectAll("path.country")
  .data(features)
  .join("path")
  .attr("class", "country")
  .attr("d", path);

// tiny places (Monaco, Singapore, islands) get a dot so they can be clicked
const tiny = features.filter(f => path.area(f) < 6);
const dots = g.selectAll("circle.dot")
  .data(tiny)
  .join("circle")
  .attr("class", "dot")
  .attr("r", 3.2)
  .attr("cx", f => path.centroid(f)[0])
  .attr("cy", f => path.centroid(f)[1]);

// zoom and pan
const zoom = d3.zoom()
  .scaleExtent([1, 10])
  .translateExtent([[0, 0], [W, H]])
  .on("zoom", e => {
    g.attr("transform", e.transform);
    dots.attr("r", 3.2 / Math.sqrt(e.transform.k));
  });
svg.call(zoom);
document.getElementById("zoomIn").onclick = () => svg.transition().call(zoom.scaleBy, 1.6);
document.getElementById("zoomOut").onclick = () => svg.transition().call(zoom.scaleBy, 1 / 1.6);
document.getElementById("zoomReset").onclick = () => svg.transition().call(zoom.transform, d3.zoomIdentity);

// ---------- Interaction ----------
const tooltip = document.getElementById("tooltip");

function status(name) {
  const showL = document.getElementById("showLuke").checked;
  const showY = document.getElementById("showYou").checked;
  const l = showL && lukeSet.has(name);
  const y = showY && youSet.has(name);
  return l && y ? "both" : l ? "luke" : y ? "you" : "none";
}

function toggle(name) {
  if (youSet.has(name)) youSet.delete(name);
  else youSet.add(name);
  saveYou();
  paint();
}

[shapes, dots].forEach(sel => {
  sel.on("click", (e, f) => toggle(f.properties.name))
    .on("mousemove", (e, f) => {
      const n = f.properties.name;
      const box = document.querySelector(".map-wrap").getBoundingClientRect();
      tooltip.innerHTML = `<strong>${n}</strong><br>` +
        `Luke: ${lukeSet.has(n) ? "✓ been" : "not yet"}<br>` +
        `You: ${youSet.has(n) ? "✓ been" : "not yet"}`;
      tooltip.style.left = (e.clientX - box.left + 14) + "px";
      tooltip.style.top = (e.clientY - box.top + 14) + "px";
      tooltip.style.opacity = 1;
    })
    .on("mouseleave", () => { tooltip.style.opacity = 0; });
});

document.getElementById("showLuke").onchange = paint;
document.getElementById("showYou").onchange = paint;

// search box to add by name
const datalist = document.getElementById("countryList");
datalist.innerHTML = allNames.map(n => `<option value="${n}">`).join("");
function addFromSearch() {
  const box = document.getElementById("searchBox");
  const typed = box.value.trim().toLowerCase();
  const match = allNames.find(n => n.toLowerCase() === typed) ||
                allNames.find(n => n.toLowerCase().startsWith(typed));
  if (match && typed) {
    youSet.add(match);
    saveYou();
    paint();
    box.value = "";
  }
}
document.getElementById("addBtn").onclick = addFromSearch;
document.getElementById("searchBox").addEventListener("keydown", e => {
  if (e.key === "Enter") addFromSearch();
});

document.getElementById("clearBtn").onclick = () => {
  if (youSet.size && confirm("Clear all of your countries?")) {
    youSet.clear();
    saveYou();
    paint();
  }
};

// ---------- Draw everything ----------
function paint() {
  shapes.attr("fill", f => COLORS[status(f.properties.name)]);
  dots.attr("fill", f => {
    const s = status(f.properties.name);
    return s === "none" ? "#b9ad99" : COLORS[s];
  });

  const both = [...youSet].filter(n => lukeSet.has(n)).length;
  document.getElementById("sLuke").textContent = lukeSet.size;
  document.getElementById("sYou").textContent = youSet.size;
  document.getElementById("sBoth").textContent = both;
  document.getElementById("sPct").textContent =
    Math.round((youSet.size / allNames.length) * 100) + "%";
  document.getElementById("heroCount").textContent = lukeSet.size;

  // continent bars
  const conts = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];
  document.getElementById("continentBars").innerHTML = conts.map(c => {
    const total = allNames.filter(n => CONTINENTS[n] === c).length;
    const you = [...youSet].filter(n => CONTINENTS[n] === c).length;
    const luke = LUKE.filter(n => CONTINENTS[n] === c).length;
    return `<div class="bar-row">
      <span class="bar-name">${c}</span>
      <div class="bar"><div class="fill" style="width:${(you / total) * 100}%"></div>
        <div class="luke-mark" style="left:${(luke / total) * 100}%"
             title="Luke: ${luke}"></div></div>
      <span class="bar-num">${you} / ${total}</span>
    </div>`;
  }).join("");

  const list = [...youSet].sort();
  document.getElementById("youList").innerHTML = list.length
    ? list.map(n => `<span class="chip">${n}</span>`).join("")
    : "Nothing yet. Click a country on the map to start.";
}

paint();
