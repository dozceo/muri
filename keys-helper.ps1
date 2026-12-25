# Muri's two keys: the Windows key pressed on its own, and the Copilot key.
# It runs only when you chose something for them in Settings. It looks at whether another key was pressed in between,
# so Win+E, Win+Shift+S and the rest stay as they are. Nothing you type is kept, written down or sent.
# Close Muri and the keys are Windows' own again. From the app, one line each: keys <0|1> <0|1> | beat | again | quit
$ErrorActionPreference = 'Stop'
try { Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class MuriKeys {
  [StructLayout(LayoutKind.Sequential)] struct KB { public uint vk, scan, flags, time; public UIntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public KEY ki; }
  [StructLayout(LayoutKind.Sequential)] struct KEY { public ushort vk, scan; public uint flags, time; public UIntPtr extra; public int pad1, pad2; }
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr h; public uint m; public UIntPtr w; public IntPtr l; public uint t; public int x, y; }
  delegate IntPtr Proc(int code, IntPtr w, IntPtr l);
  [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int id, Proc p, IntPtr mod, uint thread);
  [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int code, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("user32.dll")] static extern bool PostThreadMessage(uint thread, uint m, UIntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);

  const uint TAG = 0x4D555249; const ushort QUIET = 0xE8, TAP = 0x7C, COPILOT = 0x7D; // a key that means nothing; F13 and F14, which Muri listens for
  static Proc keep; static IntPtr hook; static uint thread; static int beat; static volatile bool winOn, copilotOn;
  static bool held, other, quiet, ate; static int heldAt;

  static INPUT K(ushort vk, bool up) { INPUT i = new INPUT(); i.type = 1; i.ki.vk = vk; i.ki.flags = (up ? 2u : 0u) | (vk == 0x5B || vk == 0x5C ? 1u : 0u); i.ki.extra = new UIntPtr(TAG); return i; }
  static void Send(params INPUT[] k) { SendInput((uint)k.Length, k, Marshal.SizeOf(typeof(INPUT))); }
  static bool Down(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }
  static bool Alive() { return unchecked(Environment.TickCount - beat) < 40000; } // if Muri stops answering, the keys are Windows' own again

  // true: Windows doesn't see this key. Nothing is stored or sent anywhere: it only knows whether another key was pressed in between
  static bool Eat(ushort vk, bool up) {
    if (vk == 0x5B || vk == 0x5C) {
      if (!up) { int now = Environment.TickCount; if (!held || unchecked(now - heldAt) > 1500) { held = true; quiet = false; other = Down(0x10) || Down(0x11) || Down(0x12); } heldAt = now; return false; }
      bool tap = held && !other && winOn && Alive(), hush = quiet; held = quiet = false;
      if (tap) { Send(K(QUIET, false), K(QUIET, true), K(vk, true), K(TAP, false), K(TAP, true)); return true; }
      if (hush) { Send(K(QUIET, false), K(QUIET, true), K(vk, true)); return true; }
      return false;
    }
    if (vk == 0x86) { // the Copilot key is Windows + Shift + F23
      if (up) { bool a = ate; ate = false; return a; }
      if (ate) return true;
      if (copilotOn && Alive() && (held || Down(0x5B) || Down(0x5C))) { ate = other = quiet = true; Send(K(COPILOT, false), K(COPILOT, true)); return true; }
    }
    if (!up) other = true;
    return false;
  }
  static IntPtr On(int code, IntPtr w, IntPtr l) {
    if (code >= 0) { KB k = (KB)Marshal.PtrToStructure(l, typeof(KB)); if (k.extra != new UIntPtr(TAG) && Eat((ushort)k.vk, (k.flags & 0x80) != 0)) return new IntPtr(1); }
    return CallNextHookEx(hook, code, w, l);
  }
  static void Hook() { if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook); held = other = quiet = ate = false; hook = winOn || copilotOn ? SetWindowsHookEx(13, keep, GetModuleHandle(null), 0) : IntPtr.Zero; }

  public static void Tell(string s) { // keys <0|1> <0|1> | beat | again
    beat = Environment.TickCount; string[] p = s.Trim().Split(' ');
    if (p[0] == "keys" && p.Length > 2) { winOn = p[1] == "1"; copilotOn = p[2] == "1"; } else if (p[0] != "again") return;
    PostThreadMessage(thread, 0x8001, UIntPtr.Zero, IntPtr.Zero);
  }
  static void Listen() { try { string s; while ((s = Console.In.ReadLine()) != null && s.Trim() != "quit") Tell(s); } catch { } Environment.Exit(0); } // Muri closed: so does this, and the keys go back
  public static void Run(bool listen) {
    keep = On; thread = GetCurrentThreadId(); beat = Environment.TickCount; try { Thread.CurrentThread.Priority = ThreadPriority.Highest; } catch { }
    MSG m; PostThreadMessage(thread, 0x8001, UIntPtr.Zero, IntPtr.Zero);
    if (listen) { Thread t = new Thread(Listen); t.IsBackground = true; t.Start(); }
    Console.Out.WriteLine("ready"); Console.Out.Flush();
    while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) if (m.m == 0x8001) { Hook(); if ((winOn || copilotOn) && hook == IntPtr.Zero) Console.Out.WriteLine("error " + Marshal.GetLastWin32Error()); else Console.Out.WriteLine(hook == IntPtr.Zero ? "off" : "on"); Console.Out.Flush(); }
  }
}
"@ } catch { [Console]::Out.WriteLine('error ' + ($_.Exception.Message -replace '\s+', ' ')); exit 1 }
[MuriKeys]::Run($true)
