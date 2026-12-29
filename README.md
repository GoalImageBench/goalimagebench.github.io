# Goal Image Bench project page

This is the source of <https://goalimagebench.github.io/>. The benchmark itself is in [goal-image-bench](https://github.com/GoalImageBench/goal-image-bench).

It is a static site with no build step, and a push to `main` publishes it. Preview it from the repository root and open <http://127.0.0.1:8123/>.

```bash
python3 -m http.server 8123 --bind 127.0.0.1
```

- **Tasks:** add an entry at the end of `tasks.json`. The page shows tasks in that order. Its pictures load when a visitor opens the task.
- **Leaderboard:** agents are listed in `AGENTS` in `page.js`. Add `progress` and `efficiency` to an entry when its result is released. Entries without them show as pending. Overall is the average of the two.
- **Opening film:** `film.js` holds the edit and `film/` holds the meshes and motion. The scene was staged for the film.

Sources and licenses of the fonts, code, pictures and models are listed in [ASSETS.md](ASSETS.md).
