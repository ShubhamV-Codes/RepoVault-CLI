#!/usr/bin/env node
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { version } = require("./package.json");

import { Command } from "commander";
import axios from "axios";
import fs from "fs-extra";
import path from "path";
import inquirer from "inquirer";

// Local helpers
import { initRepo, addFiles, commitChanges } from "./localRepo.js";
import { readCommittedFiles } from "./fileReader.js";
import { writeFiles } from "./fileWriter.js";
import { filterFilesByCommit } from "./revertHelper.js";
import { listWorkingFiles } from "./statusHelper.js";
import { saveConfig, readConfig } from "./config.js";

const program = new Command();

program
  .name("repovault")
  .description("RepoVault CLI")
  .version(version);

/* ---------------- CREATE REPO ---------------- */
program
  .command("create-repo <name>")
  .description("Create a new repository")
  .action(async (name) => {
    try {
      const userId = process.env.REPOVAULT_USER;
      if (!userId) {
        console.log("❌ Please set REPOVAULT_USER env variable");
        return;
      }

      const payload = {
        name,
        owner: userId,
        description: "",
        visibility: true,
        issues: [],
        content: [],
      };

      const res = await axios.post(
        "http://localhost:3000/repo/create",
        payload
      );

      console.log("✅ Repository Created");
      console.log("Repository ID:", res.data.repositoryID);
    } catch (err) {
      console.error("❌ Error:", err.response?.data || err.message);
    }
  });

/* ---------------- LOGIN ---------------- */
program
  .command("login")
  .description("Login to RepoVault")
  .action(async () => {
    try {
      const answers = await inquirer.prompt([
        { type: "input", name: "email", message: "Email:" },
        {
          type: "password",
          name: "password",
          message: "Password:",
          mask: "*",
        },
      ]);

      const res = await axios.post("http://localhost:3000/login", answers);
      const { token, userId } = res.data;

      await saveConfig({
        token,
        userId,
        baseUrl: "http://localhost:3000",
      });

      console.log("✅ Login successful");
    } catch (err) {
      console.error("❌ Login failed:", err.response?.data || err.message);
    }
  });

/* ---------------- INIT ---------------- */
program
  .command("init [repoId]")
  .description("Initialize a RepoVault repository")
  .action(async (repoId) => {
    try {
      await initRepo(repoId);
      console.log("✅ RepoVault initialized");
    } catch (err) {
      console.error("❌", err.message);
    }
  });

/* ---------------- ADD ---------------- */
program
  .command("add [files...]")
  .description("Stage files")
  .action(async (files) => {
    try {
      if (!files || files.length === 0) {
        console.log("❌ Specify files or use .");
        return;
      }

      // 🔹 Read .repovaultignore from project root
      const ignorePath = path.join(process.cwd(), ".repovaultignore");
      let ignored = [];

      if (await fs.pathExists(ignorePath)) {
        ignored = (await fs.readFile(ignorePath, "utf-8"))
          .split("\n")
          .map(l => l.trim())
          .filter(Boolean);
      }

      // Always ignore internal repo folder
      ignored.push(".myrepovault");

      let filesToAdd = [];

      if (files.includes(".")) {
        console.log("🔥 NEW IGNORE LOGIC ACTIVE 🔥");

        const walk = async (dir) => {
          const items = await fs.readdir(dir);

          for (const item of items) {
            const full = path.join(dir, item);
            const relPath = path.relative(process.cwd(), full);

            // 🔥 Normalize for Windows + Unix
            const normalized = relPath.replace(/\\/g, "/");

            // 🔥 Ignore if path starts with ignored folder
            if (
              ignored.some((ig) =>
                normalized === ig || normalized.startsWith(ig + "/")
              )
            ) {
              continue;
            }

            const stat = await fs.stat(full);

            if (stat.isDirectory()) {
              await walk(full);
            } else {
              filesToAdd.push(normalized);
            }
          }
        };

        await walk(process.cwd());
      } else {
        filesToAdd = files.filter(f => !ignored.includes(f));
      }

      await addFiles(filesToAdd);

      console.log("✅ Files staged:");
      filesToAdd.forEach((f) => console.log("  +", f));
    } catch (err) {
      console.error("❌", err.message);
    }
  });

