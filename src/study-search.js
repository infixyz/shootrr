const input = document.querySelector("#study-search");
const status = document.querySelector("#search-status");
const guides = Array.from(document.querySelectorAll("#guide-tiles .tile"), tile => ({
  tile,
  title: tile.querySelector("h2").textContent.normalize().toLowerCase(),
}));

function filterGuides() {
  const words = input.value.trim().normalize().toLowerCase().split(/\s+/).filter(Boolean);
  let count = 0;
  for (const { tile, title } of guides) {
    tile.hidden = !words.every(word => title.includes(word));
    if (!tile.hidden) count++;
  }
  status.textContent = words.length === 0 ? ""
    : count === 0 ? "No matching guide titles."
    : count === 1 ? "1 guide" : count + " guides";
}

input.addEventListener("input", filterGuides);
filterGuides();
