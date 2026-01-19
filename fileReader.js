// fileReader.js
import fs from "fs-extra";
import path from "path";

export async function readCommittedFiles(filePaths) {
  const filesWithContent = [];
  
  for (const filePath of filePaths) {
    try {
      const fullPath = path.join(process.cwd(), filePath);
      
      // Check if file exists
      if (!(await fs.pathExists(fullPath))) {
        console.warn(`⚠️  File not found: ${filePath}`);
        continue;
      }
      
      const content = await fs.readFile(fullPath, 'utf-8');
      
      filesWithContent.push({
        path: filePath,
        content: content
      });
    } catch (err) {
      console.warn(`⚠️  Could not read file ${filePath}: ${err.message}`);
    }
  }
  
  return filesWithContent;
}