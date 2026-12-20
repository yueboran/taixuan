# Explicitly select the user's desktop: a development server may inherit a
# private desktop, where Chrome is reachable over CDP but has no visible window.
Add-Type @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;
public static class InteractiveProcess {
 [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
 public struct StartupInfo {
  public int cb; public string reserved; public string desktop; public string title;
  public int x,y,width,height,charsX,charsY,fill,flags; public short show,reservedSize;
  public IntPtr reservedPointer,input,output,error;
 }
 [StructLayout(LayoutKind.Sequential)]
 public struct ProcessInfo { public IntPtr process,thread; public uint pid,tid; }
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern bool CreateProcess(string app,StringBuilder command,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string directory,ref StartupInfo startup,out ProcessInfo info);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
 [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
 [DllImport("user32.dll")] static extern IntPtr GetThreadDesktop(uint id);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern bool GetUserObjectInformation(IntPtr handle,int index,StringBuilder value,int size,out int needed);
 public static string DesktopName() { var value=new StringBuilder(256);int needed;if(!GetUserObjectInformation(GetThreadDesktop(GetCurrentThreadId()),2,value,512,out needed))throw new Win32Exception();return value.ToString(); }
 public static uint Start(string executable,string arguments,string desktop) { return Start(executable,arguments,desktop,1); }
 public static uint Start(string executable,string arguments,string desktop,short show) {
  var startup=new StartupInfo();startup.cb=Marshal.SizeOf(startup);
  startup.desktop=desktop;startup.flags=1;startup.show=show;
  ProcessInfo info;
  if(!CreateProcess(executable,new StringBuilder("\""+executable+"\" "+arguments),IntPtr.Zero,IntPtr.Zero,false,0,IntPtr.Zero,null,ref startup,out info))throw new Win32Exception(Marshal.GetLastWin32Error());
  CloseHandle(info.thread);CloseHandle(info.process);return info.pid;
 }
}
'@
function Start-InteractiveBrowser([string]$ExecutablePath, [string[]]$Arguments) {
    $quoted = $Arguments | ForEach-Object { '"' + $_.Replace('"', '\"') + '"' }
    [InteractiveProcess]::Start($ExecutablePath, ($quoted -join ' '), 'WinSta0\Default')
}
