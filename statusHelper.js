import fs from "fs-extra";
import path from "path";

const IGNORE = [".myrepovault", "node_modules", ".git"];

export async function listWorkingFiles(dir = process.cwd()) {
  let files = [];
  const items = await fs.readdir(dir);

  for (const item of items) {
    if (IGNORE.includes(item)) continue;

    const fullPath = path.join(dir, item);
    const stat = await fs.stat(fullPath);

    if (stat.isDirectory()) {
      files = files.concat(await listWorkingFiles(fullPath));
    } else {
      files.push(path.relative(process.cwd(), fullPath));
    }
  }

  return files;
}
