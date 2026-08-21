import { spawn } from "node:child_process";
import { once } from "node:events";

const packageManagerCommand = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const baseUrl = process.env.AUDIT_BASE_URL || "http://localhost:5102";
const healthUrl = `${baseUrl}/api/health`;
const playwrightHeadless = process.env.PLAYWRIGHT_HEADLESS || "1";
const shouldReuseExistingServer = Boolean(process.env.AUDIT_BASE_URL);
const auditScripts = [
  "audit:runtime-dev",
  "audit:role-logins",
  "audit:role-boundary-ui",
  "audit:admin-ui",
  "audit:parent-api",
  "audit:parent-ui",
  "audit:student-api",
  "audit:student-ui",
  "audit:teacher-api",
  "audit:teacher-ui",
  "audit:provider-ui",
  "audit:individual-ui",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function isHealthy() {
  try {
    const response = await fetch(healthUrl);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForHealth(timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isHealthy()) {
      return;
    }
    await sleep(1500);
  }

  throw new Error(`Timed out waiting for audit server at ${healthUrl}`);
}

async function runScript(scriptName) {
  console.log(`\n>>> Running ${scriptName}`);
  const child = spawn(packageManagerCommand, ["run", scriptName], {
    cwd: process.cwd(),
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      AUDIT_BASE_URL: baseUrl,
      PLAYWRIGHT_HEADLESS: playwrightHeadless,
    },
  });

  const [code, signal] = await once(child, "exit");
  if (code !== 0) {
    throw new Error(
      `${scriptName} failed with ${signal ? `signal ${signal}` : `exit code ${code}`}`,
    );
  }
}

async function stopServer(serverProcess) {
  if (!serverProcess || serverProcess.exitCode !== null) return;

  if (process.platform === "win32") {
    const killer = spawn("taskkill", ["/pid", String(serverProcess.pid), "/t", "/f"], {
      stdio: "inherit",
    });
    await once(killer, "exit");
    return;
  }

  process.kill(-serverProcess.pid, "SIGTERM");
  await once(serverProcess, "exit");
}

async function main() {
  let serverProcess = null;

  if (shouldReuseExistingServer && (await isHealthy())) {
    console.log(`Reusing existing audit server at ${baseUrl}`);
  } else {
    console.log(`Starting audit server at ${baseUrl}`);
    const url = new URL(baseUrl);
    const port = url.port || (url.protocol === "https:" ? "443" : "80");
    const hmrPort = String(Number(port) + 1000);
    serverProcess = spawn(packageManagerCommand, ["run", "dev"], {
      cwd: process.cwd(),
      stdio: "inherit",
      shell: process.platform === "win32",
      env: {
        ...process.env,
        PORT: port,
        VITE_HMR_PORT: hmrPort,
        DISABLE_RATE_LIMITS: "true",
        SEED_DEMO_ACCOUNTS: process.env.SEED_DEMO_ACCOUNTS || "true",
      },
      detached: process.platform !== "win32",
    });
    await waitForHealth();
  }

  try {
    for (const scriptName of auditScripts) {
      await runScript(scriptName);
    }
  } finally {
    await stopServer(serverProcess);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
