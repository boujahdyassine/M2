# M2 — Native YouTube Music Desktop Client (Windows 10)

M2 is a hardened, self-compiled Windows 10 desktop build of the open-source Rust YouTube Music client (`v0.4.2`).

## Account Safety Hardening Applied

- **No upstream auto-updates**: Background update checks and silent binary execution from third-party GitHub releases are disabled so nothing can overwrite your self-compiled `M2.exe`.
- **Fail-closed download verification**: The installer updater verification path refuses any binary without a matching SHA-256 digest.
- **Strict HTTPS YouTube/Google domain checks**: Playback stats requests and resumable uploads verify the target URL uses `https://` on an allowed YouTube/Google host before attaching session cookies or `SAPISIDHASH` authorization headers.
- **Native Windows Credential Storage**: Google cookies are stored in Windows Credential Manager (with Windows DPAPI fallback) under the `M2` service name, never in plain text.

## Building for Windows 10 on GitHub Actions

1. Push this repository to your GitHub account.
2. Open the **Actions** tab in GitHub and select **Build M2 for Windows 10**.
3. Click **Run workflow** (or push to `main`).
4. When the workflow finishes, download the **`M2-Windows10-x64`** artifact containing:
   - `M2-setup-0.4.2.exe` — Windows 10/11 64-bit installer
   - `M2-portable-0.4.2.zip` — Portable build (`M2.exe` + `portable.txt`)
   - `SHA256SUMS.txt` — File checksums
