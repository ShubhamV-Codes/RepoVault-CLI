# RepoVault CLI 🚀

RepoVault CLI is a Git-inspired command-line tool that helps you manage repositories, track file changes, create commits, and sync them with a remote RepoVault server.

---

## ✨ Features

- Initialize a local repository
- Stage files (single, multiple, or all)
- Create commits with messages
- View repository status
- Push commits to a remote repository
- Pull latest files from remote
- Revert to previous commits
- Manage remotes (add, list)
- Login with token-based authentication

---

## 📦 Installation

Install Node Package Manager(Important):

```bash
npm install repovault
```
Link CLI globally:
```bash 
repovault link
```
Verify installation:
```bash
repovault --help
```
## 🔐 Login
```bash
repovault login
```
## 📁 Initialize Repository
```bash
repovault init
```
## ➕ Stage Files
```bash
repovault add .

```

## 💾 Commit Changes

```bash
repovault commit -m "message"
```
##📊 Check Status

```bash
repovault status
```

## 🌐 Remote Management

``` bash
repovault remote add origin <url> <name>
```
# #⬆️ Push Commits

```bash
repovault push
```

## ⬇️ Pull Changes

```bash
repovault pull
```

## ⏪ Revert Commit

```bash
repovault revert <commitID>
```
## 📄 MIT License


Copyright (c) 2026 Shubham

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.



****



