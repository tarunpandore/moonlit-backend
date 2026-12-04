import "dotenv/config";
import app from "./app.js";

const port = Number.parseInt(process.env.PORT || "4000", 10);
const server = app.listen(port, "0.0.0.0", () => {
  console.log(`moonlit-backend listening on http://0.0.0.0:${port}`);
});

function shutdown(signal) {
  console.log(`${signal} received, closing server...`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
