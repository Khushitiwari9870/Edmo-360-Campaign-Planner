import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { apply, channels, checks } from "./planner.js";

export function server(file = "planner.db") {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, data TEXT)",
  );
  const sessions = new Map();
  const accounts = new Map([
    ["marketing", process.env.MARKETING_PASSWORD || "demo-plan"],
    ["advisor", process.env.ADVISOR_PASSWORD || "demo-view"],
  ]);
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    const send = (code, value) => {
      res.statusCode = code;
      res.end(JSON.stringify(value));
    };
    try {
      const path = req.url;
      if (["/", "/app.js", "/style.css"].includes(path)) {
        res.setHeader(
          "Content-Type",
          path === "/"
            ? "text/html; charset=utf-8"
            : path.endsWith("js")
              ? "text/javascript"
              : "text/css",
        );
        return res.end(
          readFileSync("public" + (path === "/" ? "/index.html" : path)),
        );
      }
      const token = req.headers.cookie?.match(/(?:^|; *)session=([^;]+)/)?.[1];
      let user = sessions.get(token);
      if (user?.expires < Date.now()) user = null;
      let p;
      if (req.method === "POST") {
        if (req.headers["content-type"] !== "application/json")
          return send(415, "JSON required");
        let raw = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 32000) return send(413, "Request too large");
        }
        p = JSON.parse(raw);
        if (path === "/login") {
          if (!accounts.has(p.role) || accounts.get(p.role) !== p.password)
            return send(401, "Invalid credentials");
          sessions.delete(token);
          const key = randomUUID();
          sessions.set(key, { role: p.role, expires: Date.now() + 28800000 });
          res.setHeader(
            "Set-Cookie",
            "session=" +
              key +
              "; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800",
          );
          return send(200, true);
        }
        if (path === "/logout") {
          sessions.delete(token);
          return send(200, true);
        }
      } else if (req.method !== "GET") return send(405, "Unsupported method");
      if (!user) return send(401, "Sign in");
      if (user.role !== "marketing")
        return send(
          403,
          "Admissions advisors cannot access the campaign planner.",
        );
      if (path !== "/api") return send(404, "Unknown route");
      const row = db.prepare("SELECT data FROM workspace WHERE id=1").get();
      const s = row
        ? JSON.parse(row.data)
        : { rev: 0, stage: "brief", audit: [], assets: [] };
      if (req.method === "POST") {
        if (p.rev !== s.rev)
          return send(409, "Workspace changed. Refresh before continuing.");
        apply(s, p, "marketing@example.edu");
        db.prepare("INSERT OR REPLACE INTO workspace VALUES(1,?)").run(
          JSON.stringify(s),
        );
      }
      send(200, { ...s, channels, errors: s.assets.map(checks) });
    } catch (e) {
      send(400, e.message);
    }
  });
}
if (import.meta.main)
  server(process.env.DB_PATH).listen(process.env.PORT || 3000, "0.0.0.0");
