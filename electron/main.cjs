const { app, BrowserWindow } = require("electron");
const { spawn } = require("node:child_process");
const path = require("node:path");
const http = require("node:http");

const PORT = Number(process.env.PORT || 3210);
const HOST = "127.0.0.1";
let serverProcess;
let mainWindow;

function waitForServer(url, attempts = 60) {
  return new Promise((resolve, reject) => {
    let remaining = attempts;
    const probe = () => {
      const request = http.get(url, (response) => {
        response.resume();
        resolve();
      });
      request.on("error", () => {
        if (--remaining <= 0) reject(new Error("The Civilisation.One Hub server did not start."));
        else setTimeout(probe, 500);
      });
      request.setTimeout(1000, () => request.destroy());
    };
    probe();
  });
}

async function startServer() {
  const appRoot = app.getAppPath();
  const packagedRoot = appRoot.endsWith(".asar")
    ? path.join(path.dirname(appRoot), "app.asar.unpacked")
    : appRoot;
  const serverPath = path.join(packagedRoot, ".next", "standalone", "server.js");
  serverProcess = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      HOSTNAME: HOST,
      PORT: String(PORT),
      NODE_ENV: "production",
    },
    stdio: "ignore",
  });
  serverProcess.on("exit", (code) => {
    if (!app.isQuitting && code !== 0) console.error("Hub server exited:", code);
  });
  await waitForServer(`http://${HOST}:${PORT}/hub`);
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "Civilisation.One",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  await mainWindow.loadURL(`http://${HOST}:${PORT}/hub`);
}

app.whenReady().then(async () => {
  try {
    await startServer();
    await createWindow();
  } catch (error) {
    console.error(error);
    app.quit();
  }
});

app.on("before-quit", () => {
  app.isQuitting = true;
  if (serverProcess && !serverProcess.killed) serverProcess.kill("SIGTERM");
});
app.on("window-all-closed", () => app.quit());
