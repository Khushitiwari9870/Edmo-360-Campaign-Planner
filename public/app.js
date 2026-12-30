const $ = (q) => document.querySelector(q),
  main = $("main"),
  nav = $("nav"),
  modal = $("dialog");
let s;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
async function request(path, data) {
  const res = await fetch(
    path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result);
  return result;
}
const logout = '<button id="logout">Sign out</button>';
async function load() {
  try {
    s = await request("/api");
    render();
  } catch (e) {
    if (e.message !== "Sign in") {
      main.innerHTML = "<section>" + esc(e.message) + "</section>";
      nav.innerHTML = logout;
      return;
    }
    main.innerHTML = `<article><div class="art"><small>CONNECTED UNIVERSITY</small><h1>Campaign<br>planner</h1><p>Plan outreach, review content and launch your next admissions event.</p>
 <svg viewBox="0 0 500 200" aria-hidden="true"><circle cx="370" cy="80" r="66" fill="#ffcb80"/><path fill="#59b8a5" d="M0 120Q100 40 270 140T500 80V200H0Z"/><path fill="#aadacc" d="M0 180Q300 140 500 90V200H0Z"/><path fill="#fff6dc" d="M68 200V108H325V200M100 98L196 40L294 98Z"/><path stroke="#165a55" stroke-width="20" stroke-dasharray="21 15" d="M90 155H307"/><path stroke="#165a55" stroke-width="8" d="M55 194H340M58 107H335"/><circle cx="196" cy="78" r="11" fill="#165a55"/></svg></div>
 <form id="login"><h2>Welcome back</h2><p>Sign in to your university workspace.</p><label>Account<select name="role"><option value="marketing">Marketing</option><option value="advisor">Admissions advisor</option></select></label><label>Password<input type="password" name="password" required></label><button class="primary">Sign in →</button><p>Demo passwords<br>Marketing · demo-plan<br>Advisor · demo-view</p></form></article>`;
  }
}
async function save(action, data = {}) {
  s = await request("/api", { action, rev: s.rev, ...data });
  render();
}
function field(label, name, value, type = "text") {
  return `<label>${label}<input required name="${name}" type="${type}" value="${esc(value)}" ${type === "number" ? 'min="1"' : 'maxlength="150"'}></label>`;
}
function brief() {
  const b = s.brief || {
    program: "Online MBA",
    title: "Online MBA Information Session",
    type: "Webinar",
    date: "2027-01-14T18:00",
    audience: "Working professionals in the US",
    goal: 160,
    budget: 4000,
  };
  return `<section><h2>Event brief</h2><p>Tell us about your event to get channel recommendations.</p><form id="brief" class="grid">
 ${field("Event type", "type", b.type)}${field("Program", "program", b.program)}${field("Event title", "title", b.title)}${field("Date and time (Eastern)", "date", b.date, "datetime-local")}
 <div class="wide">${field("Target audience", "audience", b.audience)}</div>
 ${field("Registration goal", "goal", b.goal, "number")}${field("Paid budget ($)", "budget", b.budget, "number")}
 <footer class="wide"><button class="primary">Generate recommendations →</button></footer></form></section>`;
}
function plan() {
  return (
    `<h2>Channel recommendations</h2><p>${esc(s.brief.title)} · ${esc(s.brief.audience)}</p><section id="summary"></section>` +
    s.channels
      .map(
        ([name, cost, target, why], i) =>
          `<section class="row"><input type="checkbox" aria-label="Select ${name}" ${s.plan[i].selected ? "checked" : ""}><div><b>${name}</b><p>${target} · ${esc(s.brief.program)}<br>${why}</p></div><label>Budget ($)<input type="number" min="0" value="${s.plan[i].budget}"></label><div><b class="estimate"></b><p>$${cost} / registration</p></div></section>`,
      )
      .join("") +
    '<footer><button id="back">Edit brief</button><button id="save">Save changes</button><button class="primary" id="approvePlan">Approve plan →</button></footer>'
  );
}
function totals() {
  let spend = 0,
    count = 0;
  const plan = [...document.querySelectorAll(".row")].map((el, i) => {
    const [pick, input] = el.querySelectorAll("input"),
      budget = Number(input.value);
    const n = Math.floor(budget / s.channels[i][1]);
    el.querySelector(".estimate").textContent = n + " estimated";
    if (pick.checked) {
      spend += budget;
      count += n;
    }
    return { selected: pick.checked, budget };
  });
  $("#summary").textContent =
    count +
    " / " +
    s.brief.goal +
    " registrations   •   $" +
    spend +
    " / $" +
    s.brief.budget +
    " allocated" +
    (spend > s.brief.budget ? " — Over budget" : "");
  return plan;
}
function drafts() {
  const live = s.stage === "live",
    ready = s.assets.every((a) => a.approved);
  return (
    `<h2>${live ? "Live campaigns · simulation" : "Review drafts"}</h2><p>${esc(s.brief.title)} · ${s.assets.filter((a) => a.approved).length} of ${s.assets.length} approved</p>` +
    s.assets
      .map(
        (
          a,
          i,
        ) => `<section><h3>${a.name} <small>${live ? "LIVE" : a.approved ? "APPROVED" : "DRAFT"}</small></h3><form data-id="${i}"><fieldset ${live ? "disabled" : ""}>${Object.entries(
          a.fields,
        )
          .map(([k, v]) =>
            k === "consent"
              ? `<p>Full name · Email address</p><label><input type="checkbox" name="consent" ${v ? "checked" : ""}> Include “I consent to receive event emails.”</label>`
              : `<label>${k}${a.name === "Google Search" ? " (max " + (k === "Headline" ? 30 : 90) + ")" : ""}<textarea name="${k}">${esc(v)}</textarea></label>`,
          )
          .join("")}</fieldset>
 <strong>${esc(s.errors[i].join(" "))}</strong>
 ${live ? "" : `<footer><button>Save edits</button><button type="button" data-action="regenerate">Regenerate</button><button type="button" class="primary" data-action="approve" ${a.approved || s.errors[i].length ? "disabled" : ""}>Approve</button></footer>`}</form></section>`,
      )
      .join("") +
    (live
      ? '<button id="back">Start another brief</button>'
      : `<footer><button id="launch" class="primary" ${ready ? "" : "disabled"}>Launch campaigns →</button></footer>`)
  );
}
function render() {
  nav.innerHTML =
    '<button id="audit">Activity log</button> Marketing ' + logout;
  const stages = ["brief", "plan", "drafts", "live"];
  main.innerHTML =
    "<small>MARKETING WORKSPACE</small><h1>Campaign planner</h1><aside>" +
    ["Event brief", "Channels", "Drafts", "Launch"]
      .map(
        (x, i) =>
          `<span class="${i <= stages.indexOf(s.stage) ? "active" : ""}">${i + 1} · ${x}</span>`,
      )
      .join("") +
    "</aside>" +
    (s.stage === "brief" ? brief() : s.stage === "plan" ? plan() : drafts());
  if (s.stage === "plan") totals();
}
document.oninput = (e) => {
  if (e.target.closest(".row")) totals();
  if (e.target.closest("form[data-id]")) {
    document
      .querySelectorAll("form button,#launch")
      .forEach((b) => (b.disabled = true));
    e.target.form.querySelector("footer button").disabled = false;
    document
      .querySelectorAll("fieldset")
      .forEach((f) => (f.disabled = f.form !== e.target.form));
  }
};
document.onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target,
    d = Object.fromEntries(new FormData(f));
  try {
    if (f.id === "login") {
      await request("/login", d);
      return load();
    }
    if (f.id === "brief") {
      if (
        s.assets.length &&
        !confirm("Replace current campaign and keep its audit log?")
      )
        return;
      return await save("brief", {
        brief: { ...d, goal: +d.goal, budget: +d.budget },
      });
    }
    if (f.elements.consent) d.consent = !!d.consent;
    await save("edit", { id: +f.dataset.id, fields: d });
  } catch (err) {
    alert(err.message);
  }
};
document.onclick = async (e) => {
  const b = e.target;
  try {
    if (b.id === "logout") {
      await request("/logout", {});
      location.reload();
    }
    if (b.id === "audit") {
      modal.innerHTML =
        '<button onclick="this.parentNode.close()">Close</button><h2>Activity log</h2>' +
        (s.audit
          .map(
            (a) =>
              `<p>${esc(a.time)} · ${esc(a.user)}<br><b>${esc(a.action)}</b> ${esc(a.detail)}</p>`,
          )
          .join("") || "No activity yet.");
      modal.showModal();
    }
    if (b.id === "back") main.innerHTML = brief();
    if (b.id === "save" || b.id === "approvePlan")
      await save(b.id === "save" ? "edit plan" : "approve plan", {
        plan: totals(),
      });
    if (b.dataset.action)
      await save(b.dataset.action, { id: +b.form.dataset.id });
    if (
      b.id === "launch" &&
      confirm(
        "Simulate launch of " + s.assets.map((a) => a.name).join(", ") + "?",
      )
    )
      await save("launch", { confirm: true });
  } catch (err) {
    alert(err.message);
  }
};
load();
