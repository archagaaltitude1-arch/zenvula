import { defineConfig } from "vite";

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function clip(value, max) {
  return String(value || "").trim().slice(0, max);
}

async function ideas(req, res) {
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end("Method not allowed");
    return;
  }

  const controller = new AbortController();
  res.on("close", () => controller.abort());

  try {
    const data = JSON.parse(await readBody(req) || "{}");
    const offer = clip(data.offer, 180);
    const audience = clip(data.audience, 120);
    const channel = clip(data.channel, 40);
    if (!offer || !audience) {
      res.statusCode = 400;
      res.end("Offer and audience are required.");
      return;
    }

    const upstream = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream"
      },
      body: JSON.stringify({
        model: "openai",
        stream: true,
        messages: [
          {
            role: "system",
            content: "You are a campaign strategist. Answer with campaign ideas only."
          },
          {
            role: "user",
            content: [
              "Write exactly 3 marketing campaign ideas.",
              "Reply with the ideas only. Do not describe your reasoning.",
              "Each idea needs a short title and two sentences: the move, then why it fits.",
              `Offer: ${offer}`,
              `Audience: ${audience}`,
              `Channel: ${channel || "Email"}`
            ].join("\n")
          }
        ]
      })
    });

    if (!upstream.ok || !upstream.body) {
      res.statusCode = 502;
      res.end("The idea API did not respond.");
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    const reader = upstream.body.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (error) {
    if (error.name === "AbortError" || res.writableEnded) return;
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end("The idea API could not be reached.");
    } else {
      res.end();
    }
  }
}

const RECAPTCHA_SECRET = "6LfzND8uAAAAAMrC6XCSNtEH-Wzk7wuyxeQnQ8MP";

async function verifyContact(req, res) {
  res.setHeader("Content-Type", "application/json");
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false }));
    return;
  }
  try {
    const data = JSON.parse(await readBody(req) || "{}");
    const token = String(data.token || "");
    if (!token) {
      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    const check = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: RECAPTCHA_SECRET, response: token })
    });
    const result = await check.json();
    res.statusCode = result.success ? 200 : 400;
    res.end(JSON.stringify({ ok: Boolean(result.success) }));
  } catch {
    res.statusCode = 502;
    res.end(JSON.stringify({ ok: false }));
  }
}

function legalPages(req, res, next) {
  const path = req.url.split("?")[0];
  if (path === "/privacy" || path === "/privacy/") req.url = "/privacy.html";
  if (path === "/terms" || path === "/terms/") req.url = "/terms.html";
  if (path === "/product" || path === "/product/") {
    req.url = `/product/index.html${req.url.slice(path.length)}`;
  }
  next();
}

function ideaApi() {
  return {
    name: "idea-api",
    configureServer(server) {
      server.middlewares.use(legalPages);
      server.middlewares.use("/api/ideas", ideas);
      server.middlewares.use("/api/contact.php", verifyContact);
    },
    configurePreviewServer(server) {
      server.middlewares.use(legalPages);
      server.middlewares.use("/api/ideas", ideas);
      server.middlewares.use("/api/contact.php", verifyContact);
    }
  };
}

export default defineConfig({
  base: "/",
  plugins: [ideaApi()],
  build: {
    outDir: "dist",
    assetsDir: "assets",
    emptyOutDir: true,
    rollupOptions: {
      input: ["index.html", "product/index.html", "privacy.html", "terms.html"],
      output: {
        entryFileNames: "assets/[name]-[hash]-h2.js",
        chunkFileNames: "assets/[name]-[hash]-h2.js",
        assetFileNames: "assets/[name]-[hash]-h2[extname]"
      }
    }
  }
});
