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

// Leaderboard. The scores come from results.js.
const METRICS = {
  overall: { name: "Overall", text: "The average of how far and how fast." },
  progress: { name: "Final progress", text: "How far: the score when the run ends." },
  efficiency: { name: "Efficiency", text: "How fast: the share of the chart under the curve." },
};
const levelsIn = level => Object.keys(TASK_COUNT).filter(l => TASK_COUNT[l] && (level === "all" || l === level));
const countOf = level => levelsIn(level).reduce((n, l) => n + TASK_COUNT[l], 0);
// An agent has a score for a level, or for all of them, once every task in it has a result.
function scoresOf(agent, level) {
  const from = levelsIn(level);
  if (!from.length || !from.every(l => agent.results[l])) return null;
  const mean = i => from.reduce((sum, l) => sum + agent.results[l][i] * TASK_COUNT[l], 0) / countOf(level);
  const progress = mean(0), efficiency = mean(1);
  return { progress, efficiency, overall: (progress + efficiency) / 2 };
}
const show = v => v.toFixed(2);
const ranks = document.getElementById("ranks");
const rows = AGENTS.map(a => {
  const li = document.createElement("li");
  li.innerHTML = `<b class="place"></b><div class="who"><img src="img/models/${a.logo}.svg" width="26" height="26" alt=""><b>${a.model}</b> <span class="effort">(${a.effort})</span><span class="with">+ ${a.harness}</span></div><div class="track"><i></i></div><b class="value"></b><span class="rest"></span>`;
  ranks.append(li);
  return { a, li };
});
let metric = "overall", level = "2";
function rank() {
  const m = METRICS[metric], tasks = countOf(level);
  document.getElementById("meaning").textContent = m.text;
  document.getElementById("curve").dataset.show = metric;
  document.querySelectorAll("[data-metric]").forEach(b => b.setAttribute("aria-pressed", b.dataset.metric === metric));
  document.querySelector(".inner").style.setProperty("--at", Object.keys(METRICS).indexOf(metric));
  ranks.hidden = document.getElementById("basis").hidden = !tasks;
  document.getElementById("vacant").hidden = !!tasks;
  if (!tasks) return;
  const number = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][tasks] ?? tasks;
  const note = levelsIn(level).includes("1") ? " Easy results include four runs over the 18 s script budget." : "";
  document.querySelector("#basis span").textContent = `Scores average two runs per agent on each of the ${number} ${level === "all" ? "" : `${LEVELS[level].toLowerCase()} `}tasks.${note}`;
  const from = rows.map(r => r.li.getBoundingClientRect().top);
  for (const r of rows) r.scores = scoresOf(r.a, level);
  ranks.classList.toggle("unranked", !rows.some(r => r.scores));
  // Agents without a result keep their listed order below the ranked ones.
  [...rows].sort((x, y) => !!y.scores - !!x.scores || (x.scores ? y.scores[metric] - x.scores[metric] : 0)).forEach(({ li, scores }, i) => {
    ranks.append(li);
    li.classList.toggle("pending", !scores);
    li.querySelector(".place").textContent = scores ? i + 1 : "";
    li.querySelector(".track i").style.width = (scores ? scores[metric] * 100 : 0) + "%";
    li.querySelector(".value").textContent = scores ? show(scores[metric]) : "Pending";
    li.querySelector(".rest").innerHTML = scores ? Object.keys(METRICS).filter(k => k !== metric).map(k => `<span>${METRICS[k].name}: <b>${show(scores[k])}</b></span>`).join("") : "";
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  rows.forEach((r, i) => {
    const d = from[i] && from[i] - r.li.getBoundingClientRect().top; // 0 when the list was hidden
    if (d) r.li.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.7,.2,1)" });
  });
}
document.querySelectorAll("[data-metric]").forEach(b => b.addEventListener("click", () => { metric = b.dataset.metric; rank(); }));
levelButtons(document.getElementById("rank-levels"), key => { level = key; rank(); })("2");
