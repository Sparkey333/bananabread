const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { runAutomationCycle } = require('../scripts/automate-core');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..');
const DATA_DIR = path.join(ROOT, 'data');
const STATE_FILE = path.join(DATA_DIR, 'runtime-state.json');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

function ensureData() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(path.join(DATA_DIR, 'pulse'))) {
    fs.mkdirSync(path.join(DATA_DIR, 'pulse'), { recursive: true });
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#071018',
    title: 'BananaBread Premium Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(ROOT, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.handle('studio:loadProjects', async () => {
  ensureData();
  const raw = fs.readFileSync(PROJECTS_FILE, 'utf8');
  return JSON.parse(raw);
});

ipcMain.handle('studio:saveState', async (_evt, state) => {
  ensureData();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  if (state?.sessions?.length) {
    for (const session of state.sessions) {
      if (!session?.game) continue;
      fs.writeFileSync(
        path.join(DATA_DIR, 'pulse', `${session.game}.json`),
        JSON.stringify(session, null, 2)
      );
    }
  }
  return { ok: true, path: STATE_FILE };
});

ipcMain.handle('studio:runAutomation', async () => {
  ensureData();
  const result = runAutomationCycle({
    projectsFile: PROJECTS_FILE,
    stateFile: STATE_FILE,
    repoRoot: REPO,
  });
  return result;
});

ipcMain.handle('studio:paths', async () => ({
  root: ROOT,
  repo: REPO,
  data: DATA_DIR,
  games: path.join(REPO, 'games'),
}));

app.whenReady().then(() => {
  ensureData();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
