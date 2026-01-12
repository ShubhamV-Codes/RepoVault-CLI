export function filterFilesByCommit(allFiles, commitFiles) {
  const set = new Set(commitFiles);
  return allFiles.filter((f) => set.has(f.path));
}
