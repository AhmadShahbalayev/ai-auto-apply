// Compatibility alias for people who explicitly start the dashboard manually.
// No sleep inhibitor, browser launch, or application execution.
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
let server;
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.once(signal, () => {
    stopping = true;
    void server?.close();
  });
}
try {
  server = await createServer({ root, server: { host: "127.0.0.1" } });
  if (!stopping) await server.listen();
  if (stopping) await server.close();
  else server.printUrls();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
  await server?.close();
}
