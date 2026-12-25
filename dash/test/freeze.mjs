// Freezes a running process, or lets it go again, to play a robot that stops answering. Windows has no SIGSTOP.
import { execFileSync } from 'node:child_process';
export function freeze(child, on) {
  if (process.platform !== 'win32') return child.kill(on ? 'SIGSTOP' : 'SIGCONT');
  const fn = on ? 'NtSuspendProcess' : 'NtResumeProcess';
  execFileSync('powershell', ['-NoProfile', '-Command', `$n = Add-Type -PassThru -Name N -Namespace K -MemberDefinition '[DllImport("ntdll.dll")] public static extern int ${fn}(System.IntPtr h);'; exit $n::${fn}((Get-Process -Id ${child.pid}).Handle)`]);
}
