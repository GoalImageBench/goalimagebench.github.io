# Goal Image Bench project page

This is the source of <https://goalimagebench.github.io/>. The benchmark itself is in [goal-image-bench](https://github.com/GoalImageBench/goal-image-bench).

It is a static site with no build step, and a push to `main` publishes it. Preview it from the repository root and open <http://127.0.0.1:8123/>.

```bash
python3 -m http.server 8123 --bind 127.0.0.1
```

- **Tasks:** add an entry at the end of `tasks.json` and set its `level` to 1 (easy) or 2 (hard). `compare` is the index of the goal image that shares the view of the initial scene (0 if omitted). That goal gets the divider and always comes first. The page shows tasks in that order. Its pictures load when a visitor opens the task.
- **Levels:** `levels.js` holds the names, order and definitions of the levels (the definitions are not shown on the page). The task filter and the leaderboard both use them.
- **Results:** `results.js` lists the agents and every run as `[progress, efficiency, seconds]`, under its level and task. The leaderboard and the ranking and speedrun of every task are computed from it. Give `seconds` only for a run that ends at a progress of 0.95 or above: the time at which it reached 0.95 and stayed there. Agents without a result on every task of a level show as pending there. All is the average over every task. Overall is the average of progress and efficiency.
- **Opening film:** `film.js` holds the edit and `film/` holds the meshes and motion. The scene was staged for the film.

Sources and licenses of the fonts, code, pictures and models are listed in [ASSETS.md](ASSETS.md).
