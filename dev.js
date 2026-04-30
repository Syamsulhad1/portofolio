const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");

const isWindows = process.platform === "win32";
const pythonCommand = isWindows ? "python" : "python3";
const tailwindCli = path.join(
  __dirname,
  "node_modules",
  "@tailwindcss",
  "cli",
  "dist",
  "index.mjs"
);
const basePort = 5173;

const children = [];

function findAvailablePort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once("error", () => {
      resolve(findAvailablePort(port + 1));
    });

    server.once("listening", () => {
      server.close(() => resolve(port));
    });

    server.listen(port);
  });
}

function run(command, args, label) {
  const child = spawn(command, args, {
    cwd: __dirname,
    shell: false,
    stdio: ["inherit", "pipe", "pipe"],
  });

  child.stdout.on("data", (data) => {
    process.stdout.write(`[${label}] ${data}`);
  });

  child.stderr.on("data", (data) => {
    process.stderr.write(`[${label}] ${data}`);
  });

  child.on("exit", (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });

  children.push(child);
  return child;
}

async function main() {
  const port = await findAvailablePort(basePort);

  console.log(`Starting dev server...`);
  console.log(`Open: http://localhost:${port}`);
  console.log(`Press Ctrl+C to stop.`);

  run(
    process.execPath,
    [tailwindCli, "-i", "./src/input.css", "-o", "./style.css", "--watch"],
    "tailwind"
  );

  run(pythonCommand, ["-m", "http.server", String(port)], "server");
}

function stop() {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit();
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

main();