/* ---------------- COMMIT ---------------- */
program
  .command("commit")
  .requiredOption("-m, --message <msg>", "Commit message")
  .description("Create a commit")
  .action(async (options) => {
    try {
      const commit = await commitChanges(options.message);
      console.log("✅ Commit created:", commit.id);
    } catch (err) {
      console.error("❌", err.message);
    }
  });

/* ---------------- PUSH ---------------- */
program
  .command("push")
  .description("Push latest commit")
  .action(async () => {
    try {
      const repoDir = path.join(process.cwd(), ".myrepovault");
      if (!(await fs.pathExists(repoDir))) {
        console.log("❌ Run repovault init first");
        return;
      }

      const configPath = path.join(repoDir, "config.json");
      const commitsPath = path.join(repoDir, "commits.json");

      if (!(await fs.pathExists(configPath))) {
        console.log("❌ Config file not found");
        return;
      }

      if (!(await fs.pathExists(commitsPath))) {
        console.log("❌ No commits file found");
        return;
      }

      const config = await fs.readJson(configPath);
      const commits = await fs.readJson(commitsPath);

      if (!commits.commits || commits.commits.length === 0) {
        console.log("❌ No commits found. Create a commit first with: repovault commit -m 'message'");
        return;
      }

      const remote = config.remotes?.origin;
      if (!remote) {
        console.log(
          "❌ No remote configured.\n👉 Run: repovault remote add origin <url> <repoId>"
        );
        return;
      }

      const lastCommit = commits.commits.at(-1);
      
      console.log(`📦 Preparing to push commit: ${lastCommit.id}`);
      console.log(`📝 Commit message: ${lastCommit.message}`);
      console.log(`📁 Files in commit: ${lastCommit.files.length}`);

      // 🔥 Read actual file contents
      const filesWithContent = await readCommittedFiles(lastCommit.files);
      
      if (!filesWithContent || filesWithContent.length === 0) {
        console.log("❌ No files to push");
        return;
      }

      // 🔥 CRITICAL: Transform to match server format
      // Server expects: { filename, content, size }
      const files = filesWithContent.map(f => ({
        filename: f.path,  // Server expects 'filename', not 'path'
        content: f.content,
        size: f.content.length
      }));

      console.log(`📤 Pushing ${files.length} files...`);
      console.log(`🔍 Files:`, files.map(f => `${f.filename} (${f.size} bytes)`).join(', '));

      let headers = {
        "Content-Type": "application/json"
      };
      
      try {
        const auth = await readConfig();
        if (auth && auth.token) {
          headers.Authorization = `Bearer ${auth.token}`;
        }
      } catch (err) {
        console.log("⚠️  No auth token found, pushing without authentication");
      }

      const response = await axios.post(
        `${remote.url}/repo/${remote.repoId}/push`,
        { files },
        { 
          headers,
          timeout: 30000,
          validateStatus: function (status) {
            return status < 500;
          }
        }
      );

      if (response.status >= 200 && response.status < 300) {
        console.log(`✅ Successfully pushed to ${remote.url}`);
        console.log(`📊 Repository ID: ${remote.repoId}`);
        if (response.data) {
          console.log(`📋 Server response:`, response.data);
        }
      } else {
        console.error(`❌ Push failed with status ${response.status}`);
        console.error(`📋 Response:`, response.data);
      }
      
    } catch (err) {
      console.error("❌ Push failed:");
      
      if (err.response) {
        console.error(`   Status: ${err.response.status}`);
        console.error(`   Message: ${err.response.data?.message || JSON.stringify(err.response.data)}`);
      } else if (err.request) {
        console.error("   No response from server.");
        console.error("   ⚠️  Is the server running on the configured URL?");
      } else if (err.code === 'ECONNREFUSED') {
        console.error("   Connection refused. Server is not running.");
      } else if (err.code === 'ETIMEDOUT') {
        console.error("   Request timed out. Server took too long to respond.");
      } else {
        console.error(`   ${err.message}`);
      }
    }
  });

