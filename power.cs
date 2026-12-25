// Performance modes: the Windows power mode, processor boost, energy saver and the screen's refresh rate; how many watts the
// battery gives; what keeps the big graphics chip awake; and what starts with Windows. Loaded by desk-helper.ps1 when needed.
// Every value is read back after it's written, so Muri only says what really changed. Nothing here asks for administrator rights.
using System;
using System.Text;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32;

public static class MuriPower {
  [StructLayout(LayoutKind.Sequential)] struct BATTERY { public byte ac, present, charging, discharging, s1, s2, s3, tag; public uint max, left; public int rate; public uint time, a1, a2; }
  [StructLayout(LayoutKind.Sequential)] struct STATUS { public byte ac, flag, percent, saver; public int time, full; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dev; public ushort spec, drv, size, extra; public uint fields; public int x, y; public uint orient, fixedOut;
    public short color, duplex, yres, tt, collate; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string form; public ushort logpix; public uint bpp, w, h, flags, hz, i1, i2, i3, i4, i5, i6, i7, i8;
  }
  [DllImport("powrprof.dll")] static extern uint CallNtPowerInformation(int level, IntPtr i, uint n, out BATTERY o, uint m);
  [DllImport("kernel32.dll")] static extern bool GetSystemPowerStatus(out STATUS s);
  [DllImport("kernel32.dll")] static extern bool GetSystemTimes(out long idle, out long kernel, out long user);
  [DllImport("powrprof.dll")] static extern uint PowerGetActiveScheme(IntPtr r, out IntPtr g);
  [DllImport("powrprof.dll")] static extern uint PowerSetActiveScheme(IntPtr r, ref Guid g);
  [DllImport("powrprof.dll")] static extern uint PowerReadACValueIndex(IntPtr r, ref Guid s, ref Guid sub, ref Guid set, out uint v);
  [DllImport("powrprof.dll")] static extern uint PowerReadDCValueIndex(IntPtr r, ref Guid s, ref Guid sub, ref Guid set, out uint v);
  [DllImport("powrprof.dll")] static extern uint PowerWriteACValueIndex(IntPtr r, ref Guid s, ref Guid sub, ref Guid set, uint v);
  [DllImport("powrprof.dll")] static extern uint PowerWriteDCValueIndex(IntPtr r, ref Guid s, ref Guid sub, ref Guid set, uint v);
  [DllImport("powrprof.dll")] static extern uint PowerSetActiveOverlayScheme(ref Guid g); // by reference: right on Intel, AMD and ARM alike
  [DllImport("powrprof.dll")] static extern uint PowerGetEffectiveOverlayScheme(out Guid g);
  [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplaySettings(string dev, int n, ref DEVMODE d);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int ChangeDisplaySettingsEx(string dev, ref DEVMODE d, IntPtr h, uint flags, IntPtr p);

  static Guid BAL = new Guid("381b4222-f694-41f0-9685-ff5bb260df2e"), CPU = new Guid("54533251-82be-4824-96c1-47b60b740d00"), BOOST = new Guid("be337238-0d82-4146-a960-4f3749d470c7"), ES = new Guid("de830923-a562-41af-a086-e3a2c6bad2da"), ESAT = new Guid("e69653ca-cf7f-4f05-aa73-cb833fa90ad4");
  static long idle0, all0;
  static string B64(string s) { return Convert.ToBase64String(Encoding.UTF8.GetBytes(s ?? "")); }
  static Guid Scheme() { IntPtr p; if (PowerGetActiveScheme(IntPtr.Zero, out p) != 0) return Guid.Empty; Guid g = (Guid)Marshal.PtrToStructure(p, typeof(Guid)); LocalFree(p); return g; }
  static int Read(bool dc, Guid sub, Guid set) { uint v; uint r = dc ? PowerReadDCValueIndex(IntPtr.Zero, ref BAL, ref sub, ref set, out v) : PowerReadACValueIndex(IntPtr.Zero, ref BAL, ref sub, ref set, out v); return r == 0 ? (int)v : -1; }
  static bool Write(bool dc, Guid sub, Guid set, int v) { if (v < 0) return false; uint r = dc ? PowerWriteDCValueIndex(IntPtr.Zero, ref BAL, ref sub, ref set, (uint)v) : PowerWriteACValueIndex(IntPtr.Zero, ref BAL, ref sub, ref set, (uint)v); return r == 0 && Read(dc, sub, set) == v; }
  static DEVMODE Now() { DEVMODE d = new DEVMODE(); d.size = (ushort)Marshal.SizeOf(typeof(DEVMODE)); EnumDisplaySettings(null, -1, ref d); return d; }
  static List<uint> Rates(DEVMODE c) { List<uint> l = new List<uint>(); for (int i = 0; i < 4000; i++) { DEVMODE d = new DEVMODE(); d.size = (ushort)Marshal.SizeOf(typeof(DEVMODE)); if (!EnumDisplaySettings(null, i, ref d)) break; if (d.w == c.w && d.h == c.h && d.bpp == c.bpp && d.hz > 1 && !l.Contains(d.hz)) l.Add(d.hz); } l.Sort(); return l; }

  // ac,percent,milliwatts out,minutes left,plan,overlay,hz,calm hz (60 where there is one),highest hz,boost plugged in,boost on battery,energy saver from %,energy saver on now,processor busy %
  public static string Look() {
    STATUS s; GetSystemPowerStatus(out s); BATTERY b; uint r = CallNtPowerInformation(5, IntPtr.Zero, 0, out b, (uint)Marshal.SizeOf(typeof(BATTERY))); bool has = r == 0 && b.present != 0;
    int mw = has && b.discharging != 0 && b.rate != int.MinValue ? Math.Abs(b.rate) : 0, min = mw > 0 ? (int)(b.left * 60L / mw) : -1;
    Guid o; try { if (PowerGetEffectiveOverlayScheme(out o) != 0) o = Guid.Empty; } catch { o = Guid.Empty; } DEVMODE d = Now(); List<uint> hz = Rates(d);
    uint lo = d.hz; if (hz.Contains(60)) lo = 60; else if (hz.Contains(59)) lo = 59; else foreach (uint x in hz) if (x >= 48) { lo = x; break; }
    long i, k, u; GetSystemTimes(out i, out k, out u); long all = k + u; int busy = all0 > 0 && all > all0 ? (int)(100 - 100 * (i - idle0) / (all - all0)) : -1; idle0 = i; all0 = all;
    return string.Join(",", new string[] { s.ac == 1 ? "1" : "0", has && s.percent <= 100 ? s.percent.ToString() : "-1", mw.ToString(), min.ToString(), Scheme().ToString(), o.ToString(), d.hz.ToString(), lo.ToString(), (hz.Count > 0 ? hz[hz.Count - 1] : d.hz).ToString(), Read(false, CPU, BOOST).ToString(), Read(true, CPU, BOOST).ToString(), Read(true, ES, ESAT).ToString(), (s.saver & 1).ToString(), busy.ToString() });
  }
  static void Again() { if (Scheme() == BAL) PowerSetActiveScheme(IntPtr.Zero, ref BAL); } // new values count from the moment the plan is set
  public static string Set(string what, string a, string b) {
    if (what == "plan") { Guid g = new Guid(a); PowerSetActiveScheme(IntPtr.Zero, ref g); return Scheme() == g ? "ok" : "no"; }
    if (what == "overlay") { Guid g = new Guid(a), n; uint r = PowerSetActiveOverlayScheme(ref g); return r == 0 && PowerGetEffectiveOverlayScheme(out n) == 0 && n == g ? "ok" : r == 0 ? "ok unsure" : "no"; }
    if (what == "boost") { bool x = Write(false, CPU, BOOST, int.Parse(a)) & Write(true, CPU, BOOST, int.Parse(b)); Again(); return x ? "ok" : "no"; }
    if (what == "saver") { bool x = Write(true, ES, ESAT, int.Parse(a)); Again(); return x ? "ok" : "no"; }
    if (what == "hz") { uint h = uint.Parse(a); DEVMODE d = Now(); if (d.hz == h) return "ok"; if (!Rates(d).Contains(h)) return "no"; d.hz = h; d.fields = 0x400000; if (ChangeDisplaySettingsEx(null, ref d, IntPtr.Zero, 2, IntPtr.Zero) != 0) return "no"; ChangeDisplaySettingsEx(null, ref d, IntPtr.Zero, 0, IntPtr.Zero); return Now().hz == h ? "ok" : "no"; } // tried first, and only until the next restart
    return "no";
  }

  // which processes have work on the NVIDIA (or other separate) chip: "name of the chip|pid:MB,pid:MB". Windows keeps these counts itself, so asking doesn't wake the chip
  public static string Chip() {
    Dictionary<string, string> chips = new Dictionary<string, string>(); int cards = 0;
    using (RegistryKey k = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\DirectX")) if (k != null) foreach (string n in k.GetSubKeyNames()) using (RegistryKey q = k.OpenSubKey(n)) {
      if (q == null) continue; object luid = q.GetValue("AdapterLuid"), name = q.GetValue("Description"); if (luid == null || name == null) continue; string d = name.ToString(); if (d.IndexOf("Basic Render", StringComparison.OrdinalIgnoreCase) >= 0) continue; cards++;
      if (d.IndexOf("NVIDIA", StringComparison.OrdinalIgnoreCase) < 0 && d.IndexOf("Radeon RX", StringComparison.OrdinalIgnoreCase) < 0 && d.IndexOf("Intel(R) Arc(TM) A", StringComparison.OrdinalIgnoreCase) < 0) continue;
      ulong v = unchecked((ulong)Convert.ToInt64(luid)); chips["luid_0x" + ((uint)(v >> 32)).ToString("x8") + "_0x" + ((uint)v).ToString("x8")] = d;
    }
    if (chips.Count == 0) return "|"; string label = ""; Dictionary<string, long> mb = new Dictionary<string, long>();
    InstanceDataCollectionCollection all = new PerformanceCounterCategory("GPU Process Memory").ReadCategory(); InstanceDataCollection c = all["Dedicated Usage"]; if (c == null) return "|";
    foreach (InstanceData x in c.Values) { string n = x.InstanceName.ToLowerInvariant(); foreach (KeyValuePair<string, string> h in chips) if (n.Contains(h.Key) && n.StartsWith("pid_")) { label = h.Value; string pid = n.Substring(4, n.IndexOf('_', 4) - 4); long had; mb.TryGetValue(pid, out had); mb[pid] = had + x.RawValue; } }
    StringBuilder s = new StringBuilder(label + (cards > 1 ? "" : " (only)") + "|"); int i = 0; foreach (KeyValuePair<string, long> x in mb) if (x.Value > (4L << 20)) s.Append(i++ > 0 ? "," : "").Append(x.Key).Append(':').Append(x.Value >> 20); return s.ToString();
  }
  const string PREF = @"Software\Microsoft\DirectX\UserGpuPreferences";
  // the same choice as Settings, Display, Graphics: 0 Windows decides, 1 the small chip, 2 the big one. Counts from the program's next start
  public static string Prefer(string exe, int v) {
    using (RegistryKey k = Registry.CurrentUser.CreateSubKey(PREF)) { string was = k.GetValue(exe) as string ?? "", rest = ""; foreach (string p in was.Split(';')) if (p != "" && !p.StartsWith("GpuPreference=")) rest += p + ";"; if (v == 0 && rest == "") k.DeleteValue(exe, false); else k.SetValue(exe, rest + (v == 0 ? "" : "GpuPreference=" + v + ";")); }
    return Prefers(exe) == v ? "ok" : "no";
  }
  static int Prefers(string exe) { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(PREF)) { string s = k == null ? null : k.GetValue(exe) as string; if (s != null) foreach (string p in s.Split(';')) if (p.StartsWith("GpuPreference=")) { int v; if (int.TryParse(p.Substring(14), out v)) return v; } } return 0; }
  public static string Prefs(string exes) { StringBuilder s = new StringBuilder(); foreach (string e in exes.Split(',')) s.Append(s.Length > 0 ? "," : "").Append(Prefers(Encoding.UTF8.GetString(Convert.FromBase64String(e)))); return s.ToString(); }

