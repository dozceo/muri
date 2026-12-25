# Muri desktop helper.
# Puts the room window inside the Windows desktop (Progman), so it sits where your icons were,
# stays put on Win+D and has no taskbar button. Nothing is changed permanently: quit the app and
# the normal desktop is back. Reads one command per line from the app:
#   attach <hwnd> | fit <hwnd> | toggle | show <hwnd> | over <hwnd> | apps | quit   (the desktop)
#   isdesk <hwnd> | look <hwnd> | front <h> | min <h> | close <h>                    (your open windows)
#   mem <pid> | nap <0|1> <name> | wake <name> | wakeall | shut <name> | putright <list> | pack <pids>   (memory; see memory.cs)
#   end <name> | names <pids> | power | pset … | chip | prefer … | prefs … | starts | start …           (performance modes; see power.cs)
#   vol [0..1] | mute <0|1>                                                         (the radio's knob)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MuriDesk {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string name);
  [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetParent(IntPtr child, IntPtr parent);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(POINT p, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO mi);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);

  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);

  // true when the desktop is already in front, so showing the room must not bring the windows back
  public static bool AtDesktop(long hwnd) {
    IntPtr f = GetForegroundWindow(); if (f == IntPtr.Zero) return false;
    IntPtr r = GetAncestor(f, 2); System.Text.StringBuilder s = new System.Text.StringBuilder(64); GetClassName(r, s, 64); string c = s.ToString();
    return f.ToInt64() == hwnd || r.ToInt64() == hwnd || c == "Progman" || c == "WorkerW";
  }

  static IntPtr Desktop() { return FindWindow("Progman", null); }
  static IntPtr ParentOf(IntPtr h) { return GetAncestor(h, 1); } // GetParent would answer with the owner: Muri's window is a popup, so that is always nothing

  public static string Attach(long hwnd) {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    IntPtr h = new IntPtr(hwnd), desk = Desktop();
    if (!IsWindow(h)) return "error no-window";
    if (desk == IntPtr.Zero) return "error no-desktop";
    if (ParentOf(h) != desk) {
      SetParent(h, desk);
      if (ParentOf(h) != desk) return "error setparent-" + Marshal.GetLastWin32Error();
    }
    return Fit(hwnd);
  }

  public static string Fit(long hwnd) {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    IntPtr h = new IntPtr(hwnd), desk = Desktop();
    MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    GetMonitorInfo(MonitorFromPoint(new POINT(), 1), ref mi); // the primary monitor, above the taskbar
    POINT tl = new POINT(); tl.X = mi.rcWork.L; tl.Y = mi.rcWork.T;
    ScreenToClient(desk, ref tl);
    int w = mi.rcWork.R - mi.rcWork.L, ht = mi.rcWork.B - mi.rcWork.T;
    SetWindowPos(h, IntPtr.Zero, tl.X, tl.Y, w, ht, 0x0040 | 0x0010); // show, don't activate; top of the desktop's children (above the old icons)
    return "ok " + w + "x" + ht;
  }

  public static void ToggleDesktop() {
    Type t = Type.GetTypeFromProgID("Shell.Application");
    object s = Activator.CreateInstance(t);
    t.InvokeMember("ToggleDesktop", System.Reflection.BindingFlags.InvokeMethod, null, s, null);
  }
}
"@
$canOver = $true
try { Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class MuriOver {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromPoint(POINT p, uint flags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO mi);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
  // true when the program in front fills the main screen, so the room behind it can rest
  public static bool Fills() {
    SetThreadDpiAwarenessContext(new IntPtr(-4));
    IntPtr f = GetForegroundWindow(); if (f == IntPtr.Zero) return false; f = GetAncestor(f, 2);
    RECT r; if (IsIconic(f) || !GetWindowRect(f, out r)) return false;
    MONITORINFO mi = new MONITORINFO(); mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO)); GetMonitorInfo(MonitorFromPoint(new POINT(), 1), ref mi);
    return r.L <= mi.rcWork.L + 2 && r.T <= mi.rcWork.T + 2 && r.R >= mi.rcWork.R - 2 && r.B >= mi.rcWork.B - 2;
  }
}
"@ } catch { $canOver = $false }
# The windows you have open, and the volume. Compiled the first time it's needed, so nothing here can stop the room joining the desktop.
$winCode = @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriVolume {
  [PreserveSig] int A(IntPtr p); [PreserveSig] int B(IntPtr p); [PreserveSig] int C(out uint n); [PreserveSig] int D(float v, IntPtr ctx);
  [PreserveSig] int SetLevel(float v, IntPtr ctx); [PreserveSig] int E(out float v); [PreserveSig] int GetLevel(out float v);
  [PreserveSig] int F(uint c, float v, IntPtr ctx); [PreserveSig] int G(uint c, float v, IntPtr ctx); [PreserveSig] int H(uint c, out float v); [PreserveSig] int I(uint c, out float v);
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, IntPtr ctx); [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriDevice { [PreserveSig] int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriDevices { [PreserveSig] int A(int f, int s, out IntPtr o); [PreserveSig] int GetDefault(int flow, int role, out IMuriDevice d); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] public class MuriDevices { }

public static class MuriWin {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint a, bool i, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint f, StringBuilder s, ref uint n);
  [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern void SwitchToThisWindow(IntPtr h, bool alt);
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static string Dictate() { keybd_event(0x5B, 0, 0, UIntPtr.Zero); keybd_event(0x48, 0, 0, UIntPtr.Zero); keybd_event(0x48, 0, 2, UIntPtr.Zero); keybd_event(0x5B, 0, 2, UIntPtr.Zero); return "ok"; } // Windows key and H: Windows voice typing

  static string B64(string s) { return Convert.ToBase64String(Encoding.UTF8.GetBytes(s == null ? "" : s)); }
  static Dictionary<string, string> names = new Dictionary<string, string>();
  static string NameOf(string p) { string n; if (names.TryGetValue(p, out n)) return n; try { n = FileVersionInfo.GetVersionInfo(p).FileDescription; } catch { n = ""; } if (n == null) n = ""; names[p] = n; return n; }
  static string PathOf(uint pid) { IntPtr q = OpenProcess(0x1000, false, pid); if (q == IntPtr.Zero) return ""; StringBuilder s = new StringBuilder(1024); uint n = 1024; bool ok = QueryFullProcessImageName(q, 0, s, ref n); CloseHandle(q); return ok ? s.ToString() : ""; }

  // "volume|muted#handle,minimised,front,path,name,title;..." with the texts in base64, front window first
  public static string Look(long own) {
    uint me; GetWindowThreadProcessId(new IntPtr(own), out me); IntPtr fg = GetForegroundWindow(); StringBuilder o = new StringBuilder(Volume()); o.Append('#'); int count = 0;
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      if (count >= 24 || !IsWindowVisible(h)) return true;
      long ex = GetLong(h, -20).ToInt64(); bool app = (ex & 0x40000) != 0;
      if (!app && ((ex & 0x80) != 0 || (ex & 0x08000000) != 0 || GetWindow(h, 4) != IntPtr.Zero)) return true;
      if ((ex & 0x20) != 0) return true; // click-through overlays
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid); if (pid == me) return true;
      StringBuilder t = new StringBuilder(400), c = new StringBuilder(80); GetWindowText(h, t, 400); if (t.Length == 0) return true;
      GetClassName(h, c, 80); string k = c.ToString(); if (k == "Progman" || k == "WorkerW" || k == "Shell_TrayWnd") return true;
      string p = PathOf(pid); if (count++ > 0) o.Append(';');
      o.Append(h.ToInt64()).Append(',').Append(IsIconic(h) ? 1 : 0).Append(',').Append(h == fg ? 1 : 0).Append(',').Append(B64(p)).Append(',').Append(B64(p == "" ? "" : NameOf(p))).Append(',').Append(B64(t.ToString())); return true;
    }, IntPtr.Zero);
    return o.ToString();
  }
  public static string Front(long v) {
    IntPtr h = new IntPtr(v); if (!IsWindow(h)) return "gone"; if (IsIconic(h)) ShowWindowAsync(h, 9); SetForegroundWindow(h);
    if (GetForegroundWindow() != h) { keybd_event(0x12, 0, 0, UIntPtr.Zero); SetForegroundWindow(h); keybd_event(0x12, 0, 2, UIntPtr.Zero); } // Windows only lets the program you last pressed a key in do this
    if (GetForegroundWindow() != h) SwitchToThisWindow(h, true); return "ok";
  }
  public static string Min(long v) { IntPtr h = new IntPtr(v); if (!IsWindow(h)) return "gone"; ShowWindowAsync(h, 6); return "ok"; }
  public static string Close(long v) { IntPtr h = new IntPtr(v); if (!IsWindow(h)) return "gone"; PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero); return "ok"; } // asks it to close, so it can still ask you to save
  public static string ParentClass(long v) { IntPtr p = GetAncestor(new IntPtr(v), 1); if (p == IntPtr.Zero) return "none"; StringBuilder c = new StringBuilder(80); GetClassName(p, c, 80); return c.ToString(); }

  static IMuriVolume Knob() { IMuriDevice d; if (((IMuriDevices)(object)new MuriDevices()).GetDefault(0, 1, out d) != 0 || d == null) return null; Guid g = typeof(IMuriVolume).GUID; object o; return d.Activate(ref g, 23, IntPtr.Zero, out o) == 0 ? (IMuriVolume)o : null; }
  public static string Volume() { try { IMuriVolume k = Knob(); if (k == null) return "-1|0"; float v; bool m; k.GetLevel(out v); k.GetMute(out m); return Math.Round(v, 3).ToString(System.Globalization.CultureInfo.InvariantCulture) + "|" + (m ? 1 : 0); } catch { return "-1|0"; } }
  public static string SetVolume(float v) { IMuriVolume k = Knob(); if (k == null) return "error no-sound"; k.SetLevel(Math.Max(0f, Math.Min(1f, v)), IntPtr.Zero); if (v > 0) k.SetMute(false, IntPtr.Zero); return Volume(); }
  public static string SetMute(bool m) { IMuriVolume k = Knob(); if (k == null) return "error no-sound"; k.SetMute(m, IntPtr.Zero); return Volume(); }
}
"@
# A picture of one window, for when Chromium's own capture comes back empty. The window draws itself into it, covered or not.
$shotCode = @"
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
public static class MuriShot {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT v, int n);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr ctx);
  public static string Take(long v, int w) {
    SetThreadDpiAwarenessContext(new IntPtr(-4)); IntPtr h = new IntPtr(v); RECT r, f; if (IsIconic(h) || !GetWindowRect(h, out r)) return "none"; int W = r.R - r.L, H = r.B - r.T; if (W < 40 || H < 40 || W > 8000 || H > 8000) return "none";
    if (DwmGetWindowAttribute(h, 9, out f, 16) != 0) f = r; // without the invisible border Windows adds for resizing
    using (Bitmap b = new Bitmap(W, H, PixelFormat.Format32bppRgb)) {
      using (Graphics g = Graphics.FromImage(b)) { IntPtr dc = g.GetHdc(); bool ok = PrintWindow(h, dc, 2); g.ReleaseHdc(dc); if (!ok) return "none"; }
      Rectangle s = new Rectangle(f.L - r.L, f.T - r.T, Math.Min(W, f.R - f.L), Math.Min(H, f.B - f.T)); double k = Math.Min(1.0, (double)w / s.Width); int nw = Math.Max(1, (int)(s.Width * k)), nh = Math.Max(1, (int)(s.Height * k));
      using (Bitmap o = new Bitmap(nw, nh, PixelFormat.Format24bppRgb)) { using (Graphics g = Graphics.FromImage(o)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.DrawImage(b, new Rectangle(0, 0, nw, nh), s, GraphicsUnit.Pixel); }
        bool any = false; Color c0 = o.GetPixel(nw / 2, nh / 2); for (int i = 1; i < 12 && !any; i++) for (int j = 1; j < 12 && !any; j++) { Color c = o.GetPixel(nw * i / 12, nh * j / 12); any = Math.Abs(c.R - c0.R) + Math.Abs(c.G - c0.G) + Math.Abs(c.B - c0.B) > 12; } if (!any) return "blank";
        using (MemoryStream m = new MemoryStream()) { o.Save(m, ImageFormat.Jpeg); return Convert.ToBase64String(m.ToArray()); } }
    }
  }
}
"@
$script:shotOk = $null; function Use-Shot { if ($null -eq $script:shotOk) { try { Add-Type -TypeDefinition $shotCode -ReferencedAssemblies System.Drawing; $script:shotOk = $true } catch { $script:shotOk = $false; $script:shotErr = ($_.Exception.Message -replace '\s+', ' ') } }; if (-not $script:shotOk) { throw ('pictures: ' + $script:shotErr) } }
$script:winOk = $null; $script:winErr = ''
function Use-Win { if ($null -eq $script:winOk) { try { Add-Type -TypeDefinition $winCode; $script:winOk = $true } catch { $script:winOk = $false; $script:winErr = ($_.Exception.Message -replace '\s+', ' ') } }; if (-not $script:winOk) { throw ('windows: ' + $script:winErr) } }
$script:memOk = $null; $script:memErr = ''
function Use-Mem { if ($null -eq $script:memOk) { try { Add-Type -TypeDefinition ([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'memory.cs'))) -IgnoreWarnings; $script:memOk = $true } catch { $script:memOk = $false; $script:memErr = ($_.Exception.Message -replace '\s+', ' ') } }; if (-not $script:memOk) { throw ('memory: ' + $script:memErr) } }
$script:powOk = $null; $script:powErr = ''
function Use-Pow { if ($null -eq $script:powOk) { try { Add-Type -TypeDefinition ([IO.File]::ReadAllText((Join-Path $PSScriptRoot 'power.cs'))) -IgnoreWarnings; $script:powOk = $true } catch { $script:powOk = $false; $script:powErr = ($_.Exception.Message -replace '\s+', ' ') } }; if (-not $script:powOk) { throw ('power: ' + $script:powErr) } }
function Text64($s) { [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s)) }
[Console]::Out.WriteLine('ready'); [Console]::Out.Flush()
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line -or $line.Trim() -eq 'quit') { if ($script:memOk) { [void][MuriMem]::WakeAll() }; break } # Muri closed: whatever was napping wakes up
  $p = $line.Trim().Split(' ')
  $r = 'error unknown'
  try {
    switch ($p[0]) {
      'attach' { $r = [MuriDesk]::Attach([long]$p[1]) }
      'fit' { $r = [MuriDesk]::Fit([long]$p[1]) }
      'toggle' { [MuriDesk]::ToggleDesktop(); $r = 'ok' }
      'show' { if ([MuriDesk]::AtDesktop([long]$p[1])) { $r = 'ok already' } else { [MuriDesk]::ToggleDesktop(); $r = 'ok' } }
      'over' { $r = if ($canOver -and -not [MuriDesk]::AtDesktop([long]$p[1]) -and [MuriOver]::Fills()) { 'yes' } else { 'no' } }
      'apps' { $r = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((Get-StartApps | Select-Object Name, AppID | ConvertTo-Json -Compress))) }
      'isdesk' { Use-Win; $r = [MuriWin]::ParentClass([long]$p[1]) }
      'look' { Use-Win; $r = [MuriWin]::Look([long]$p[1]) }
      'shot' { Use-Shot; $r = [MuriShot]::Take([long]$p[1], 640) }
      'front' { Use-Win; $r = [MuriWin]::Front([long]$p[1]) }
      'min' { Use-Win; $r = [MuriWin]::Min([long]$p[1]) }
      'close' { Use-Win; $r = [MuriWin]::Close([long]$p[1]) }
      'vol' { Use-Win; $r = if ($p.Length -gt 1) { [MuriWin]::SetVolume([float]::Parse($p[1], [Globalization.CultureInfo]::InvariantCulture)) } else { [MuriWin]::Volume() } }
      'dictate' { Use-Win; $r = [MuriWin]::Dictate() }
      'mute' { Use-Win; $r = [MuriWin]::SetMute($p[1] -eq '1') }
      'mem' { Use-Mem; $r = [MuriMem]::Look([uint32]$p[1], ($p.Length -gt 2)) }
      'nap' { Use-Mem; $r = [MuriMem]::Nap((Text64 $p[2]), $p[1] -eq '1') }
      'wake' { Use-Mem; $r = [MuriMem]::Wake((Text64 $p[1])) }
      'wakeall' { $r = if ($script:memOk) { [MuriMem]::WakeAll() } else { 'ok -' } }
      'putright' { Use-Mem; $r = [MuriMem]::PutRight($p[1]) }
      'shut' { Use-Mem; $r = [MuriMem]::Shut((Text64 $p[1])) }
      'end' { Use-Mem; $r = [MuriMem]::End((Text64 $p[1])) }
      'names' { Use-Mem; $r = [MuriMem]::Names($p[1]) }
      'power' { Use-Pow; $r = [MuriPower]::Look() }
      'pset' { Use-Pow; $r = [MuriPower]::Set($p[1], $p[2], $(if ($p.Length -gt 3) { $p[3] } else { '' })) }
      'chip' { Use-Pow; $r = [MuriPower]::Chip() }
      'prefer' { Use-Pow; $r = [MuriPower]::Prefer((Text64 $p[2]), [int]$p[1]) }
      'prefs' { Use-Pow; $r = [MuriPower]::Prefs($p[1]) }
      'starts' { Use-Pow; $r = [MuriPower]::Starts() }
      'tasks' { $o = foreach ($t in Get-ScheduledTask) { if ($t.State -ne 'Disabled' -and $t.TaskPath -notlike '\Microsoft\*') { $x = ($t.Actions | ForEach-Object { [string]$_.Execute + ' ' + [string]$_.Arguments }) -join ' '; (@($t.TaskName, $t.TaskPath, $x) | ForEach-Object { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$_)) }) -join ',' } }; $r = if ($o) { @($o) -join ';' } else { '-' } }
      'services' { Use-Pow; $r = [MuriPower]::Services() }
      'start' { Use-Pow; $r = [MuriPower]::Start($p[1], (Text64 $p[3]), $p[2] -eq '1') }
      'pack' { Use-Mem; $r = [MuriMem]::Pack($p[1]) }
    }
  } catch { $r = 'error ' + $_.Exception.Message }
  [Console]::Out.WriteLine($r); [Console]::Out.Flush()
}
