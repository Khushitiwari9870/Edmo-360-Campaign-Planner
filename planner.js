export const channels = [
  ["Meta", 18, "Social audiences", "Build awareness with visual invitations."],
  [
    "LinkedIn",
    40,
    "Working professionals",
    "Reach people exploring career growth.",
  ],
  [
    "Google Search",
    25,
    "Active program researchers",
    "Capture high intent searches.",
  ],
  [
    "Retargeting",
    12,
    "Recent site visitors",
    "Bring interested visitors back to register.",
  ],
  [
    "Display",
    20,
    "Education site readers",
    "Extend reach beyond search results.",
  ],
];
const requireThat = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const positive = (n) => Number.isSafeInteger(n) && n > 0 && n <= 10000000;
export function checks(a) {
  const errors = [];
  if (a.name === "Registration form" && !Object.hasOwn(a.fields, "consent"))
    errors.push("Include email consent.");
  for (const [key, value] of Object.entries(a.fields)) {
    if (key === "consent") {
      if (value !== true) errors.push("Include email consent.");
      continue;
    }
    if (!value.trim()) errors.push(key + " is required.");
    const max =
      a.name === "Google Search"
        ? key === "Headline"
          ? 30
          : 90
        : key === "Headline"
          ? 60
          : 1000;
    if ([...value].length > max)
      errors.push(key + " exceeds " + max + " characters.");
    if (
      /guarant|assur|promis|automatic admission|admission is certain|you are admitted|you.re accepted|we admit everyone|job placement for all|you will succeed|100\s*%|secure[d]? (your |a )?(admission|job|acceptance)|(?:will|you.ll|certain to|sure to) (?:be |get |land |earn |achieve |receive |gain |find |a |an )*(?:admit|accept|admission|job|career|salary|success|hired|graduate|scholarship)|everyone gets in/i.test(
        value.normalize("NFKC").replace(/\s+/g, " "),
      )
    )
      errors.push("Remove promises of admission or outcomes.");
  }
  return errors;
}
export const templates = {
  generate(name, b, v) {
    const verb = v % 2 ? "Join us for" : "Explore";
    const when = b.date.replace("T", " ") + " ET";
    if (name === "Registration form")
      return {
        Title: v % 2 ? "Save my spot" : "Register for " + b.title,
        Button: v % 2 ? "Sign up" : "Register",
        consent: true,
      };
    if (name === "Landing page")
      return {
        Headline: b.title,
        Body:
          verb +
          " " +
          b.program +
          " at Connected University. This " +
          b.type +
          " is designed for " +
          b.audience +
          ". Bring your questions on " +
          when +
          ".",
        Button: "Reserve my spot",
      };
    if (name === "Google Search")
      return {
        Headline: (v % 2 ? "Discover " : "Explore ") + b.program.slice(0, 21),
        Description:
          b.type + " • " + when + ". Meet Connected University. Register now.",
      };
    const hook = {
      LinkedIn: "Planning your next career move?",
      Meta: "Curious about student life?",
      Retargeting: "Still exploring your options?",
      Display: "Discover Connected University.",
    };
    return {
      Headline: b.title,
      Text:
        hook[name] +
        " " +
        verb +
        " " +
        b.program +
        " at our " +
        b.type +
        " on " +
        when +
        ". Save your spot.",
    };
  },
};
export function apply(s, p, user, generator = templates) {
  const { action, id } = p;
  let detail = "";
  if (action === "brief") {
    const b = p.brief;
    for (const key of ["title", "type", "program", "audience", "date"])
      requireThat(
        typeof b[key] === "string" && b[key].trim() && b[key].length <= 150,
        "Complete the event details.",
      );
    requireThat(
      /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(b.date) &&
        Number.isFinite(Date.parse(b.date)) &&
        positive(b.goal) &&
        positive(b.budget),
      "Check date, goal and budget.",
    );
    s.brief = b;
    s.stage = "plan";
    s.assets = [];
    s.plan = channels.map((_, i) => ({
      selected: i < 3,
      budget:
        i < 3
          ? Math.floor(b.budget / 3) + (i === 0 ? b.budget % 3 : 0)
          : Math.ceil(b.budget / 5),
    }));
    detail = b.title;
  } else if (action === "edit plan" || action === "approve plan") {
    requireThat(
      s.stage === "plan" &&
        Array.isArray(p.plan) &&
        p.plan.length === channels.length,
      "Invalid plan.",
    );
    let total = 0;
    s.plan = channels.map((c, i) => {
      const { selected, budget } = p.plan[i];
      requireThat(
        typeof selected === "boolean" && (positive(budget) || budget === 0),
        "Use whole dollar amounts.",
      );
      if (selected) total += budget;
      return { selected, budget };
    });
    if (action === "approve plan") {
      requireThat(
        total > 0 &&
          total <= s.brief.budget &&
          s.plan.every((x) => !x.selected || x.budget),
        "Select funded channels within budget.",
      );
      s.assets = [
        ...channels.filter((_, i) => s.plan[i].selected).map((c) => c[0]),
        "Landing page",
        "Registration form",
      ].map((name) => ({
        name,
        fields: generator.generate(name, s.brief, 0),
        approved: false,
        v: 0,
      }));
      s.stage = "drafts";
    }
    detail = JSON.stringify(s.plan);
  } else {
    requireThat(s.stage === "drafts", "Approve a plan first.");
    if (action === "launch") {
      requireThat(
        p.confirm === true &&
          s.assets.length &&
          s.assets.every((a) => a.approved && !checks(a).length),
        "Confirm launch after all approvals.",
      );
      s.stage = "live";
      detail = s.assets.map((a) => a.name).join(", ");
    } else {
      const a = s.assets[id];
      requireThat(Number.isInteger(id) && a, "Unknown asset.");
      detail = a.name;
      if (action === "edit") {
        for (const k of Object.keys(a.fields)) {
          requireThat(
            typeof p.fields[k] === typeof a.fields[k],
            "Missing or invalid field.",
          );
          a.fields[k] = p.fields[k];
        }
        a.approved = false;
      } else if (action === "regenerate") {
        a.fields = generator.generate(a.name, s.brief, ++a.v);
        a.approved = false;
      } else {
        requireThat(action === "approve" && !a.approved, "Invalid approval.");
        const errors = checks(a);
        requireThat(!errors.length, errors.join(" "));
        a.approved = true;
      }
    }
  }
  s.audit.unshift({ user, time: new Date().toISOString(), action, detail });
  s.rev++;
  return s;
}
