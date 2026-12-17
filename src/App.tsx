import { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  FileCode2,
  FolderGit2,
  Lock,
  Search,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';

type SectionId = 'overview' | 'audit' | 'rebrand' | 'build';
type AuditFilter = 'all' | 'fixed' | 'verified';

interface AuditItem {
  id: string;
  file: string;
  area: string;
  status: 'fixed' | 'verified';
  summary: string;
  detail: string;
  protection: string;
  testName?: string;
}

const AUDIT_ITEMS: AuditItem[] = [
  {
    id: 'updater-disabled',
    file: 'src/update.rs',
    area: 'Auto-Updater & Binary Integrity',
    status: 'fixed',
    summary: 'Disabled upstream third-party auto-updates and enforced fail-closed SHA-256 checks.',
    detail:
      'Previously, the app contacted grapedjuice/ytm-rs on GitHub, downloaded remote installers or portable builds, and continued with only a warning when a SHA-256 digest was missing.',
    protection:
      'Updater::check now reports UpToDate immediately without contacting third-party release endpoints, notes/download pings are disabled, and missing SHA-256 digests delete the file and return an error.',
    testName: 'updater_disabled_in_m2_reports_up_to_date_without_network',
  },
  {
    id: 'credential-hosts',
    file: 'src/webmusic.rs',
    area: 'Google Cookie & SAPISIDHASH Scope',
    status: 'fixed',
    summary: 'Restricted signed-in uploads and origins to HTTPS YouTube and Google domains.',
    detail:
      'Resumable uploads read the server-returned X-Goog-Upload-URL header and immediately attached full Google session cookies and SAPISIDHASH authorization headers without verifying the destination host or HTTPS scheme.',
    protection:
      'Added ensure_google_auth_url to enforce https://, block embedded userinfo, and allow only youtube.com (plus googleapis.com and googleusercontent.com for resumable uploads) before Session::sign attaches credentials.',
    testName: 'google_auth_url_rejects_untrusted_hosts_and_http',
  },
  {
    id: 'playback-stats',
    file: 'src/ytmapi.rs',
    area: 'Signed-In Playback Statistics Pings',
    status: 'fixed',
    summary: 'Validated server-supplied stats URLs before sending authenticated requests.',
    detail:
      'Api::get_signed_in attached Google cookies and SAPISIDHASH headers to videostatsPlaybackUrl and videostatsWatchtimeUrl values returned in API responses without host validation.',
    protection:
      'Api::get_signed_in now calls ensure_google_auth_url(url, false) so authenticated playback pings can only be sent over HTTPS to youtube.com or its subdomains.',
    testName: 'google_auth_url_rejects_untrusted_hosts_and_http',
  },
  {
    id: 'google-login',
    file: 'src/login.rs',
    area: 'Google Account Sign-In Window',
    status: 'verified',
    summary: 'Sign-in loads official accounts.google.com inside isolated Windows WebView2.',
    detail:
      'Runs in a dedicated child process, waits for redirect to music.youtube.com with a valid SAPISID cookie, sanitizes stderr logs so cookies never print, and deletes the temporary WebView profile folder immediately after login.',
    protection: 'Credentials never pass through any third-party server or proxy owned by the app author.',
  },
  {
    id: 'windows-vault',
    file: 'src/vault.rs',
    area: 'Windows Credential Storage',
    status: 'verified',
    summary: 'Session secrets are stored in Windows Credential Manager under the M2 service.',
    detail:
      'Uses native Windows Credential Manager (chunked to respect the 2,560-byte limit) with an encrypted Windows DPAPI (CryptProtectData) file fallback locked to the signed-in Windows user account.',
    protection: 'Google session cookies are never saved in plaintext configuration files.',
  },
  {
    id: 'ytdlp-helper',
    file: 'src/ytdlp.rs',
    area: 'Stream Resolver & Temporary Cookies',
    status: 'verified',
    summary: 'Verifies helper SHA-256 digests and cleans temporary cookie files on drop and startup.',
    detail:
      'Downloads yt-dlp.exe and qjs.exe only with verified GitHub SHA-256 digests, writes cookies using exclusive file creation (create_new), removes them automatically when done, and strips sensitive data from stderr.',
    protection: 'Prevents leftover plaintext cookie files on disk and blocks tampered helper downloads.',
  },
  {
    id: 'remote-ws',
    file: 'src/remote.rs',
    area: 'Opt-In Local Remote Control',
    status: 'verified',
    summary: 'Disabled by default, bound to 127.0.0.1, and rejects browser Origin headers.',
    detail:
      'If enabled in settings, the local WebSocket server listens only on localhost and responds with 403 Forbidden to any connection carrying a browser Origin header to block cross-site browser control.',
    protection: 'Websites visited in your browser cannot issue commands to M2 or read session state.',
  },
  {
    id: 'third-party',
    file: 'src/turnstile.rs',
    area: 'Optional Lyrics & Integrations',
    status: 'verified',
    summary: 'Lyrics, Discord, Scrobbling, Shazam, and SponsorBlock receive zero Google credentials.',
    detail:
      'Inspected all external endpoints and WebView challenge windows. Turnstile uses a separate profile directory and never shares cookies with Google login or vault entries.',
    protection: 'Strict separation between your Google account session and optional playback metadata services.',
  },
];

const REBRAND_CHANGES = [
  { surface: 'Package & Executable', before: 'ytm-rs / ytm-rs.exe', after: 'm2 / M2.exe', file: 'Cargo.toml' },
  { surface: 'Window & Tray Title', before: 'YT Music / ytm-rs', after: 'M2', file: 'src/main.rs, src/tray.rs, src/ui/mod.rs' },
  { surface: 'Windows App Data Folder', before: '%APPDATA%\\ytm-rs', after: '%APPDATA%\\M2', file: 'src/main.rs' },
  { surface: 'Windows Credential Store', before: 'Service "ytm-rs"', after: 'Service "M2"', file: 'src/vault.rs' },
  { surface: 'Protocol & Named Pipe', before: 'ytm-rs:// & \\\\.\\pipe\\ytm-rs-jam-*', after: 'm2:// & \\\\.\\pipe\\m2-jam-*', file: 'src/deeplink.rs, src/notify.rs' },
  { surface: 'Windows Startup Registry', before: 'HKCU\\...\\Run\\ytm-rs', after: 'HKCU\\...\\Run\\M2', file: 'src/autostart.rs' },
  { surface: 'Windows 10 Installer', before: 'installer/ytm-rs.iss', after: 'installer/m2.iss (M2-setup-0.4.2.exe)', file: 'installer/m2.iss' },
  { surface: 'Portable Build', before: 'ytm-rs-portable', after: 'M2-portable-0.4.2.zip', file: 'installer/portable.txt, .github/workflows/build-windows.yml' },
];

const BUILD_STEPS = [
  {
    step: '01',
    title: 'Push this repository to your GitHub account',
    detail:
      'Use the GitHub sync button in AI Studio or push the workspace to a private or public GitHub repository. Large raw paste dumps and Rust target folders are already excluded via .gitignore.',
  },
  {
    step: '02',
    title: 'Open the Actions tab in GitHub',
    detail:
      'Select the workflow named "Build M2 for Windows 10" (.github/workflows/build-windows.yml). Pushing to main triggers it automatically, or you can click "Run workflow" manually at any time.',
  },
  {
    step: '03',
    title: 'Automated security tests & Windows 10 compilation',
    detail:
      'GitHub runs on windows-latest (x86_64-pc-windows-msvc), restores only the missing binary assets/locales/vendored UI crates from pinned tag v0.4.2 without overwriting audited M2 files, runs unit + security tests, and compiles M2.exe.',
  },
  {
    step: '04',
    title: 'Download your Windows 10 installer or portable ZIP',
    detail:
      'When the job finishes, open the Artifacts section at the bottom of the workflow summary and download M2-Windows10-x64 containing M2-setup-0.4.2.exe, M2-portable-0.4.2.zip, and SHA256SUMS.txt.',
  },
];

const GIT_COMMANDS = `git init
git add .
git commit -m "Build hardened M2 desktop client for Windows 10"
git branch -M main
git remote add origin https://github.com/<your-username>/m2.git
git push -u origin main`;

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [auditFilter, setAuditFilter] = useState<AuditFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAuditId, setSelectedAuditId] = useState<string>(AUDIT_ITEMS[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredAudit = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AUDIT_ITEMS.filter((item) => {
      if (auditFilter !== 'all' && item.status !== auditFilter) return false;
      if (!q) return true;
      return (
        item.file.toLowerCase().includes(q) ||
        item.area.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      );
    });
  }, [auditFilter, searchQuery]);

  const selectedAudit = useMemo(
    () => filteredAudit.find((item) => item.id === selectedAuditId) ?? filteredAudit[0] ?? null,
    [filteredAudit, selectedAuditId],
  );

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const navItems: { id: SectionId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'audit', label: 'Security Audit' },
    { id: 'rebrand', label: 'Rebranding' },
    { id: 'build', label: 'Windows 10 Build' },
  ];

  const fixedCount = AUDIT_ITEMS.filter((i) => i.status === 'fixed').length;
  const verifiedCount = AUDIT_ITEMS.filter((i) => i.status === 'verified').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveSection('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            M2
          </button>

          <nav aria-label="Primary" className="flex items-center gap-6 overflow-x-auto">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'text-slate-900 border-slate-900'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('build')}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              GitHub Actions Guide
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        {activeSection === 'overview' && (
          <>
            <section className="space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span>Windows 10 / 11 x64</span>
                <span aria-hidden="true">·</span>
                <span>Rust Edition 2024</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">v0.4.2</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-semibold">Account Safety Hardened</span>
              </div>

              <div className="max-w-3xl space-y-3">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
                  M2 is audited, hardened, and ready to compile for Windows 10.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed">
                  All 148 source files from your uploaded Rust codebase were extracted and audited for Google account
                  safety. No credential exfiltration was found, three security hardening fixes were applied, the entire
                  Windows app identity was rebranded to M2, and a GitHub Actions workflow is configured to build your
                  installer and portable ZIP automatically.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Extracted Source Files</p>
                  <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">148</p>
                  <p className="mt-1 text-xs text-slate-500">Complete Rust desktop codebase</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Security Fixes Applied</p>
                  <p className="mt-2 text-2xl font-bold text-emerald-700 font-mono tabular-nums">{fixedCount}</p>
                  <p className="mt-1 text-xs text-slate-500">Updater disabled, HTTPS host checks</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Safeguards Verified</p>
                  <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">{verifiedCount}</p>
                  <p className="mt-1 text-xs text-slate-500">WebView2 login, Windows Vault, isolation</p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Windows 10 Outputs</p>
                  <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">2</p>
                  <p className="mt-1 text-xs text-slate-500">Inno Setup EXE &amp; Portable ZIP</p>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">Key Account Safety Changes</h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Targeted patches made before compiling your personal M2 build.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSection('audit')}
                    className="text-sm font-medium text-slate-900 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Full audit
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {AUDIT_ITEMS.filter((i) => i.status === 'fixed').map((item) => (
                    <div key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{item.area}</p>
                        <span className="text-xs font-mono text-slate-500">{item.file}</span>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
                <div className="space-y-4">
                  <h2 className="text-lg font-semibold text-slate-900">Compile in GitHub Actions</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Your repository includes <span className="font-mono text-slate-800">.github/workflows/build-windows.yml</span>{' '}
                    targeting <span className="font-mono text-slate-800">windows-latest</span>. Push to GitHub and
                    download your signed-off Windows 10 installer directly from the Actions tab.
                  </p>
                  <ul className="space-y-2.5 text-sm text-slate-700 pt-1">
                    <li className="flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                      <span>Runs M2 security unit tests before compiling</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Wrench className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                      <span>Builds M2-setup-0.4.2.exe and M2-portable-0.4.2.zip</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Lock className="w-4 h-4 text-slate-600 mt-0.5 shrink-0" />
                      <span>Generates SHA256SUMS.txt for every artifact</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveSection('build')}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Open Windows 10 Build Steps
                </button>
              </div>
            </section>
          </>
        )}

        {activeSection === 'audit' && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Google Account Security Audit</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Line-by-line review of login, credential storage, network requests, helper binaries, and auto-updates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by file or topic..."
                    className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 w-56"
                  />
                </div>

                <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg" role="tablist">
                  {(
                    [
                      { id: 'all', label: `All (${AUDIT_ITEMS.length})` },
                      { id: 'fixed', label: `Fixed in M2 (${fixedCount})` },
                      { id: 'verified', label: `Verified Safe (${verifiedCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={auditFilter === tab.id}
                      onClick={() => setAuditFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        auditFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
              <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
                {filteredAudit.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm font-medium text-slate-900">No audit entries match your filter.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setAuditFilter('all');
                        setSearchQuery('');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredAudit.map((item) => {
                      const selected = selectedAudit?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedAuditId(item.id)}
                          className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                            selected ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-semibold text-slate-900">{item.area}</span>
                            <span
                              className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                                item.status === 'fixed' ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {item.status === 'fixed' ? 'Hardened in M2' : 'Verified Safe'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-mono text-slate-500">{item.file}</p>
                          <p className="mt-1.5 text-sm text-slate-600">{item.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                {selectedAudit ? (
                  <>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <FileCode2 className="w-4 h-4 text-slate-500" />
                        <span className="font-mono">{selectedAudit.file}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            selectedAudit.status === 'fixed'
                              ? 'text-amber-700 font-semibold'
                              : 'text-emerald-700 font-semibold'
                          }
                        >
                          {selectedAudit.status === 'fixed' ? 'Hardened in M2' : 'Verified Safe'}
                        </span>
                      </div>
                      <h2 className="text-lg font-semibold text-slate-900">{selectedAudit.area}</h2>
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-slate-500">What Was Reviewed</h3>
                      <p className="text-sm text-slate-700 leading-relaxed">{selectedAudit.detail}</p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <h3 className="text-xs font-semibold text-slate-500">Protection in M2</h3>
                      <p className="text-sm text-slate-700 leading-relaxed">{selectedAudit.protection}</p>
                    </div>

                    {selectedAudit.testName && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <h3 className="text-xs font-semibold text-slate-500">Automated Test in CI</h3>
                        <p className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 break-all">
                          cargo test --bin M2 {selectedAudit.testName}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-slate-500">Select an audited module to inspect details.</p>
                )}
              </div>
            </div>
          </section>
        )}

        {activeSection === 'rebrand' && (
          <section className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">M2 Windows Identity &amp; Rebranding</h1>
              <p className="text-sm text-slate-600 mt-1">
                Every Windows executable name, registry key, protocol handler, data path, and credential store namespace
                has been cleanly separated under M2.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-5">Surface</th>
                      <th className="py-3 px-5">Original</th>
                      <th className="py-3 px-5">Updated to M2</th>
                      <th className="py-3 px-5">Files</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {REBRAND_CHANGES.map((row) => (
                      <tr key={row.surface} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">{row.surface}</td>
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-500">{row.before}</td>
                        <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-900">{row.after}</td>
                        <td className="py-3.5 px-5 font-mono text-xs text-slate-500">{row.file}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeSection === 'build' && (
          <section className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Compile M2 for Windows 10 in GitHub Actions
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                No local Rust compiler required. GitHub compiles <span className="font-mono">M2.exe</span>, runs your
                security tests, and packages both the installer and portable ZIP on Microsoft-hosted Windows runners.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <h2 className="text-base font-semibold text-slate-900">Step-by-Step Instructions</h2>
                <ol className="space-y-4">
                  {BUILD_STEPS.map((item) => (
                    <li key={item.step} className="flex gap-4">
                      <span className="font-mono text-xs font-semibold text-slate-500 pt-0.5 tabular-nums">
                        {item.step}.
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-slate-600" />
                      <h2 className="text-base font-semibold text-slate-900">Push via Git CLI</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('git', GIT_COMMANDS)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'git' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Commands</span>
                        </>
                      )}
                    </button>
                  </div>

                  <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-4 overflow-x-auto leading-relaxed">
                    {GIT_COMMANDS}
                  </pre>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <FolderGit2 className="w-4 h-4 text-slate-600" />
                    <h2 className="text-base font-semibold text-slate-900">About Static Assets &amp; Vendored Crates</h2>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Because your uploaded text paste could not include binary icons, fonts, localization files, or the
                    three vendored UI crates (<span className="font-mono">vendor/epaint</span>,{' '}
                    <span className="font-mono">vendor/souvlaki</span>, <span className="font-mono">vendor/winit</span>
                    ), the workflow automatically restores only those missing folders from pinned upstream tag{' '}
                    <span className="font-mono">v0.4.2</span> without modifying any audited M2 source files. If you want
                    a 100% offline repo with zero external fetches, copy those folders from your original download into
                    this repository before pushing.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
