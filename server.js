import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import express from "express";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || process.env.RENDER_INTERNAL_PORT || 8000);
const NODE_ENV = process.env.NODE_ENV || "production";
const SHUTDOWN_TIMEOUT_MS = 10000;
let shuttingDown = false;

const app = express();

app.use((req, res, next) => {
  const start = Date.now();
  res.once("finish", () => {
    const duration = Date.now() - start;
    console.log(`[http] ${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
});

// COOP/COEP headers required by Scramjet WASM and safe service worker loading.
app.use((req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  next();
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    environment: NODE_ENV,
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

// Serve Scramjet core dist files at /scram/
app.use(
  "/scram",
  express.static(scramjetPath, {
    dotfiles: "ignore",
    immutable: true,
    maxAge: "1d",
  })
);

// Serve Scramjet controller dist at /scramjet-controller/
app.use(
  "/scramjet-controller",
  express.static(resolve(__dirname, "node_modules/@mercuryworkshop/scramjet-controller/dist"), {
    dotfiles: "ignore",
    immutable: true,
    maxAge: "1d",
  })
);

// Serve BareMux dist files at /baremux/
app.use(
  "/baremux",
  express.static(resolve(__dirname, "node_modules/@mercuryworkshop/bare-mux/dist"), {
    dotfiles: "ignore",
    immutable: true,
    maxAge: "1d",
  })
);

// Serve libcurl-transport dist at /libcurl/
app.use(
  "/libcurl",
  express.static(resolve(__dirname, "node_modules/@mercuryworkshop/libcurl-transport/dist"), {
    dotfiles: "ignore",
    immutable: true,
    maxAge: "1d",
  })
);

// Serve epoxy-transport dist at /epoxy/
app.use(
  "/epoxy",
  express.static(resolve(__dirname, "node_modules/@mercuryworkshop/epoxy-transport/dist"), {
    dotfiles: "ignore",
    immutable: true,
    maxAge: "1d",
  })
);

// Serve public/ (Arcadia.html, sw.js, etc.)
app.use(express.static(resolve(__dirname, "public"), { dotfiles: "ignore", index: false }));

// Serve Arcadia.html at root.
app.get("/", (req, res) => {
  res.sendFile(resolve(__dirname, "public/Arcadia.html"));
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Arcadia proxy running on port ${PORT} in ${NODE_ENV} mode`);
});

server.keepAliveTimeout = 5000;
server.headersTimeout = 10000;

server.on("upgrade", (req, socket, head) => {
  if (req.url && req.url.startsWith("/wisp/")) {
    wisp.routeRequest(req, socket, head);
    return;
  }

  socket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
  socket.destroy();
});

server.on("clientError", (error, socket) => {
  console.warn("HTTP client error:", error?.message || error);
  if (!socket.destroyed) {
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
  }
});

function gracefulShutdown(reason = "shutdown", exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.warn(`Arcadia graceful shutdown starting: ${reason}`);

  const forceExit = setTimeout(() => {
    console.error("Graceful shutdown timed out, forcing exit");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close((closeError) => {
    if (closeError) {
      console.error("Error while closing server:", closeError);
      process.exit(1);
      return;
    }

    console.log("Arcadia server closed cleanly");
    clearTimeout(forceExit);
    process.exit(exitCode);
  });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT", 0));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM", 0));

process.on("uncaughtException", (error) => {
  console.error("uncaughtException:", error);
  gracefulShutdown("uncaughtException", 1);
});

process.on("unhandledRejection", (reason) => {
  console.error("unhandledRejection:", reason);
  gracefulShutdown("unhandledRejection", 1);
});
