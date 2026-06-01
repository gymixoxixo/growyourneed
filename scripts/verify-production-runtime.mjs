import { access } from "node:fs/promises";
import { once } from "node:events";
import { spawn } from "node:child_process";
import path from "node:path";

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const baseUrl = process.env.PRODUCTION_AUDIT_BASE_URL || "http://localhost:5100";
const playwrightHeadless = process.env.PLAYWRIGHT_HEADLESS || "1";
const healthUrl = `${baseUrl}/api/health/ready`;
const requiredProductionEnvKeys = [
  "DB_CLIENT",
  "PG_CONNECTION_STRING",
  "REDIS_URL",
  "STORAGE_DRIVER",
  "AWS_S3_BUCKET",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "SMTP_HOST",
  "STRIPE_SECRET_KEY",
  "STRIPE_PUBLISHABLE_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "SENTRY_DSN",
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

  throw new Error(`Timed out waiting for production audit server at ${healthUrl}`);
}

function hasEnterpriseProductionEnv() {
  return (
    process.env.DB_CLIENT === "pg" &&
    process.env.STORAGE_DRIVER === "s3" &&
    requiredProductionEnvKeys.every((key) => {
      const value = process.env[key];
      return typeof value === "string" && value.trim().length > 0;
    })
  );
}

async function runBuildIfNeeded() {
  try {
    await access(path.join(process.cwd(), "dist", "index.html"));
  } catch {
    const child = spawn(npmCommand, ["run", "build"], {
      cwd: process.cwd(),
      stdio: "inherit",
      shell: process.platform === "win32",
    });

    const [code, signal] = await once(child, "exit");
    if (code !== 0) {
      throw new Error(
        `build failed with ${signal ? `signal ${signal}` : `exit code ${code}`}`,
      );
    }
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

async function verifyFailFastWithoutProductionDependencies(port) {
  console.log(
    "Enterprise production environment variables are not set; verifying fail-fast startup instead of full production smoke.",
  );

  const output = [];
  const serverProcess = spawn(npmCommand, ["run", "start"], {
    cwd: process.cwd(),
    shell: process.platform === "win32",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: port,
      JWT_SECRET: process.env.JWT_SECRET || "runtime-audit-production-secret",
      SESSION_SECRET:
        process.env.SESSION_SECRET || "runtime-audit-session-secret",
      SEED_DEMO_ACCOUNTS: "false",
    },
  });

  serverProcess.stdout?.on("data", (chunk) => {
    const text = chunk.toString();
    output.push(text);
    process.stdout.write(text);
  });
  serverProcess.stderr?.on("data", (chunk) => {
    const text = chunk.toString();
    output.push(text);
    process.stderr.write(text);
  });

  const [code, signal] = await once(serverProcess, "exit");
  const combinedOutput = output.join("");

  if (code === 0) {
    throw new Error(
      "Production server unexpectedly started without the required enterprise environment variables.",
    );
  }

  if (!combinedOutput.includes("FATAL production configuration error(s):")) {
    throw new Error(
      `Production startup failed, but not with the expected fail-fast config error (${signal ? `signal ${signal}` : `exit code ${code}`}).`,
    );
  }

  console.log("Production fail-fast guard behaved correctly.");
}

async function main() {
  await runBuildIfNeeded();

  const url = new URL(baseUrl);
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  let serverProcess = null;
  const canRunFullProductionSmoke = hasEnterpriseProductionEnv();

  if (!canRunFullProductionSmoke) {
    await verifyFailFastWithoutProductionDependencies(port);
    return;
  }

  if (await isHealthy()) {
    console.log(`Reusing existing production audit server at ${baseUrl}`);
  } else {
    console.log(`Starting production audit server at ${baseUrl}`);
    serverProcess = spawn(npmCommand, ["run", "start"], {
      cwd: process.cwd(),
      stdio: "inherit",
      shell: process.platform === "win32",
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: port,
        JWT_SECRET: process.env.JWT_SECRET || "runtime-audit-production-secret",
        SESSION_SECRET:
          process.env.SESSION_SECRET || "runtime-audit-session-secret",
        SEED_DEMO_ACCOUNTS: "true",
      },
      detached: process.platform !== "win32",
    });

    await waitForHealth();
  }

  try {
    const child = spawn(npmCommand, ["run", "audit:runtime-browser"], {
      cwd: process.cwd(),
      stdio: "inherit",
      shell: process.platform === "win32",
      env: {
        ...process.env,
        AUDIT_BASE_URL: baseUrl,
        RUNTIME_AUDIT_MODE: "prod",
        PLAYWRIGHT_HEADLESS: playwrightHeadless,
      },
    });

    const [code, signal] = await once(child, "exit");
    if (code !== 0) {
      throw new Error(
        `audit:runtime-prod failed with ${signal ? `signal ${signal}` : `exit code ${code}`}`,
      );
    }
  } finally {
    await stopServer(serverProcess);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
