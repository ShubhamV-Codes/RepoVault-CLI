import fs from "fs-extra";
import path from "path";

export async function writeFiles(files) {
  for (const file of files) {
    const fullPath = path.join(process.cwd(), file.path);

    await fs.ensureDir(path.dirname(fullPath));
    await fs.writeFile(fullPath, file.content, "utf-8");
  }
}
