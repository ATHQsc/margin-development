// Drives the folder picker owned by the synthetic desktop-test process.
using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Automation;

internal static class SelectTestFolder
{
    private const uint EmReplaceSel = 0x00C2;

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
        var picker = new AndCondition(
            new PropertyCondition(AutomationElement.ProcessIdProperty, int.Parse(args[0])),
            new PropertyCondition(AutomationElement.ClassNameProperty, "#32770"));
        var deadline = DateTime.UtcNow.AddSeconds(15);
        AutomationElement dialog;
        do
        {
            dialog = AutomationElement.RootElement.FindFirst(TreeScope.Children, picker);
            if (dialog == null) Thread.Sleep(100);
        } while (dialog == null && DateTime.UtcNow < deadline);
        if (dialog == null) throw new Exception("The workspace folder picker did not open.");

        var field = dialog.FindFirst(TreeScope.Descendants,
            new PropertyCondition(AutomationElement.AutomationIdProperty, "1152"));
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
            var active = AutomationElement.RootElement.FindFirst(TreeScope.Children, picker);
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
