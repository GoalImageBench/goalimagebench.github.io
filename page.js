for (const button of document.querySelectorAll("[data-copy]")) button.addEventListener("click", async () => {
  const code = document.getElementById(button.dataset.copy);
  try {
    await navigator.clipboard.writeText(code.textContent);
    button.textContent = "Copied";
  } catch {
    getSelection().selectAllChildren(code);
    button.textContent = "Selected";
  }
  setTimeout(() => (button.textContent = "Copy"), 1600);
});

// Leaderboard. Put released results in RESULTS as { name, progress, minutes }, both averaged over tasks.
const RESULTS = [];
const agents = RESULTS.map(a => ({ ...a, speed: a.progress / a.minutes }));
const fastest = Math.max(...agents.map(a => a.speed));
// Provisional: geometric mean of final progress and efficiency relative to the fastest agent.
for (const a of agents) a.overall = Math.sqrt(a.progress * (a.speed / fastest));
const METRICS = {
  overall: { name: "Overall", text: "Final progress and efficiency combined. An agent has to do well on both to rank high.", top: 1, show: v => v.toFixed(2) },
  progress: { name: "Final progress", text: "How much of the goal is achieved when the run ends, from 0 to 1.", top: 1, show: v => v.toFixed(2) },
  speed: { name: "Efficiency", text: "Progress gained per minute of waiting.", top: fastest, show: v => v.toFixed(3) + "<small>/min</small>" },
};
const ranks = document.getElementById("ranks");
if (!agents.length) ranks.innerHTML = '<li class="none"><b class="place"></b><span class="who">Astra High</span><div class="track"><i></i></div><p>No results yet. Scores will appear with the first task release.</p></li>';
const rows = agents.map(a => {
  const li = document.createElement("li");
  li.innerHTML = `<b class="place"></b><span class="who">${a.name}</span><div class="track"><i></i></div><b class="value"></b><span class="rest"></span>`;
  ranks.append(li);
  return { a, li };
});
function rank(key) {
  const m = METRICS[key];
  document.getElementById("meaning").textContent = m.text;
  document.querySelectorAll("[data-metric]").forEach(b => b.setAttribute("aria-pressed", b.dataset.metric === key));
  const from = rows.map(r => r.li.getBoundingClientRect().top);
  [...rows].sort((x, y) => y.a[key] - x.a[key]).forEach((r, i) => {
    ranks.append(r.li);
    r.li.querySelector(".place").textContent = i + 1;
    r.li.querySelector(".track i").style.width = (r.a[key] / m.top) * 100 + "%";
    r.li.querySelector(".value").innerHTML = m.show(r.a[key]);
    r.li.querySelector(".rest").innerHTML = Object.keys(METRICS).filter(k => k !== key).map(k => `<span>${METRICS[k].name} <b>${METRICS[k].show(r.a[k])}</b></span>`).join("");
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  rows.forEach((r, i) => {
    const d = from[i] - r.li.getBoundingClientRect().top;
    if (d) r.li.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.7,.2,1)" });
  });
}
document.querySelectorAll("[data-metric]").forEach(b => b.addEventListener("click", () => rank(b.dataset.metric)));
rank("overall");
