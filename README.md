# Goal Image Bench project page

This is the source of <https://goalimagebench.github.io/>. The benchmark itself is in [goal-image-bench](https://github.com/GoalImageBench/goal-image-bench).

It is a static site with no build step, and a push to `main` publishes it. Preview it from the repository root and open <http://127.0.0.1:8123/>.

```bash
python3 -m http.server 8123 --bind 127.0.0.1
```

- **Tasks:** add an entry at the end of `tasks.json` and set its `level` to 1 or 2. `compare` is the index of the goal image that shares the view of the initial scene (0 if omitted). That goal gets the divider. The page shows tasks in that order. Its pictures load when a visitor opens the task.
- **Levels:** `levels.js` holds the names, order and definitions of the levels (the definitions are not shown on the page). The task filter and the leaderboard both use them.
- **Leaderboard:** agents are listed in `AGENTS` in `page.js`. When a result is released, add `[progress, efficiency]` to the entry under its level and set the number of tasks in `TASK_COUNT`. Agents without a result for a level show as pending. All levels is the average over every task. Overall is the average of progress and efficiency.
- **Opening film:** `film.js` holds the edit and `film/` holds the meshes and motion. The scene was staged for the film.

Sources and licenses of the fonts, code, pictures and models are listed in [ASSETS.md](ASSETS.md).
