import test from "node:test";
import assert from "node:assert/strict";
import { server } from "./server.js";
import { apply, checks } from "./planner.js";
function setup() {
  const state = { audit: [], rev: 0 };
  const run = (action, p = {}) =>
    apply(state, { action, ...p }, "marketing@example.edu");
  run("brief", {
    brief: {
      title: "MBA Night",
      program: "MBA",
      type: "Webinar",
      audience: "Graduates",
      date: "2027-01-14T18:00",
      budget: 3000,
      goal: 120,
    },
  });
  return { state, run };
}
function drafts() {
  const { state, run } = setup();
  run("approve plan", { plan: state.plan });
  return { state, run };
}
for (const [field, max] of [
  ["Headline", 30],
  ["Description", 90],
])
  test("Google " + field + " boundary", () => {
    const { state, run } = drafts();
    const a = state.assets[2];
    a.fields[field] = "x".repeat(max);
    assert.deepEqual(checks(a), []);
    a.fields[field] += "x";
    assert.throws(() => run("approve", { id: 2 }), /exceeds/);
  });
for (const phrase of [
  "Guaranteed admission",
  "You will get a job",
  "You will be accepted",
])
  test("Blocks " + phrase, () => {
    const { state, run } = drafts();
    state.assets[0].fields.Text = phrase;
    assert.throws(() => run("approve", { id: 0 }), /promises/);
  });
test("Consent is mandatory", () => {
  const { state, run } = drafts();
  state.assets[4].fields.consent = false;
  assert.throws(() => run("approve", { id: 4 }), /consent/);
});
test("Budget cap", () => {
  const { state, run } = setup();
  state.plan[0].budget++;
  assert.throws(() => run("approve plan", { plan: state.plan }), /budget/);
});
test("No approval before plan", () =>
  assert.throws(() => setup().run("approve", { id: 0 }), /plan/));
test("Launch requires all approvals", () =>
  assert.throws(() => drafts().run("launch", { confirm: true }), /approvals/));
test("Edits and regeneration revoke approval", () => {
  const { state, run } = drafts();
  for (const action of ["edit", "regenerate"]) {
    run("approve", { id: 0 });
    run(action, {
      id: 0,
      fields: { ...state.assets[0].fields, Text: "New text" },
    });
    assert.equal(state.assets[0].approved, false);
  }
});
test("Launch requires confirmation, records actor and freezes assets", () => {
  const { state, run } = drafts();
  state.assets.forEach((_, id) => run("approve", { id }));
  assert.throws(() => run("launch"), /Confirm/);
  run("launch", { confirm: true });
  assert.equal(state.audit[0].user, "marketing@example.edu");
  assert.equal(state.stage, "live");
  assert.throws(() => run("regenerate", { id: 1 }));
});
test("API rejects anonymous and advisor reads and forged marketing writes", async (t) => {
  const app = server(":memory:").listen(0);
  t.after(() => app.close());
  const url = "http://localhost:" + app.address().port;
  assert.equal((await fetch(url + "/api")).status, 401);
  const post = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role: "advisor",
      password: process.env.ADVISOR_PASSWORD || "demo-view",
    }),
  };
  const login = await fetch(url + "/login", post);
  assert.equal(login.status, 200);
  post.headers.cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (await fetch(url + "/api", { headers: post.headers })).status,
    403,
  );
  post.body = JSON.stringify({
    role: "marketing",
    action: "launch",
    confirm: true,
  });
  assert.equal((await fetch(url + "/api", post)).status, 403);
});
test("Missing consent property fails closed", () => {
  const { state, run } = drafts();
  delete state.assets[4].fields.consent;
  assert.throws(() => run("approve", { id: 4 }), /consent/);
});
