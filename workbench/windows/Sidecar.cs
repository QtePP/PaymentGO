using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

namespace PaymentGo;

/// Only the DSH directory build uses this private, per-window Node host.
internal sealed class Sidecar : IDisposable
{
    private Process? process;
    private SafeFileHandle? job;

    public async Task<Uri> StartAsync(CancellationToken token)
    {
        string root = Path.GetDirectoryName(Environment.ProcessPath) ?? throw new DirectoryNotFoundException();
        string work = Path.Combine(root, "workbench");
        string runtime = Path.Combine(root, "node");
        var start = new ProcessStartInfo(Path.Combine(runtime, "node.exe"))
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            WorkingDirectory = work,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = new UTF8Encoding(false),
            StandardOutputEncoding = Encoding.UTF8
        };
        start.ArgumentList.Add("server.mjs");
        start.ArgumentList.Add("--stdio");
        start.Environment.Clear();
        var sandbox = Directory.CreateDirectory(Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PaymentGoWorkbench", "SdkPreview", "Service"));
        start.Environment["USERPROFILE"] = start.Environment["HOME"] = sandbox.FullName;
        start.Environment["APPDATA"] = sandbox.CreateSubdirectory("Roaming").FullName;
        start.Environment["LOCALAPPDATA"] = sandbox.CreateSubdirectory("Local").FullName;
        start.Environment["TEMP"] = start.Environment["TMP"] = sandbox.CreateSubdirectory("Temp").FullName;
        start.Environment["SystemRoot"] = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
        start.Environment["PATH"] = runtime;
        job = CreateJob();
        token.ThrowIfCancellationRequested();
        process = Process.Start(start) ?? throw new InvalidOperationException("无法启动随包的 Node。");
        if (!AssignProcessToJobObject(job, process.SafeHandle))
        {
            int code = Marshal.GetLastWin32Error();
            process.Kill(entireProcessTree: true);
            throw new Win32Exception(code);
        }
        // Drain output without writing user text or runtime diagnostics to permanent files.
        _ = process.StandardError.BaseStream.CopyToAsync(Stream.Null);
        var line = await process.StandardOutput.ReadLineAsync(token).AsTask().WaitAsync(TimeSpan.FromSeconds(25), token);
        var target = Boundary.ReadReady(line);
        _ = process.StandardOutput.BaseStream.CopyToAsync(Stream.Null);
        if (process.HasExited) throw new InvalidOperationException("演练服务已退出。");
        return target;
    }

    public Task ExitedAsync() => process?.WaitForExitAsync() ?? Task.CompletedTask;

    public async Task StopAsync()
    {
        if (process == null || process.HasExited) return;
        try
        {
            await process.StandardInput.WriteLineAsync("stop");
            process.StandardInput.Close();
            await process.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(15));
            if (process.ExitCode != 0) throw new InvalidOperationException("演练服务非正常退出。");
        }
        catch (IOException) when (process.HasExited && process.ExitCode == 0)
        {
            // The child can honor EOF and exit before the explicit line is flushed.
        }
    }

    public void Dispose()
    {
        job?.Dispose();
        process?.Dispose();
    }

    // If the main window exits abruptly, Windows releases the owned process group.
    private static SafeFileHandle CreateJob()
    {
        const uint KillOnJobClose = 0x2000;
        const int ExtendedLimitInformation = 9;
        var handle = CreateJobObjectW(IntPtr.Zero, null);
        var info = new ExtendedLimits { Basic = new BasicLimits { LimitFlags = KillOnJobClose } };
        if (handle.IsInvalid ||
            !SetInformationJobObject(handle, ExtendedLimitInformation, ref info, (uint)Marshal.SizeOf<ExtendedLimits>()))
        {
            var error = new Win32Exception(Marshal.GetLastWin32Error());
            handle.Dispose();
            throw error;
        }
        return handle;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct BasicLimits
    {
        public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
        public uint LimitFlags;
        public nuint MinimumWorkingSetSize, MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public nuint Affinity;
        public uint PriorityClass, SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ExtendedLimits
    {
        public BasicLimits Basic;
        public ulong ReadOperations, WriteOperations, OtherOperations, ReadBytes, WriteBytes, OtherBytes;
        public nuint ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, SetLastError = true)]
    private static extern SafeFileHandle CreateJobObjectW(IntPtr attributes, string? name);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetInformationJobObject(SafeFileHandle job, int infoClass, ref ExtendedLimits limits, uint size);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool AssignProcessToJobObject(SafeFileHandle job, SafeProcessHandle process);
}
