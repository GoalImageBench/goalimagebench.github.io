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

// Leaderboard. When a result is released, add progress and efficiency to its entry, both from 0 to 1 and averaged over the runs of each task and then over tasks.
// progress: the score at the end of the run. efficiency: the area under the progress curve from the start to the time
// limit, divided by the time limit. The last score holds from the end of the run to the limit.
const AGENTS = [
  { model: "GPT-6.3-Astra", effort: "high fast", harness: "Codex", logo: "openai", progress: 0.351649, efficiency: 0.207488 },
  { model: "GPT-6.3-Astra", effort: "high", harness: "Codex", logo: "openai", progress: 0.266159, efficiency: 0.134806 },
  { model: "Opus-5.6", effort: "high", harness: "Claude Code", logo: "claude", progress: 0.167144, efficiency: 0.094644 },
  { model: "DeepSeek-V4.1-Flash", effort: "high", harness: "DeepSeek Harness", logo: "deepseek", progress: 0.022559, efficiency: 0.010690 },
  { model: "Gemini-4-Neon", effort: "high", harness: "Antigravity CLI", logo: "gemini", progress: 0.004000, efficiency: 0.004915 },
];
const scored = AGENTS.filter(a => a.progress >= 0 && a.efficiency >= 0);
for (const a of scored) a.overall = (a.progress + a.efficiency) / 2;
const METRICS = {
  overall: { name: "Overall", text: "The average of how far and how fast." },
  progress: { name: "Final progress", text: "How far: the score when the run ends." },
  efficiency: { name: "Efficiency", text: "How fast: the share of the chart under the curve. Early progress counts for more." },
};
const show = v => v.toFixed(2);
const ranks = document.getElementById("ranks");
ranks.classList.toggle("unranked", !scored.length);
const rows = AGENTS.map(a => {
  const li = document.createElement("li"), done = scored.includes(a);
  li.innerHTML = `<b class="place"></b><div class="who"><img src="img/models/${a.logo}.svg" width="26" height="26" alt=""><b>${a.model}</b> <span class="effort">(${a.effort})</span><span class="with">+ ${a.harness}</span></div><div class="track"><i></i></div><b class="value">${done ? "" : "Pending"}</b>${done ? '<span class="rest"></span>' : ""}`;
  li.classList.toggle("pending", !done);
  ranks.append(li);
  return { a, li, done };
});
function rank(key) {
  const m = METRICS[key];
  document.getElementById("meaning").textContent = m.text;
  document.getElementById("curve").dataset.show = key;
  document.querySelectorAll("[data-metric]").forEach(b => b.setAttribute("aria-pressed", b.dataset.metric === key));
  const from = rows.map(r => r.li.getBoundingClientRect().top);
  // Agents without a result keep their listed order below the ranked ones.
  [...rows].sort((x, y) => y.done - x.done || (x.done ? y.a[key] - x.a[key] : 0)).forEach((r, i) => {
    ranks.append(r.li);
    if (!r.done) return;
    r.li.querySelector(".place").textContent = i + 1;
    r.li.querySelector(".track i").style.width = r.a[key] * 100 + "%";
    r.li.querySelector(".value").textContent = show(r.a[key]);
    r.li.querySelector(".rest").innerHTML = Object.keys(METRICS).filter(k => k !== key).map(k => `<span>${METRICS[k].name} <b>${show(r.a[k])}</b></span>`).join("");
  });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  rows.forEach((r, i) => {
    const d = from[i] - r.li.getBoundingClientRect().top;
    if (d) r.li.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(.2,.7,.2,1)" });
  });
}
document.querySelectorAll("[data-metric]").forEach(b => b.addEventListener("click", () => rank(b.dataset.metric)));
rank("overall");
