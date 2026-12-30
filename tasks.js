// The task wall. tasks.json holds the text of every task. Its pictures load only when a task is opened.
// "compare" is the index of the goal image that shares the camera of "start". It defaults to the first one. The page always shows it first.
// "level" is 1 or 2. levels.js defines the levels. results.js holds the scores behind the ranking and the speedrun.
(async () => {
  const FIRST = 15; // photos shown before "Show all"
  const wall = document.getElementById("wall"), more = document.getElementById("more");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tasks = await fetch("tasks.json?v=2", { cache: "no-cache" }).then(r => r.json());

  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const picture = ({ src, width, height, alt = "" }) => {
    const img = make("img", { width, height, alt, draggable: false, className: "arriving" });
    img.onload = () => img.classList.remove("arriving");
    img.src = src;
    return img;
  };
  const print = (src, alt) => make("img", { loading: "lazy", width: 930, height: 916, alt, src });

  // The large picture. The goal that shares the camera of the initial scene gets a divider: initial on the left, goal on
  // the right. Every other goal is shown on its own.
  function display(task) {
    const same = 0, shared = task.goals[task.compare ?? 0], views = [shared, ...task.goals.filter(g => g !== shared)];
    const label = text => make("span", { className: "label", textContent: text });
    const after = make("div", { className: "after" }, picture(shared), label("Goal"));
    const handle = make("div", { className: "handle", tabIndex: 0, innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>' });
    for (const [k, v] of Object.entries({ role: "slider", "aria-label": "Divider between the initial scene and the goal", "aria-valuemin": 0, "aria-valuemax": 100 })) handle.setAttribute(k, v);
    const compare = make("div", { className: "compare" }, picture({ ...task.start, alt: `Initial scene: ${task.title}` }), label("Initial"), after, handle);
    let at, held = false; // at: divider position, in percent from the left
    const move = to => {
      at = Math.min(Math.max(to, 0), 100);
      compare.style.setProperty("--cut", at + "%");
      handle.setAttribute("aria-valuenow", Math.round(at));
    };
    const follow = e => { const r = compare.getBoundingClientRect(); move((e.clientX - r.left) / r.width * 100); };
    compare.addEventListener("pointerdown", e => {
      if (e.button) return;
      held = true;
      compare.setPointerCapture(e.pointerId);
      // A touch may be the start of a scroll, so it moves the divider only once it goes sideways.
      if (e.pointerType === "mouse") follow(e);
    });
    compare.addEventListener("pointermove", e => { if (held) follow(e); });
    compare.addEventListener("pointerup", e => { if (held) follow(e); held = false; });
    compare.addEventListener("pointercancel", () => (held = false));
    handle.addEventListener("keydown", e => {
      const to = { ArrowLeft: at - 4, ArrowDown: at - 4, ArrowRight: at + 4, ArrowUp: at + 4, Home: 0, End: 100 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      move(to);
    });
    move(50);

    const single = make("div", { className: "single", hidden: true }), note = make("p", { className: "note" });
    note.setAttribute("aria-live", "polite");
    const screen = make("div", { className: "screen" }, compare, single);
    screen.style.aspectRatio = `${task.start.width} / ${task.start.height}`;
    const thumbs = views.map((g, i) => make("button", { type: "button", onclick: () => choose(i) }, picture({ ...g, alt: `Goal image ${i + 1}: ${g.alt}` })));
    function choose(i) {
      const g = views[i];
      thumbs.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
      compare.hidden = i !== same;
      single.hidden = i === same;
      if (i !== same) single.replaceChildren(picture(g), label("Goal"));
      note.textContent = i === same ? "Drag the divider to compare the initial scene with the goal." : `${g.alt}.`;
    }
    choose(same);
    return { pictures: make("div", { className: "pane" }, screen, note), goals: make("div", { className: "goals" }, ...thumbs) };
  }

  const who = a => `<div class="who"><img src="img/models/${a.logo}.svg" width="26" height="26" alt=""><b>${a.model}</b> <span class="effort">(${a.effort})</span><span class="with">+ ${a.harness}</span></div>`;
  const clock = s => { s = Math.round(s); return `${Math.floor(s / 60)}<small>min</small> ${String(s % 60).padStart(2, "0")}<small>s</small>`; };
  const pane = (name, html) => make("div", { className: `pane ${name}`, hidden: true, innerHTML: html });

  // Agents by their overall score on this task. Equal scores share a place.
  function ranking(task) {
    const rows = AGENTS.map(a => ({ a, s: taskScores(a, task.slug) })).filter(r => r.s).sort((x, y) => y.s.overall - x.s.overall);
    if (!rows.length) return pane("ranking", '<p class="none">There are no results on this task yet.</p>');
    const over = SCRIPT_OVERRUNS[task.slug];
    const place = r => rows.findIndex(q => q.s.overall === r.s.overall) + 1;
    return pane("ranking", `<ol class="ranks scroll" tabindex="0" aria-label="Agents ranked on this task">${rows.map(r => `<li><b class="place">${place(r)}</b>${who(r.a)}<div class="track"><i style="width:${r.s.overall * 100}%"></i></div><b class="value">${r.s.overall.toFixed(2)}</b></li>`).join("")}</ol>
      <p class="note">Overall averages final progress and efficiency over two runs.${over ? ` ${over} exceeded the 18 s script budget.` : ""}</p>`);
  }

  // The fastest qualifying run of every agent. Until one qualifies, the panel shows how close the best run came.
  function speedrun(task) {
    const runs = AGENTS.flatMap(a => (runsOn(task.slug)[a.id] ?? []).map(([progress, , seconds]) => ({ a, progress, seconds })));
    const times = AGENTS.map(a => runs.filter(r => r.a === a && r.progress >= QUALIFY).sort((x, y) => x.seconds - y.seconds)[0]).filter(Boolean).sort((x, y) => x.seconds - y.seconds);
    const rule = `<p class="note">The time a run takes to reach a progress score of ${QUALIFY} and stay there.</p>`;
    if (times.length) return pane("speedrun", `<ol class="times scroll" tabindex="0" aria-label="Speedrun times on this task">${times.map((r, i) => `<li><b class="place">${i + 1}</b>${who(r.a)}<b class="time">${clock(r.seconds)}</b></li>`).join("")}</ol>${rule}`);
    const best = runs.reduce((x, y) => (y.progress > (x?.progress ?? -1) ? y : x), null);
    return pane("speedrun", `<div class="none"><b class="time">N/A</b><p>No model qualifies for a speedrun on this task yet.</p>
      ${best ? `<div class="gap" style="--best:${best.progress * 100}%;--need:${QUALIFY * 100}%"><div class="track"><i></i></div><span class="had">Best run <b>${best.progress.toFixed(2)}</b></span><span class="need">Needed <b>${QUALIFY}</b></span></div>` : ""}</div>${rule}`);
  }

  // The large area of an opened task shows one of three things. The choice carries over to the next task.
  let tab = 0;
  function tabs(panes) {
    const buttons = ["Images", "Ranking", "Speedrun"].map((t, i) => make("button", { type: "button", textContent: t, onclick: () => show(i) }));
    const tray = make("div", { className: "inner" }, ...buttons);
    tray.setAttribute("role", "group");
    tray.setAttribute("aria-label", "Show images, ranking or speedrun");
    function show(i) {
      tab = i;
      tray.style.setProperty("--at", i);
      buttons.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
      panes.forEach((p, j) => (p.hidden = i !== j));
    }
    return { show, view: make("div", {}, make("div", { className: "picker" }, tray), make("div", { className: "panes" }, ...panes)) };
  }

  function build(task) {
    const close = make("button", { className: "close", type: "button" });
    close.setAttribute("aria-label", "Close task");
    close.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="2.4"/></svg>';
    close.onclick = () => { const b = opened.button; shut(); b.focus({ preventScroll: true }); };
    const facts = make("dl", {}, ...Object.entries({ Difficulty: LEVELS[task.level], ...task.facts, "Goal images": task.goals.length }).map(([k, v]) => make("div", {}, make("dt", { textContent: k }), make("dd", { textContent: v }))));
    const { pictures, goals } = display(task), { view, show } = tabs([pictures, ranking(task), speedrun(task)]);
    goals.addEventListener("click", e => { if (e.target.closest("button")) show(0); });
    const panel = make("article", { className: "viewer", id: `panel-${task.slug}` }, view,
      make("div", { className: "facts" }, make("h3", { textContent: task.title }), make("p", { textContent: task.summary }), facts, goals), close);
    panel.setAttribute("aria-label", task.title);
    panel.show = show;
    return panel;
  }

  const panels = new Map(); // built on first use, then kept
  const panelOf = task => panels.get(task) ?? panels.set(task, build(task)).get(task);
  let opened = null;

  function shut() {
    if (!opened) return;
    opened.panel.remove();
    opened.button.setAttribute("aria-expanded", "false");
    wall.classList.remove("open");
    opened = null;
    history.replaceState(null, "", "#tasks");
  }
  function open(task, button) {
    const before = button.getBoundingClientRect().top, panel = panelOf(task);
    if (opened) { opened.panel.remove(); opened.button.setAttribute("aria-expanded", "false"); }
    opened = { task, button, panel };
    panel.show(tab);
    button.setAttribute("aria-expanded", "true");
    wall.classList.add("open");
    // The panel spans a full row. Dense grid flow lets the photos after it fill up the row above.
    button.after(panel);
    point();
    history.replaceState(null, "", `#task-${task.slug}`);
    // Closing a panel further up must not move the photo that was just clicked.
    scrollBy({ top: button.getBoundingClientRect().top - before, behavior: "instant" });
    const box = panel.getBoundingClientRect(), top = button.getBoundingClientRect().top;
    if (box.bottom > innerHeight || top < 24) scrollBy({ top: Math.min(Math.max(box.bottom - innerHeight + 24, 0), top - 24) || top - 24, behavior: calm ? "instant" : "smooth" });
  }
  function point() {
    if (!opened) return;
    const b = opened.button, p = opened.panel;
    p.style.setProperty("--at", b.offsetLeft + b.offsetWidth / 2 - p.offsetLeft + "px");
  }
  new ResizeObserver(point).observe(wall);

  const buttons = tasks.map(task => {
    const b = make("button", { className: "photo", type: "button", id: `task-${task.slug}` }, print(task.print, `${task.title}, ${LEVELS[task.level].toLowerCase()}`));
    b.setAttribute("aria-expanded", "false");
    b.onclick = () => (opened?.task === task ? shut() : open(task, b));
    // Resting the pointer on a photo starts its pictures early, so the click feels immediate.
    let rest;
    b.onpointerenter = e => { if (e.pointerType === "mouse") rest = setTimeout(() => panelOf(task), 120); };
    b.onpointerleave = () => clearTimeout(rest);
    return b;
  });
  wall.append(...buttons);
  // Blank photos fill the last row. If the tasks already fill it, a whole blank row follows, so the wall always invites more tasks.
  const blanks = [];
  function fill() {
    const columns = getComputedStyle(wall).gridTemplateColumns.split(" ").length, shown = buttons.filter(b => !b.hidden).length;
    const n = columns - (shown % columns);
    while (blanks.length > n) blanks.pop().remove();
    while (blanks.length < n) {
      const blank = make("a", { className: "photo", href: "#contribute" }, print(`img/blank-${[0, 3, 1, 2][blanks.length % 4]}.webp`, "Open slot. Contribute a task."));
      blanks.push(blank); wall.append(blank);
    }
  }
  addEventListener("resize", fill);
  let inLevel = []; // the photos of the selected level
  const showAll = () => { inLevel.forEach(b => (b.hidden = false)); more.hidden = true; fill(); };
  const selectLevel = levelButtons(document.getElementById("task-levels"), level => {
    if (opened && level !== "all" && `${opened.task.level}` !== level) shut();
    inLevel = buttons.filter((b, i) => level === "all" || `${tasks[i].level}` === level);
    const first = inLevel.slice(0, FIRST);
    if (opened && !first.includes(opened.button)) first.push(...inLevel.slice(FIRST));
    buttons.forEach(b => (b.hidden = !first.includes(b)));
    more.hidden = first.length === inLevel.length;
    more.textContent = `Show all ${inLevel.length} ${level === "all" ? "" : `${LEVELS[level].toLowerCase()} `}tasks`;
    fill();
  });
  selectLevel("all");
  more.onclick = () => { showAll(); inLevel[FIRST].focus({ preventScroll: true }); };
  addEventListener("keydown", e => { if (e.key === "Escape" && opened) { const b = opened.button; shut(); b.focus({ preventScroll: true }); } });

  // A link such as #task-spice-caddy opens that task.
  const follow = () => {
    const i = tasks.findIndex(t => location.hash === `#task-${t.slug}`);
    if (i < 0 || opened?.task === tasks[i]) return;
    if (!inLevel.includes(buttons[i])) selectLevel("all");
    if (buttons[i].hidden) showAll();
    if (window.showPart) showPart(buttons[i]); else buttons[i].scrollIntoView({ behavior: "instant" });
    open(tasks[i], buttons[i]);
  };
  addEventListener("hashchange", follow);
  follow();
})();
