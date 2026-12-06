const input = document.querySelector("#study-search");
const tiles = document.querySelector(".tiles");
const results = document.querySelector("#search-results");
const status = document.querySelector("#search-status");
let index;

async function readGuide(tile) {
  const response = await fetch(tile.href);
  if (!response.ok) throw new Error("Guide unavailable");
  const guide = new DOMParser().parseFromString(await response.text(), "text/html");
  const title = tile.querySelector("h2").textContent;
  const summary = tile.querySelector("p").textContent;
  const entries = [{ label: title, href: tile.href, details: [summary] }];
  for (const chapter of guide.querySelectorAll(".chapter")) {
    const heading = chapter.querySelector("h2").textContent;
    const details = Array.from(chapter.querySelectorAll("li"), item =>
      Array.from(item.children, part => part.textContent).join(" — ")
    );
    entries.push({ label: title + " · " + heading, href: tile.href + "#" + chapter.id, details });
  }
  return entries;
}

async function search() {
  const query = input.value.trim().toLowerCase();
  results.replaceChildren();
  results.hidden = !query;
  tiles.hidden = Boolean(query);
  status.textContent = "";
  if (!query) return;
  index ??= Promise.all(Array.from(tiles.querySelectorAll(".tile"), readGuide))
    .then(guides => guides.flat())
    .catch(error => { index = undefined; throw error; });
  let entries;
  try {
    entries = await index;
  } catch {
    if (input.value.trim().toLowerCase() === query) {
      status.textContent = "Search could not load. Try again or browse the guides below.";
      tiles.hidden = false;
    }
    return;
  }
  if (input.value.trim().toLowerCase() !== query) return;
  results.replaceChildren();
  const words = query.split(/\s+/);
  for (const entry of entries) {
    const snippet = entry.details.find(detail => {
      const text = (entry.label + " " + detail).toLowerCase();
      return words.every(word => text.includes(word));
    });
    if (!snippet) continue;
    const row = document.createElement("li");
    const link = document.createElement("a");
    link.href = entry.href;
    link.textContent = entry.label;
    const description = document.createElement("p");
    description.textContent = snippet;
    row.append(link, description);
    results.append(row);
  }
  const count = results.childElementCount;
  status.textContent = count ? count + (count === 1 ? " result" : " results") : "No matches. Try another topic or keyword.";
}
input.addEventListener("input", search);
search();
