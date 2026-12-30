// Results. The leaderboard and the panel of every task are computed from this file.
// RUNS: level > task slug (as in tasks.json) > agent > one entry per run: [progress, efficiency, seconds].
// progress: the score at the end of the run, from 0 to 1. efficiency: the area under the progress curve from the start to
// the time limit, divided by the time limit. The last score holds from the end of the run to the limit.
// seconds: only for a run that ends at QUALIFY or above. The time at which it reached QUALIFY for good.
const QUALIFY = 0.95; // progress a run needs to enter the speedrun
const AGENTS = [
  { id: "astra-high-fast", model: "GPT-6.3-Astra", effort: "high fast", harness: "Codex", logo: "openai" },
  { id: "astra-high", model: "GPT-6.3-Astra", effort: "high", harness: "Codex", logo: "openai" },
  { id: "opus-high", model: "Opus-5.6", effort: "high", harness: "Claude Code", logo: "claude" },
  { id: "fable-high", model: "Fable-5.2", effort: "high", harness: "Claude Code", logo: "claude" },
  { id: "deepseek-flash-high", model: "DeepSeek-V4.1-Flash", effort: "high", harness: "DeepSeek Harness", logo: "deepseek" },
  { id: "gemini-neon-high", model: "Gemini-4-Neon", effort: "high", harness: "Antigravity CLI", logo: "gemini" },
];
const RUNS = {
  2: {
    "tengwang-pavilion": {
      "astra-high-fast": [[0.56, 0.39583], [1, 0.490356, 822.43]],
      "astra-high": [[0.22, 0.143246], [0.35, 0.229762]],
      "opus-high": [[0.03, 0.045229], [0.32, 0.219304]],
      "fable-high": [[0, 0], [0, 0]],
      "deepseek-flash-high": [[0, 0], [0, 0]],
      "gemini-neon-high": [[0, 0], [0, 0]],
    },
    "watch-assembly": {
      "astra-high-fast": [[0, 0.007823], [0.16, 0.079952]],
      "astra-high": [[0.34, 0.082918], [0.13, 0.084576]],
      "opus-high": [[0.02, 0.029533], [0.02, 0.023878]],
      "fable-high": [[0, 0], [0, 0]],
      "deepseek-flash-high": [[0, 0], [0, 0]],
      "gemini-neon-high": [[0, 0], [0, 0]],
    },
    "study-desk": {
      "astra-high-fast": [[0.33, 0.165436], [0.144043, 0.100136]],
      "astra-high": [[0.216689, 0.119935], [0.291081, 0.175253]],
      "opus-high": [[0.231296, 0.145468], [0.08778, 0.075208]],
      "fable-high": [[0.11, 0.08231], [0.21, 0.112999]],
      "deepseek-flash-high": [[0.125593, 0.033051], [0.1, 0.040108]],
      "gemini-neon-high": [[0.04, 0.038848], [0, 0.010297]],
    },
    "marble-run": {
      "astra-high-fast": [[0.360942, 0.147603], [0.086502, 0.134568]],
      "astra-high": [[0.235916, 0.166284], [0.1279, 0.068752]],
      "opus-high": [[0.197517, 0.094038], [0.34818, 0.134184]],
      "fable-high": [[0, 0], [0.002034, 0.001017]],
      "deepseek-flash-high": [[0, 0], [0, 0]],
      "gemini-neon-high": [[0, 0], [0, 0]],
    },
    "spice-caddy": {
      "astra-high-fast": [[0.541667, 0.327694], [0.333333, 0.225485]],
      "astra-high": [[0.291667, 0.101991], [0.458333, 0.175344]],
      "opus-high": [[0.166667, 0.054741], [0.25, 0.124858]],
      "fable-high": [[0.25, 0.174691], [0.083333, 0.027941]],
      "deepseek-flash-high": [[0, 0.028284], [0, 0.005457]],
      "gemini-neon-high": [[0, 0], [0, 0]],
    },
  },
  1: {},
};

const average = list => list.reduce((sum, v) => sum + v, 0) / list.length;
const runsOn = slug => Object.values(RUNS).find(tasks => tasks[slug])?.[slug] ?? {};
// The mean score of an agent on one task, or null without a run.
function taskScores(agent, slug) {
  const runs = runsOn(slug)[agent.id];
  if (!runs?.length) return null;
  const progress = average(runs.map(r => r[0])), efficiency = average(runs.map(r => r[1]));
  return { progress, efficiency, overall: (progress + efficiency) / 2 };
}
// Tasks behind the results of each level, and the mean of every agent over them.
const TASK_COUNT = Object.fromEntries(Object.entries(RUNS).map(([level, tasks]) => [level, Object.keys(tasks).length]));
for (const agent of AGENTS) {
  agent.results = {};
  for (const [level, tasks] of Object.entries(RUNS)) {
    const scores = Object.keys(tasks).map(slug => taskScores(agent, slug));
    if (scores.length && scores.every(Boolean)) agent.results[level] = [average(scores.map(s => s.progress)), average(scores.map(s => s.efficiency))];
  }
}
