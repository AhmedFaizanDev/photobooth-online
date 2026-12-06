import http from "node:http";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const root = import.meta.dirname,
  dir = process.env.DATA_DIR || path.join(root, ".data");
await mkdir(dir, { recursive: true, mode: 0o700 });
const fail = (status, message) => Object.assign(new Error(message), { status });
async function body(req) {
  let parts = [],
    size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 5000000) throw fail(413, "Photos are too large.");
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    throw fail(400, "Invalid request.");
  }
}
function photos(data) {
  if (
    !Array.isArray(data) ||
    data.length !== 4 ||
    !data.every(
      (s) =>
        typeof s === "string" &&
        s.length < 1250000 &&
        /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s),
    )
  )
    throw fail(400, "Four photos are required.");
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost"),
    pathname = url.pathname;
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  function json(data, status = 200) {
    res.writeHead(status, {
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    res.end(JSON.stringify(data));
  }
  try {
    if (pathname === "/api/strips" && req.method === "POST") {
      const d = await body(req);
      photos(d.photos);
      if (
        ![0, 1, 2, 3].includes(d.occasion) ||
        typeof d.note !== "string" ||
        d.note.length > 100
      )
        throw fail(400, "Check the occasion and note.");
      const id = randomBytes(24).toString("hex");
      await writeFile(
        path.join(dir, id),
        JSON.stringify({
          occasion: d.occasion,
          note: d.note,
          left: d.photos,
          created: new Date().toISOString(),
        }),
        { flag: "wx", mode: 0o600 },
      );
      return json({ id }, 201);
    }
    const match = pathname.match(/^\/api\/strips\/([a-f0-9]{48})$/);
    if (match) {
      const file = path.join(dir, match[1]),
        first = JSON.parse(await readFile(file, "utf8"));
      if (req.method === "GET") {
        let second = {};
        try {
          second = JSON.parse(await readFile(file + ".pair", "utf8"));
        } catch (e) {
          if (e.code !== "ENOENT") throw e;
        }
        return json({ ...first, ...second });
      }
      if (req.method === "POST") {
        const d = await body(req);
        photos(d.photos);
        const temp = file + "." + randomBytes(8).toString("hex");
        await writeFile(
          temp,
          JSON.stringify({
            right: d.photos,
            completed: new Date().toISOString(),
          }),
          { mode: 0o600 },
        );
        const { link, unlink } = await import("node:fs/promises");
        try {
          await link(temp, file + ".pair");
        } finally {
          await unlink(temp);
        }
        return json({ ok: true });
      }
    }
    const files = {
      "/": "index.html",
      "/style.css": "style.css",
      "/app.js": "app.js",
      "/postal-still.jpg": "postal-still.jpg",
      "/occasion-plates.jpg": "occasion-plates.jpg",
    };
    if (req.method !== "GET" || !Object.hasOwn(files, pathname))
      throw fail(404, "Page unavailable.");
    const bytes = await readFile(path.join(root, "public", files[pathname]));
    res.writeHead(200, {
      "content-type": {
        "/": "text/html",
        "/style.css": "text/css",
        "/app.js": "text/javascript",
        "/postal-still.jpg": "image/jpeg",
        "/occasion-plates.jpg": "image/jpeg",
      }[pathname],
    });
    res.end(bytes);
  } catch (e) {
    json(
      {
        error: e.status
          ? e.message
          : e.code === "ENOENT"
            ? "This link could not be found."
            : e.code === "EEXIST"
              ? "This strip is already complete."
              : "Something went wrong. Please try again.",
      },
      e.status || (e.code === "ENOENT" ? 404 : e.code === "EEXIST" ? 409 : 500),
    );
  }
});
const arg = process.argv.indexOf("--port");
server.listen(
  Number(process.env.PORT || (arg >= 0 && process.argv[arg + 1]) || 5173),
  "0.0.0.0",
  () => console.log("North Pole Post listening on " + server.address().port),
);
