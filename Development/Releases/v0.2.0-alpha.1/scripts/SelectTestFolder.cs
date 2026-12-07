// Drives the folder picker owned by the synthetic desktop-test process.
using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Automation;

internal static class SelectTestFolder
{
    private const uint EmReplaceSel = 0x00C2;
    private delegate bool EnumCallback(IntPtr hwnd, IntPtr context);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumCallback callback, IntPtr context);
    [DllImport("user32.dll")] private static extern IntPtr GetWindow(IntPtr hwnd, uint flag);
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetClassName(IntPtr hwnd, StringBuilder name, int capacity);
    private static AutomationElement FindPicker(uint processId)
    {
        IntPtr found = IntPtr.Zero;
        EnumWindows(delegate(IntPtr hwnd, IntPtr context) {
            var name = new StringBuilder(80);
            GetClassName(hwnd, name, name.Capacity);
            if (name.ToString() != "#32770") return true;
            for (var owner = hwnd; owner != IntPtr.Zero; owner = GetWindow(owner, 4)) {
                uint pid;
                GetWindowThreadProcessId(owner, out pid);
                if (pid == processId) { found = hwnd; return false; }
            }
            return true;
        }, IntPtr.Zero);
        return found == IntPtr.Zero ? null : AutomationElement.FromHandle(found);
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr SendMessage(IntPtr handle, uint message, IntPtr value, string text);

    private static void Confirm(AutomationElement dialog)
    {
        var selector = new AndCondition(
            new PropertyCondition(AutomationElement.AutomationIdProperty, "1"),
            new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button));
        var button = dialog.FindFirst(TreeScope.Descendants, selector);
        if (button == null) throw new Exception("Select Folder button unavailable.");
        ((InvokePattern)button.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
    }

    [MTAThread]
    private static void Main(string[] args)
    {
        var processId = uint.Parse(args[0]);
        var deadline = DateTime.UtcNow.AddSeconds(15);
        AutomationElement dialog;
        do
        {
            dialog = FindPicker(processId);
            if (dialog == null) Thread.Sleep(100);
        } while (dialog == null && DateTime.UtcNow < deadline);
        if (dialog == null) throw new Exception("The workspace folder picker did not open.");
        if (args[1] == "--cancel")
        {
            ((WindowPattern)dialog.GetCurrentPattern(WindowPattern.Pattern)).Close();
            return;
        }

        AutomationElement field = null;
        var edit = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit);
        do {
            var edits = dialog.FindAll(TreeScope.Descendants, edit).Cast<AutomationElement>();
            field = edits.FirstOrDefault(e => e.Current.AutomationId == "1152" ||
                e.Current.Name.StartsWith("Folder", StringComparison.OrdinalIgnoreCase));
            if (field == null) Thread.Sleep(100);
        } while (field == null && DateTime.UtcNow < deadline);
        if (field == null) throw new Exception("Folder name field unavailable.");
        field.SetFocus();
        var value = (ValuePattern)field.GetCurrentPattern(ValuePattern.Pattern);
        value.SetValue("");
        // A native edit notifies the shell's folder picker that its selection changed.
        SendMessage(new IntPtr(field.Current.NativeWindowHandle), EmReplaceSel, new IntPtr(1), args[1]);
        if (!string.Equals(value.Current.Value, args[1], StringComparison.OrdinalIgnoreCase))
            throw new Exception("The folder picker did not accept the requested path.");
        Confirm(dialog);

        // Some Windows versions navigate first and then require confirmation of the displayed folder.
        var toolbar = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.ToolBar);
        var folderName = Path.GetFileName(args[1]);
        for (int i = 0; i < 30; i++)
        {
            Thread.Sleep(150);
            var active = FindPicker(processId);
            if (active == null) return;
            var bars = active.FindAll(TreeScope.Descendants, toolbar).Cast<AutomationElement>();
            if (bars.Any(bar => bar.Current.Name.EndsWith(folderName, StringComparison.OrdinalIgnoreCase)))
            {
                Confirm(active);
                return;
            }
        }
        throw new Exception("The workspace folder picker did not finish selecting the test folder.");
    }
}
