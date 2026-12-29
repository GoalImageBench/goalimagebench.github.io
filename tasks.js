// The task wall. tasks.json holds the text of every task. Its pictures load only when a task is opened.
// "compare" is the index of the goal image that shares the camera of "start". It defaults to the first one.
// "photo" is where the draggable photo starts, as fractions of the scene from the left and the top.
(async () => {
  const FIRST = 15; // photos shown before "Show all"
  const wall = document.getElementById("wall"), more = document.getElementById("more");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tasks = await fetch("tasks.json").then(r => r.json());

  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const picture = ({ src, width, height, alt = "" }) => {
    const img = make("img", { width, height, alt, draggable: false, className: "arriving" });
    img.onload = () => img.classList.remove("arriving");
    img.src = src;
    return img;
  };
  const print = (src, alt) => make("img", { loading: "lazy", width: 930, height: 916, alt, src });

  // The goal photo is registered with the live view, so it shows the finished state of whatever lies beneath it.
  function comparison(task) {
    const goal = picture({ ...task.goals[task.compare ?? 0], alt: "" });
    const photo = make("div", { className: "window", tabIndex: 0 }, goal);
    photo.setAttribute("role", "group");
    photo.setAttribute("aria-label", "Goal photo. Use the arrow keys to move it across the scene.");
    const stage = make("div", { className: "compare" }, picture({ ...task.start, alt: `Starting scene: ${task.title}` }), photo);
    stage.style.aspectRatio = `${task.start.width} / ${task.start.height}`;
    let at = task.photo ? { x: task.photo[0], y: task.photo[1] } : null, grab = null; // at: photo position as a fraction of the scene
    const draw = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      at ??= { x: photo.offsetLeft / w, y: photo.offsetTop / h };
      at.x = Math.min(Math.max(at.x, 0), 1 - photo.offsetWidth / w);
      at.y = Math.min(Math.max(at.y, 0), 1 - photo.offsetHeight / h);
      const x = at.x * w, y = at.y * h;
      Object.assign(photo.style, { left: x + "px", top: y + "px" });
      Object.assign(goal.style, { width: w + "px", height: h + "px", left: -x - photo.clientLeft + "px", top: -y - photo.clientTop + "px" });
    };
    photo.addEventListener("pointerdown", e => {
      grab = { x: e.clientX - photo.offsetLeft, y: e.clientY - photo.offsetTop };
      photo.setPointerCapture(e.pointerId);
    });
    photo.addEventListener("pointermove", e => {
      if (!grab) return;
      at = { x: (e.clientX - grab.x) / stage.clientWidth, y: (e.clientY - grab.y) / stage.clientHeight };
      draw();
    });
    for (const end of ["pointerup", "pointercancel"]) photo.addEventListener(end, () => (grab = null));
    photo.addEventListener("keydown", e => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!step) return;
      e.preventDefault();
      at.x += step[0] * 0.03;
      at.y += step[1] * 0.03;
      draw();
    });
    new ResizeObserver(draw).observe(stage);
    return make("div", {}, stage, make("p", { className: "note", textContent: "Drag the photo to compare." }));
  }

  function build(task) {
    const close = make("button", { className: "close", type: "button" });
    close.setAttribute("aria-label", "Close task");
    close.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="2.4"/></svg>';
    close.onclick = () => { const b = opened.button; shut(); b.focus({ preventScroll: true }); };
    const facts = make("dl", {}, ...Object.entries({ ...task.facts, "Goal images": task.goals.length }).map(([k, v]) => make("div", {}, make("dt", { textContent: k }), make("dd", { textContent: v }))));
    const goals = make("div", { className: "goals" }, ...task.goals.map((g, i) => picture({ ...g, alt: `Goal image ${i + 1}: ${g.alt}` })));
    const panel = make("article", { className: "viewer", id: `panel-${task.slug}` }, comparison(task),
      make("div", { className: "facts" }, make("h3", { textContent: task.title }), make("p", { textContent: task.summary }), facts, goals), close);
    panel.setAttribute("aria-label", task.title);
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
    button.setAttribute("aria-expanded", "true");
    wall.classList.add("open");
    // The panel spans a full row. Dense grid flow lets the photos after it fill up the row above.
    button.after(panel);
    point();
    history.replaceState(null, "", `#task-${task.slug}`);
    // Closing a panel further up must not move the photo that was just clicked.
    scrollBy({ top: button.getBoundingClientRect().top - before, behavior: "instant" });
    const box = panel.getBoundingClientRect(), top = button.getBoundingClientRect().top;
    if (box.bottom > innerHeight || top < 0) scrollBy({ top: Math.min(Math.max(box.bottom - innerHeight + 24, 0), top - 24) || top - 24, behavior: calm ? "instant" : "smooth" });
  }
  function point() {
    if (!opened) return;
    const b = opened.button, p = opened.panel;
    p.style.setProperty("--at", b.offsetLeft + b.offsetWidth / 2 - p.offsetLeft + "px");
  }
  new ResizeObserver(point).observe(wall);

  const buttons = tasks.map((task, i) => {
    const b = make("button", { className: "photo", type: "button", id: `task-${task.slug}`, hidden: i >= FIRST }, print(task.print, task.title));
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
  fill();
  addEventListener("resize", fill);
  const showAll = () => { buttons.forEach(b => (b.hidden = false)); more.hidden = true; fill(); };
  more.hidden = tasks.length <= FIRST;
  more.textContent = `Show all ${tasks.length} tasks`;
  more.onclick = () => { showAll(); buttons[FIRST].focus({ preventScroll: true }); };
  addEventListener("keydown", e => { if (e.key === "Escape" && opened) { const b = opened.button; shut(); b.focus({ preventScroll: true }); } });

  // A link such as #task-spice-caddy opens that task.
  const follow = () => {
    const i = tasks.findIndex(t => location.hash === `#task-${t.slug}`);
    if (i < 0 || opened?.task === tasks[i]) return;
    if (i >= FIRST) showAll();
    if (window.showPart) showPart(buttons[i]); else buttons[i].scrollIntoView({ behavior: "instant" });
    open(tasks[i], buttons[i]);
  };
  addEventListener("hashchange", follow);
  follow();
})();
