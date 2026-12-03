import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";

const rawArgs = process.argv.slice(2);
const mappedArgs = ["dev", "-p", "3000"];
let hasHost = false;

for (let i = 0; i < rawArgs.length; i += 1) {
  const arg = rawArgs[i];
  if (arg === "--host") {
    hasHost = true;
    const next = rawArgs[i + 1];
    if (next && !next.startsWith("-")) {
      mappedArgs.push("-H", next);
      i += 1;
    } else {
      mappedArgs.push("-H", "0.0.0.0");
    }
  } else if (arg.startsWith("--host=")) {
    hasHost = true;
    mappedArgs.push("-H", arg.slice("--host=".length) || "0.0.0.0");
  } else {
    if (arg === "-H" || arg === "--hostname") hasHost = true;
    mappedArgs.push(arg);
  }
}

if (!hasHost) {
  mappedArgs.push("-H", "0.0.0.0");
}

const nets = os.networkInterfaces();
for (const ifaceList of Object.values(nets)) {
  for (const net of ifaceList || []) {
    if (net.family === "IPv4" && !net.internal) {
      console.log(`StitchVilla Network URL: http://${net.address}:3000`);
    }
  }
}

const nextBin = path.resolve(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [nextBin, ...mappedArgs], { stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
