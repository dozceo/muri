// How full the memory is, who fills it, and resting programs you haven't used for a while (the way a Mac naps them).
// Loaded by desk-helper.ps1 the first time it's needed. A nap never closes or freezes a program: Windows runs it on the
// economical cores and packs its memory away first. It wakes the moment its window comes to the front.
using System;
using System.Text;
using System.Threading;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] public class MuriMemDevices { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriMemDevices { [PreserveSig] int EnumAudioEndpoints(int flow, int state, out IMuriMemList l); }
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriMemList { [PreserveSig] int GetCount(out uint n); [PreserveSig] int Item(uint i, out IMuriMemDevice d); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriMemDevice { [PreserveSig] int Activate(ref Guid id, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriMemSessions { [PreserveSig] int A(IntPtr a, int b, out IntPtr c); [PreserveSig] int B(IntPtr a, int b, out IntPtr c); [PreserveSig] int GetSessionEnumerator(out IMuriMemSessionList l); }
[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriMemSessionList { [PreserveSig] int GetCount(out int n); [PreserveSig] int GetSession(int i, [MarshalAs(UnmanagedType.IUnknown)] out object s); }
[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMuriMemSession {
  [PreserveSig] int GetState(out int s); [PreserveSig] int B(out IntPtr p); [PreserveSig] int C(IntPtr p, IntPtr g); [PreserveSig] int D(out IntPtr p); [PreserveSig] int E(IntPtr p, IntPtr g);
  [PreserveSig] int F(out Guid g); [PreserveSig] int G(ref Guid g, IntPtr c); [PreserveSig] int H(IntPtr p); [PreserveSig] int I(IntPtr p); [PreserveSig] int J(out IntPtr p); [PreserveSig] int K(out IntPtr p);
  [PreserveSig] int GetProcessId(out uint pid);
}

public static class MuriMem {
  [StructLayout(LayoutKind.Sequential)] struct STATUS { public uint n, load; public ulong total, avail, limit, free, vt, va, x; }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public int x, y; }
  [StructLayout(LayoutKind.Sequential)] struct POWER { public uint version, control, state; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  delegate void EventProc(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time);
  [DllImport("kernel32.dll")] static extern bool GlobalMemoryStatusEx(ref STATUS s);
  [DllImport("ntdll.dll")] static extern int NtQuerySystemInformation(int c, IntPtr b, int n, out int need);
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint a, bool i, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint f, StringBuilder s, ref uint n);
  [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr h, out long c, out long e, out long k, out long u);
  [DllImport("kernel32.dll")] static extern bool SetProcessInformation(IntPtr h, int c, ref POWER p, int n);
  [DllImport("kernel32.dll")] static extern bool GetProcessInformation(IntPtr h, int c, ref POWER p, int n);
  [DllImport("kernel32.dll")] static extern bool SetProcessInformation(IntPtr h, int c, ref uint p, int n);
  [DllImport("kernel32.dll")] static extern bool GetProcessInformation(IntPtr h, int c, ref uint p, int n);
  [DllImport("kernel32.dll")] static extern bool SetProcessWorkingSetSize(IntPtr h, IntPtr a, IntPtr b);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
  [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint a, uint b, IntPtr m, EventProc f, uint pid, uint tid, uint flags);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);

  class Bag<T> : Dictionary<T, bool> { public void Add(T x) { this[x] = true; } public bool Contains(T x) { return ContainsKey(x); } }
  class Proc { public uint pid, parent; public string name; public long made, cpu, mem, io; public string app; }
  class App { public string key, path = ""; public int count, wins; public long mem, cpu, io; public bool seen, sound; public IntPtr first; public List<Proc> list = new List<Proc>(); }
  class Was { public uint pid; public long made; public uint priority; public bool slow; }
  static readonly object gate = new object();
  static readonly Dictionary<string, List<Was>> napping = new Dictionary<string, List<Was>>();
  static readonly Dictionary<string, int> used = new Dictionary<string, int>(); // when each program was last in front
  static readonly Dictionary<uint, string> appOf = new Dictionary<uint, string>();
  static readonly Dictionary<string, string> paths = new Dictionary<string, string>(), titles = new Dictionary<string, string>();
  static EventProc keep; static string front = ""; static Dictionary<string, App> last = new Dictionary<string, App>();

  static string B64(string s) { return Convert.ToBase64String(Encoding.UTF8.GetBytes(s ?? "")); }
  static string PathOf(uint pid) { IntPtr q = OpenProcess(0x1000, false, pid); if (q == IntPtr.Zero) return ""; StringBuilder s = new StringBuilder(1024); uint n = 1024; bool ok = QueryFullProcessImageName(q, 0, s, ref n); CloseHandle(q); return ok ? s.ToString() : ""; }
  static string TitleOf(string p) { string t; if (titles.TryGetValue(p, out t)) return t; try { t = FileVersionInfo.GetVersionInfo(p).FileDescription; } catch { t = ""; } titles[p] = t ?? ""; return titles[p]; }

  static List<Proc> All() {
    int n = 1 << 20, need; IntPtr b = IntPtr.Zero; List<Proc> l = new List<Proc>();
    try {
      for (int i = 0; i < 6; i++) { b = Marshal.AllocHGlobal(n); int r = NtQuerySystemInformation(5, b, n, out need); if (r == 0) break; Marshal.FreeHGlobal(b); b = IntPtr.Zero; if (r != unchecked((int)0xC0000004)) return l; n = Math.Max(n * 2, need + 65536); }
      if (b == IntPtr.Zero) return l;
      for (long at = b.ToInt64(); ; ) {
        IntPtr p = new IntPtr(at); int next = Marshal.ReadInt32(p, 0), len = Marshal.ReadInt16(p, 56); IntPtr s = Marshal.ReadIntPtr(p, 64);
        Proc x = new Proc(); x.pid = (uint)Marshal.ReadInt64(p, 80); x.parent = (uint)Marshal.ReadInt64(p, 88); x.name = s == IntPtr.Zero ? "" : Marshal.PtrToStringUni(s, len / 2).ToLowerInvariant();
        x.made = Marshal.ReadInt64(p, 32); x.cpu = (Marshal.ReadInt64(p, 40) + Marshal.ReadInt64(p, 48)) / 10000; x.mem = Marshal.ReadInt64(p, 8); if (x.mem <= 0 || x.name == "memory compression" || x.name == "memcompression") x.mem = Marshal.ReadInt64(p, 144);
        x.io = Marshal.ReadInt64(p, 232) + Marshal.ReadInt64(p, 240) + Marshal.ReadInt64(p, 248); if (x.pid != 0) l.Add(x);
        if (next == 0) break; at += next;
      }
    } finally { if (b != IntPtr.Zero) Marshal.FreeHGlobal(b); }
    return l;
  }
  // a web view belongs to the program that opened it
  static void Own(List<Proc> l) {
    Dictionary<uint, Proc> by = new Dictionary<uint, Proc>(); foreach (Proc p in l) by[p.pid] = p;
    foreach (Proc p in l) { Proc q = p, u; for (int i = 0; i < 12 && q.name == "msedgewebview2.exe" && by.TryGetValue(q.parent, out u) && u.made <= q.made; i++) q = u; p.app = q.name; }
  }
  static Bag<uint> Sounding() {
    Bag<uint> r = new Bag<uint>(); // playing or recording, so a call or a song is left alone
    try {
      IMuriMemList l; if (((IMuriMemDevices)(object)new MuriMemDevices()).EnumAudioEndpoints(2, 1, out l) != 0) return r; uint n; l.GetCount(out n);
      for (uint i = 0; i < n; i++) try {
        IMuriMemDevice d; if (l.Item(i, out d) != 0) continue; Guid g = typeof(IMuriMemSessions).GUID; object o; if (d.Activate(ref g, 23, IntPtr.Zero, out o) != 0) continue;
        IMuriMemSessionList s; if (((IMuriMemSessions)o).GetSessionEnumerator(out s) != 0) continue; int c; s.GetCount(out c);
        for (int j = 0; j < c; j++) { object x; if (s.GetSession(j, out x) != 0) continue; IMuriMemSession y = x as IMuriMemSession; int st; uint pid; if (y != null && y.GetState(out st) == 0 && st == 1 && y.GetProcessId(out pid) >= 0 && pid != 0) r.Add(pid); }
      } catch { }
    } catch { r.Add(uint.MaxValue); } // can't tell: the caller then lets nothing nap that has a window and could be playing
    return r;
  }
  // any part of the window still showing, on any screen
  static bool Shows(IntPtr h) {
    RECT r; if (IsIconic(h) || !GetWindowRect(h, out r)) return false; int w = r.R - r.L, t = r.B - r.T; if (w < 8 || t < 8) return false;
    for (int i = 0; i < 9; i++) for (int j = 0; j < 9; j++) { POINT p = new POINT(); p.X = r.L + 12 + (w - 24) * i / 8; p.Y = r.T + 12 + (t - 24) * j / 8; IntPtr x = WindowFromPoint(p); if (x != IntPtr.Zero && GetAncestor(x, 2) == h) return true; }
    return false;
  }

  // total,free,limit,limitFree,packed,sound,squeezes(0 off, 1 on, 2 can't tell)#key,processes,MB,cpuMs,ioKB,windows,shows,sound,nap,secondsSinceFront,path,name,handle;...
  public static string Look(uint own, bool every) { // every: small ones and helpers too, for the scan
    Watch(); SetThreadDpiAwarenessContext(new IntPtr(-4));
    STATUS m = new STATUS(); m.n = (uint)Marshal.SizeOf(typeof(STATUS)); GlobalMemoryStatusEx(ref m);
    List<Proc> l = All(); Own(l); Dictionary<string, App> apps = new Dictionary<string, App>(); Dictionary<uint, Proc> by = new Dictionary<uint, Proc>(); Bag<string> mine = new Bag<string>(); long packed = -1;
    foreach (Proc p in l) {
      by[p.pid] = p; if (p.name == "memory compression" || p.name == "memcompression") { packed = p.mem; continue; } if (p.pid == own) mine.Add(p.app);
      App a; if (!apps.TryGetValue(p.app, out a)) { a = new App(); a.key = p.app; apps[p.app] = a; } a.count++; a.mem += p.mem; a.cpu += p.cpu; a.io += p.io; a.list.Add(p);
    }
    Bag<uint> snd = Sounding(); bool deaf = snd.Contains(uint.MaxValue); foreach (uint s in snd.Keys) { Proc p; if (by.TryGetValue(s, out p)) { App a; if (apps.TryGetValue(p.app, out a)) a.sound = true; } }
    EnumWindows(delegate(IntPtr h, IntPtr x) {
      if (!IsWindowVisible(h) || GetWindowTextLength(h) == 0) return true; long ex = GetLong(h, -20).ToInt64(); bool app = (ex & 0x40000) != 0;
      if (!app && ((ex & 0x80) != 0 || (ex & 0x08000000) != 0 || GetWindow(h, 4) != IntPtr.Zero)) return true;
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked == 2) return true; // 1 and 4: on another desktop, which still counts as a window
      uint pid; GetWindowThreadProcessId(h, out pid); Proc p; App a; if (!by.TryGetValue(pid, out p) || !apps.TryGetValue(p.app, out a)) return true;
      if (a.wins++ == 0) { a.first = h; string f; if (!paths.TryGetValue(a.key, out f) || f == "") paths[a.key] = PathOf(pid); } if (!a.seen && cloaked == 0 && Shows(h)) a.seen = true; return true;
    }, IntPtr.Zero);
    int now = Environment.TickCount; List<string> wake = new List<string>();
    lock (gate) {
      appOf.Clear(); foreach (Proc p in l) appOf[p.pid] = p.app; Note(GetForegroundWindow());
      foreach (App a in apps.Values) { if (!used.ContainsKey(a.key)) used[a.key] = now; if (a.key == front || a.seen) used[a.key] = now; if (napping.ContainsKey(a.key) && (a.key == front || a.seen || a.sound)) wake.Add(a.key); }
      foreach (string k in new List<string>(napping.Keys)) if (!apps.ContainsKey(k)) napping.Remove(k);
      last = apps;
    }
    foreach (string k in wake) Wake(k);
    List<App> o = new List<App>(apps.Values); o.Sort(delegate(App a, App b) { return b.mem.CompareTo(a.mem); }); StringBuilder t = new StringBuilder(); CultureInfo c = CultureInfo.InvariantCulture;
    t.Append(m.total >> 20).Append(',').Append(m.avail >> 20).Append(',').Append(m.limit >> 20).Append(',').Append(m.free >> 20).Append(',').Append(Math.Max(0, packed) >> 20).Append(',').Append(deaf ? 0 : 1).Append(',').Append(Squeezes(packed >= 0)).Append('#'); int k2 = 0;
    foreach (App a in o) {
      if ((k2 >= (every ? 500 : 40) || a.mem < ((every ? 1L : 30L) << 20)) && a.wins == 0) continue; string f; if (!paths.TryGetValue(a.key, out f)) { f = a.list.Count > 0 ? PathOf(a.list[0].pid) : ""; paths[a.key] = f; } bool nap; lock (gate) nap = napping.ContainsKey(a.key);
      if (k2++ > 0) t.Append(';'); t.Append(B64(a.key)).Append(',').Append(a.count).Append(',').Append(a.mem >> 20).Append(',').Append(a.cpu).Append(',').Append(a.io >> 10).Append(',').Append(a.wins).Append(',').Append(a.seen ? 1 : 0).Append(',').Append(a.sound ? 1 : 0).Append(',').Append(nap ? 1 : 0).Append(',')
        .Append(((uint)unchecked(now - used[a.key]) / 1000).ToString(c)).Append(',').Append(B64(f)).Append(',').Append(B64(f == "" ? "" : TitleOf(f))).Append(',').Append(a.first.ToInt64()).Append(',').Append(mine.Contains(a.key) ? 1 : 0);
    }
    return t.ToString();
  }

  static bool Same(IntPtr h, long made) { long c, e, k, u; return GetProcessTimes(h, out c, out e, out k, out u) && c == made; }
  // rests every process of one program; pack = also move its memory out of the way now. Answers with what to undo, so a crash can be put right
  public static string Nap(string key, bool pack) {
    App a; lock (gate) { if (key == front || !last.TryGetValue(key, out a) || a.wins == 0) return "no"; } int done = 0;
    lock (gate) {
      List<Was> w; if (!napping.TryGetValue(key, out w)) w = new List<Was>(); Bag<uint> had = new Bag<uint>(); foreach (Was x in w) had.Add(x.pid);
      foreach (Proc p in a.list) {
        IntPtr h = OpenProcess(0x1000 | 0x0200 | 0x0100, false, p.pid); if (h == IntPtr.Zero) continue;
        try {
          if (!Same(h, p.made)) continue; if (key == front) return "no";
          if (!had.Contains(p.pid)) {
            Was x = new Was(); x.pid = p.pid; x.made = p.made; x.priority = 5; uint pr = 5; if (GetProcessInformation(h, 0, ref pr, 4)) x.priority = pr; POWER q = new POWER(); q.version = 1; x.slow = GetProcessInformation(h, 4, ref q, 12) && (q.control & q.state & 1) != 0;
            pr = Math.Min(2u, x.priority); bool ok = SetProcessInformation(h, 0, ref pr, 4); if (!x.slow) { q = new POWER(); q.version = q.control = q.state = 1; ok |= SetProcessInformation(h, 4, ref q, 12); } if (ok) { w.Add(x); done++; }
          }
          if (pack) SetProcessWorkingSetSize(h, new IntPtr(-1), new IntPtr(-1));
        } finally { CloseHandle(h); }
      }
      if (w.Count == 0) return "no"; napping[key] = w; return "ok " + Notes();
    }
  }
  static string Notes() { StringBuilder s = new StringBuilder(); foreach (List<Was> l in napping.Values) foreach (Was w in l) s.Append(s.Length > 0 ? "," : "").Append(w.pid).Append(':').Append(w.made).Append(':').Append(w.priority).Append(':').Append(w.slow ? 1 : 0); return s.Length == 0 ? "-" : s.ToString(); }
  static void Undo(Was w) {
    IntPtr h = OpenProcess(0x1000 | 0x0200, false, w.pid); if (h == IntPtr.Zero) return;
    try { if (!Same(h, w.made)) return; uint p = w.priority; SetProcessInformation(h, 0, ref p, 4); if (!w.slow) { POWER q = new POWER(); q.version = 1; SetProcessInformation(h, 4, ref q, 12); } } finally { CloseHandle(h); }
  }
  public static string Wake(string key) { lock (gate) { List<Was> w; if (napping.TryGetValue(key, out w)) { napping.Remove(key); foreach (Was x in w) Undo(x); used[key] = Environment.TickCount; } return "ok " + Notes(); } }
  public static string WakeAll() { lock (gate) { foreach (string k in new List<string>(napping.Keys)) Wake(k); return "ok -"; } }
  // naps left behind when Muri was cut off without a chance to undo them
  public static string PutRight(string s) { int n = 0; foreach (string x in s.Split(',')) { string[] p = x.Split(':'); uint pid, pr; long made; if (p.Length == 4 && uint.TryParse(p[0], out pid) && long.TryParse(p[1], out made) && uint.TryParse(p[2], out pr) && pr >= 1 && pr <= 5) { Was w = new Was(); w.pid = pid; w.made = made; w.priority = pr; w.slow = p[3] == "1"; Undo(w); n++; } } return "ok " + n; }
  // asks every window of a program to close, the way its own X does, so it can still ask you to save
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static string Shut(string key) {
    Wake(key); int n = 0; Bag<uint> pids = new Bag<uint>(); lock (gate) { App a; if (!last.TryGetValue(key, out a)) return "gone"; foreach (Proc p in a.list) pids.Add(p.pid); }
    EnumWindows(delegate(IntPtr h, IntPtr x) { uint pid; if (!IsWindowVisible(h) || GetWindowTextLength(h) == 0 || GetWindow(h, 4) != IntPtr.Zero || (GetLong(h, -20).ToInt64() & 0x80) != 0) return true; GetWindowThreadProcessId(h, out pid); if (pids.Contains(pid)) { PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero); n++; } return true; }, IntPtr.Zero);
    return n > 0 ? "ok " + n : "none";
  }
  // ends a helper that has no window to close, only when you tap it and only for programs Muri knows (modes.cjs keeps that list)
  [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr h, uint code);
  public static string End(string key) {
    App a; lock (gate) { if (!last.TryGetValue(key, out a)) return "gone"; } if (a.wins > 0) return Shut(key); int n = 0, no = 0;
    foreach (Proc p in a.list) { IntPtr h = OpenProcess(0x1001, false, p.pid); if (h == IntPtr.Zero) { no++; continue; } try { if (!Same(h, p.made)) continue; string f = PathOf(p.pid); if (f == "" || f.StartsWith(Environment.GetFolderPath(Environment.SpecialFolder.Windows), StringComparison.OrdinalIgnoreCase)) { no++; continue; } if (TerminateProcess(h, 0)) n++; else no++; } finally { CloseHandle(h); } }
    return n > 0 ? "ok " + n : "no";
  }
  public static string Names(string pids) { Dictionary<uint, string> by = new Dictionary<uint, string>(); foreach (App a in last.Values) foreach (Proc p in a.list) by[p.pid] = a.key; StringBuilder s = new StringBuilder(); foreach (string x in pids.Split(',')) { uint pid; string k; s.Append(s.Length > 0 ? "," : "").Append(B64(uint.TryParse(x, out pid) && by.TryGetValue(pid, out k) ? k : "?")); } return s.ToString(); }
  // Muri itself, while something covers it
  public static string Pack(string pids) { int n = 0; foreach (string x in pids.Split(',')) { uint pid; if (!uint.TryParse(x, out pid)) continue; IntPtr h = OpenProcess(0x1000 | 0x0100, false, pid); if (h == IntPtr.Zero) continue; if (SetProcessWorkingSetSize(h, new IntPtr(-1), new IntPtr(-1))) n++; CloseHandle(h); } return "ok " + n; }

  // the program in front, told by Windows the moment it changes: a napping one is woken there and then
  static void Note(IntPtr h) { if (h == IntPtr.Zero) return; uint pid; GetWindowThreadProcessId(h, out pid); string a; if (!appOf.TryGetValue(pid, out a)) { string f = PathOf(pid); if (f == "") return; a = System.IO.Path.GetFileName(f).ToLowerInvariant(); } if (front != a && front != "") used[front] = Environment.TickCount; front = a; used[a] = Environment.TickCount; }
  static void Changed(IntPtr k, uint ev, IntPtr h, int obj, int child, uint th, uint t) { try { lock (gate) { Note(h); if (napping.ContainsKey(front)) Wake(front); } } catch { } }
  // is Windows itself squeezing memory? It needs the SysMain service, which "optimizer" scripts like to turn off
  static int Squeezes(bool found) { if (found) return 1; try { object v = Microsoft.Win32.Registry.GetValue(@"HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\SysMain", "Start", null); return v is int && (int)v == 4 ? 0 : 2; } catch { return 2; } }
  static bool watching;
  static void Watch() {
    if (watching) return; watching = true; keep = Changed;
    Thread t = new Thread(delegate() { SetWinEventHook(3, 3, IntPtr.Zero, keep, 0, 0, 2); MSG m; while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) { } }); t.IsBackground = true; t.Start();
  }
}