  // what starts with Windows: the same list and the same switch as Task Manager. where,on,mine,name,command;...
  const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run", OK = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\";
  static bool On(RegistryKey root, string sub, string name) { using (RegistryKey k = root.OpenSubKey(OK + sub)) { byte[] b = k == null ? null : k.GetValue(name) as byte[]; return b == null || b.Length == 0 || (b[0] & 1) == 0; } }
  static void Add(StringBuilder s, string where, bool on, bool mine, string name, string cmd) { if (s.Length > 0) s.Append(';'); s.Append(where).Append(',').Append(on ? 1 : 0).Append(',').Append(mine ? 1 : 0).Append(',').Append(B64(name)).Append(',').Append(B64(cmd)); }
  public static string Starts() {
    StringBuilder s = new StringBuilder(); object[][] all = { new object[] { "u", Registry.CurrentUser, RUN, "Run" }, new object[] { "m", Registry.LocalMachine, RUN, "Run" }, new object[] { "w", Registry.LocalMachine, @"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run", "Run32" } };
    foreach (object[] a in all) using (RegistryKey k = ((RegistryKey)a[1]).OpenSubKey((string)a[2])) if (k != null) foreach (string n in k.GetValueNames()) if (n != "") Add(s, (string)a[0], On((RegistryKey)a[1], (string)a[3], n), (string)a[0] == "u", n, Convert.ToString(k.GetValue(n)));
    string f = Environment.GetFolderPath(Environment.SpecialFolder.Startup); if (Directory.Exists(f)) foreach (string p in Directory.GetFiles(f)) { string n = Path.GetFileName(p); if (!n.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) Add(s, "f", On(Registry.CurrentUser, "StartupFolder", n), true, n, p); }
    using (RegistryKey k = Registry.CurrentUser.OpenSubKey(STORE)) if (k != null) foreach (string p in k.GetSubKeyNames()) using (RegistryKey q = k.OpenSubKey(p)) if (q != null) foreach (string t in q.GetSubKeyNames()) using (RegistryKey r = q.OpenSubKey(t)) { object v = r == null ? null : r.GetValue("State"); if (v is int && r.GetValue("UserEnabledStartupOnce") != null) Add(s, "p", (int)v == 2, true, p + "\\" + t, ""); } // Store programs: 2 is on, 1 is off by you
    return s.Length == 0 ? "-" : s.ToString();
  }
  const string STORE = @"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\SystemAppData";
  // services that start by themselves and aren't Windows' own shared ones: name,shown name,file;...
  public static string Services() {
    StringBuilder s = new StringBuilder(); using (RegistryKey k = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Services")) if (k != null) foreach (string n in k.GetSubKeyNames()) try { using (RegistryKey q = k.OpenSubKey(n)) {
      if (q == null) continue; object st = q.GetValue("Start"), ty = q.GetValue("Type"); if (!(st is int) || (int)st != 2 || !(ty is int) || ((int)ty & 0x30) == 0) continue; string f = Convert.ToString(q.GetValue("ImagePath")); if (f == "" || f.IndexOf("svchost.exe", StringComparison.OrdinalIgnoreCase) >= 0) continue;
      string d = Convert.ToString(q.GetValue("DisplayName")); int i = d.LastIndexOf(';'); if (d.StartsWith("@")) d = i > 0 ? d.Substring(i + 1) : n; s.Append(s.Length > 0 ? ";" : "").Append(B64(n)).Append(',').Append(B64(d)).Append(',').Append(B64(f)); } } catch { } return s.Length == 0 ? "-" : s.ToString();
  }
  public static string Start(string where, string name, bool on) {
    if (where == "p") { using (RegistryKey k = Registry.CurrentUser.OpenSubKey(STORE + "\\" + name, true)) { if (k == null) return "no"; k.SetValue("State", on ? 2 : 1, RegistryValueKind.DWord); return (int)k.GetValue("State") == (on ? 2 : 1) ? "ok" : "no"; } }
    if (where != "u" && where != "f") return "admin"; string sub = where == "u" ? "Run" : "StartupFolder"; byte[] b = new byte[12]; b[0] = (byte)(on ? 2 : 3); if (!on) BitConverter.GetBytes(DateTime.UtcNow.ToFileTimeUtc()).CopyTo(b, 4);
    using (RegistryKey k = Registry.CurrentUser.CreateSubKey(OK + sub)) k.SetValue(name, b, RegistryValueKind.Binary); return On(Registry.CurrentUser, sub, name) == on ? "ok" : "no";
  }
}