/* ---------------- PULL ---------------- */
program
  .command("pull")
  .description("Pull latest files")
  .action(async () => {
    try {
      const repoDir = path.join(process.cwd(), ".myrepovault");
      if (!(await fs.pathExists(repoDir))) {
        console.log("❌ Run repovault init first");
        return;
      }

      const localConfig = await fs.readJson(
        path.join(repoDir, "config.json")
      );
      const auth = await readConfig();

      console.log("📥 Pulling from repository...");

      const res = await axios.get(
        `${auth.baseUrl}/repo/${localConfig.repoId}/pull`,
        {
          headers: { Authorization: `Bearer ${auth.token}` },
        }
      );

      const files = res.data.files || [];
      
      console.log(`📦 Received ${files.length} files`);
      
      // Transform server format back to local format
      const transformedFiles = files.map(f => ({
        path: f.filename,  // Convert filename back to path
        content: f.content
      }));

      await writeFiles(transformedFiles);
      console.log("✅ Pull successful");
    } catch (err) {
      console.error("❌ Pull failed:", err.response?.data || err.message);
    }
  });

/* ---------------- REVERT ---------------- */
program
  .command("revert <commitId>")
  .description("Revert to a commit")
  .action(async (commitId) => {
    try {
      const repoDir = path.join(process.cwd(), ".myrepovault");
      const commits = await fs.readJson(
        path.join(repoDir, "commits.json")
      );

      const commit = commits.commits.find((c) => c.id === commitId);
      if (!commit) {
        console.log("❌ Commit not found");
        return;
      }

      const localConfig = await fs.readJson(
        path.join(repoDir, "config.json")
      );
      const auth = await readConfig();

      const res = await axios.get(
        `${auth.baseUrl}/repo/${localConfig.repoId}/pull`,
        {
          headers: { Authorization: `Bearer ${auth.token}` },
        }
      );

      const files = filterFilesByCommit(res.data.files, commit.files);
      await writeFiles(files);

      console.log("✅ Reverted to commit:", commitId);
    } catch (err) {
      console.error("❌", err.message);
    }
  });

/* ---------------- STATUS ---------------- */
program
  .command("status")
  .description("Show repo status")
  .action(async () => {
    try {
      const repoDir = path.join(process.cwd(), ".myrepovault");
      const staging = await fs.readJson(
        path.join(repoDir, "staging.json")
      );
      const commits = await fs.readJson(
        path.join(repoDir, "commits.json")
      );

      const lastCommit = commits.commits.at(-1);
      const committed = lastCommit ? lastCommit.files : [];
      const working = await listWorkingFiles();

      const untracked = working.filter(
        (f) => !staging.files.includes(f) && !committed.includes(f)
      );

      console.log("Staged files:");
      staging.files.forEach((f) => console.log("  +", f));

      console.log("\nUntracked files:");
      untracked.forEach((f) => console.log("  -", f));
    } catch (err) {
      console.error("❌", err.message);
    }
  });

/* ---------------- REMOTE ---------------- */
const remoteCmd = program
  .command("remote")
  .description("Manage remotes");

/* remote add */
remoteCmd
  .command("add <name> <url> <repoId>")
  .description("Add a remote repository")
  .action(async (name, url, repoId) => {
    const repoDir = path.join(process.cwd(), ".myrepovault");
    const configPath = path.join(repoDir, "config.json");

    if (!(await fs.pathExists(configPath))) {
      console.log("❌ Run repovault init first");
      return;
    }

    const config = await fs.readJson(configPath);

    config.remotes ??= {};
    config.remotes[name] = {
      url,
      repoId,
    };

    // Also set the main repoId if not already set
    if (!config.repoId) {
      config.repoId = repoId;
    }

    await fs.writeJson(configPath, config, { spaces: 2 });
    console.log(`✅ Remote '${name}' added`);
  });

/* remote list (default) */
remoteCmd.action(async () => {
  const configPath = path.join(
    process.cwd(),
    ".myrepovault",
    "config.json"
  );

  if (!(await fs.pathExists(configPath))) {
    console.log("❌ Run repovault init first");
    return;
  }

  const config = await fs.readJson(configPath);
  const remotes = config.remotes || {};

  if (!Object.keys(remotes).length) {
    console.log("No remotes configured");
    return;
  }

  Object.entries(remotes).forEach(([name, r]) => {
    console.log(`${name}\t${r.url}/repo/${r.repoId}`);
  }); 
});

program.parse();