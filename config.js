import fs from "fs-extra";
import os from "os";
import path from "path";

const CONFIG_DIR = path.join(os.homedir(), ".repovault");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

export async function saveConfig(data) {
  await fs.ensureDir(CONFIG_DIR);
  await fs.writeJson(CONFIG_FILE, data, { spaces: 2 });
}

export async function readConfig() {
  if (!(await fs.pathExists(CONFIG_FILE))) return null;
  return fs.readJson(CONFIG_FILE);
}

export function getConfigPath() {
  return CONFIG_FILE;
}
