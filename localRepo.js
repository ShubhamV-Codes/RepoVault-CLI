import fs from "fs-extra";
import path from "path";
import crypto from "crypto";




const REPO_DIR = ".myrepovault";

export async function initRepo(repoId) {
  const repoPath = path.join(process.cwd(), REPO_DIR);

  if (await fs.pathExists(repoPath)) {
    throw new Error("Repository already initialized");
  }

  await fs.ensureDir(repoPath);

  await fs.writeJson(path.join(repoPath, "config.json"), {
    repoId,
    initializedAt: new Date().toISOString(),
  });

  await fs.writeJson(path.join(repoPath, "staging.json"), {
    files: [],
  });

  await fs.writeJson(path.join(repoPath, "commits.json"), {
    commits: [],
  });
}




export async function addFiles(pathsToAdd) {
  const repoPath = path.join(process.cwd(), REPO_DIR);
  const stagingPath = path.join(repoPath, "staging.json");

  if (!(await fs.pathExists(repoPath))) {
    throw new Error("Not a RepoVault repository. Run repovault init first.");
  }

  const staging = await fs.readJson(stagingPath);

  for (const filePath of pathsToAdd) {
    if (!staging.files.includes(filePath)) {
      staging.files.push(filePath);
    }
  }

  await fs.writeJson(stagingPath, staging, { spaces: 2 });
}




export async function commitChanges(message) {
  const repoPath = path.join(process.cwd(), REPO_DIR);

  if (!(await fs.pathExists(repoPath))) {
    throw new Error("Not a RepoVault repository. Run repovault init first.");
  }

  const stagingPath = path.join(repoPath, "staging.json");
  const commitsPath = path.join(repoPath, "commits.json");

  const staging = await fs.readJson(stagingPath);

  if (staging.files.length === 0) {
    throw new Error("No files staged. Use repovault add first.");
  }

  const commit = {
    id: crypto.randomBytes(4).toString("hex"),
    message,
    files: staging.files,
    timestamp: new Date().toISOString(),
  };

  const commits = await fs.readJson(commitsPath);
  commits.commits.push(commit);

  await fs.writeJson(commitsPath, commits, { spaces: 2 });

  // clear staging
  await fs.writeJson(stagingPath, { files: [] }, { spaces: 2 });

  return commit;
}
