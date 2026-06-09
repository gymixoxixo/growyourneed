import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import path from "node:path";

const port = process.env.E2E_PORT || "4173";
const pnpmCliCandidates = [
  process.env.npm_execpath,
  process.env.APPDATA
    ? path.join(process.env.APPDATA, "npm", "node_modules", "pnpm", "bin", "pnpm.cjs")
    : undefined,
  process.env.PNPM_HOME
    ? path.join(process.env.PNPM_HOME, "node_modules", "pnpm", "bin", "pnpm.cjs")
    : undefined,
].filter((candidate) => candidate?.toLowerCase().includes("pnpm") && existsSync(candidate));
const pnpmCliPath = pnpmCliCandidates[0];

function spawnPnpm(args) {
  const command = pnpmCliPath ? process.execPath : process.platform === "win32" ? "pnpm" : "pnpm";
  const commandArgs = pnpmCliPath ? [pnpmCliPath, ...args] : args;

  return spawn(command, commandArgs, {
    cwd: process.cwd(),
    stdio: "inherit",
    shell: !pnpmCliPath && process.platform === "win32",
  });
}

async function runBuild() {
  const build = spawnPnpm(["run", "build"]);
  const [code, signal] = await once(build, "exit");

  if (code !== 0) {
    throw new Error(`Web build failed with ${signal ? `signal ${signal}` : `exit code ${code}`}`);
  }
}

async function waitForPreviewReady(childProcess) {
  const url = `http://127.0.0.1:${port}/login`;
  const deadline = Date.now() + 120_000;
  let lastErrorMessage = "";

  while (Date.now() < deadline) {
    if (childProcess.exitCode !== null) {
      throw new Error(
        `Web preview exited before becoming ready with code ${childProcess.exitCode}`,
      );
    }

    try {
      const response = await fetch(url, { method: "HEAD" });
      if (response.status < 500) {
        process.stdout.write(`EDUFLOW_PREVIEW_READY ${url}\n`);
        return;
      }
      lastErrorMessage = `HTTP ${response.status}`;
    } catch (error) {
      lastErrorMessage = error instanceof Error ? error.message : String(error);
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
  }

  throw new Error(`Web preview did not become ready at ${url}: ${lastErrorMessage}`);
}

await runBuild();

const preview = spawnPnpm([
  "--filter",
  "@eduflow/web",
  "preview",
  "--host",
  "127.0.0.1",
  "--port",
  port,
]);

const stopPreview = () => {
  if (!preview.killed) {
    preview.kill();
  }
};

process.on("SIGINT", stopPreview);
process.on("SIGTERM", stopPreview);

await waitForPreviewReady(preview);

const [code, signal] = await once(preview, "exit");
if (code !== 0 && signal === null) {
  throw new Error(`Web preview failed with exit code ${code}`);
}
