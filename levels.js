// Difficulty levels, in the order the page lists them. The task wall and the leaderboard share them.
// Level 2: at the end of 2026, frontier models cannot reliably score above 0.5 on the task. Level 1: every other task.
const LEVELS = { 2: "Level 2", 1: "Level 1", all: "All levels" };

// Fills a group with one button per level and returns a function that selects a level.
function levelButtons(group, change) {
  const select = key => {
    for (const b of group.children) b.setAttribute("aria-pressed", b.dataset.level === key);
    change(key);
  };
  for (const key of ["2", "1", "all"]) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: LEVELS[key], onclick: () => select(key) });
    b.dataset.level = key;
    group.append(b);
  }
  return select;
}
