import fs from "fs-extra";
import path from "path";

export async function readCommittedFiles(filePaths) {
  const result = [];

  for (const file of filePaths) {
    const fullPath = path.join(process.cwd(), file);
    const stat = await fs.stat(fullPath);

    if (stat.isDirectory()) continue;

    result.push({
      filename: path.basename(file),
      path: file,
      content: await fs.readFile(fullPath, "utf-8"),
      fileType: path.extname(file).replace(".", "") || "txt",
      size: stat.size,
    });
  }

  return result;
}
