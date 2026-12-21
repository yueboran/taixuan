Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class BossDesktop {
    [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    public static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, uint flags, uint access, IntPtr security);
    [DllImport("user32.dll")] public static extern bool CloseDesktop(IntPtr handle);
}
"@
function New-CaptureDesktop {
    $handle=[BossDesktop]::CreateDesktop('BossCapture',[IntPtr]::Zero,[IntPtr]::Zero,0,0x10000000,[IntPtr]::Zero)
    if(!$handle){throw 'Cannot create BOSS capture desktop'}
    return $handle
}
