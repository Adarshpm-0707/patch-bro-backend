/*
|--------------------------------------------------------------------------
| SET JWT SECRET FIRST
|--------------------------------------------------------------------------
*/

process.env.JWT_SECRET =
  process.env.JWT_SECRET || "patchbro_jwt_secret_2026";

/*
|--------------------------------------------------------------------------
| IMPORT EXPRESS APP
|--------------------------------------------------------------------------
*/

import app from "./app.js";

/*
|--------------------------------------------------------------------------
| SERVER PORT
|--------------------------------------------------------------------------
*/

const PORT = process.env.PORT || 5000;

console.log("🔑 JWT_SECRET =", process.env.JWT_SECRET);

/*
|--------------------------------------------------------------------------
| START SERVER
|--------------------------------------------------------------------------
*/

const server = app.listen(PORT, () => {
  console.log(`✅ Backend running at http://localhost:${PORT}`);
});

/*
|--------------------------------------------------------------------------
| GRACEFUL SHUTDOWN
|--------------------------------------------------------------------------
*/

const shutdown = (signal) => {
  console.warn(`⚠️ Received ${signal}. Shutting down server...`);

  server.close(() => {
    console.log("🛑 Server closed.");
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

/*
|--------------------------------------------------------------------------
| FATAL ERROR HANDLING
|--------------------------------------------------------------------------
*/

process.on("uncaughtException", (err) => {
  console.error("❌ UNCAUGHT EXCEPTION:", err);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error("❌ UNHANDLED PROMISE REJECTION:", reason);
  process.exit(1);
});