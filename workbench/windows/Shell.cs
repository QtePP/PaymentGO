using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace PaymentGo;

internal static class Program
{
    // .NET can extract native libraries under the run-specific bundle directory.
    private static void SetLoader()
    {
        var rid = System.Runtime.InteropServices.RuntimeInformation.RuntimeIdentifier;
        var folder = Path.Combine(AppContext.BaseDirectory, "runtimes", rid, "native");
        using var source = File.OpenRead(Path.Combine(folder, "WebView2Loader.dll"));
        if (!Boundary.IsPinnedLoader(rid, source))
            throw new InvalidDataException("WebView2Loader 与目标架构或锁定版本不匹配。");
        CoreWebView2Environment.SetLoaderDllFolderPath(folder);
    }

    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        try
        {
            SetLoader();
            using var window = new Workspace();
            Application.Run(window);
        }
        catch (Exception e)
        {
            MessageBox.Show($"启动中断，请检查 WebView2 Runtime 和文件完整性。\n{e.GetType().Name} · 0x{e.HResult:X8}",
                "PaymentGo", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}

internal sealed class Workspace : Form
{
#if PG_DSH
    private const string Profile = "SdkPreview";
    private readonly Sidecar service = new();
#else
    private const string Profile = "Offline";
#endif
    private readonly WebView2 frame = new() { Dock = DockStyle.Fill };
    private readonly Label status = new()
    {
        Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleCenter,
        Text = "正在打开 PaymentGo…", BackColor = Color.White, ForeColor = Color.FromArgb(23, 34, 54)
    };
    private readonly CancellationTokenSource lifetime = new();
    private bool shuttingDown;
    private bool allowClose;
    private bool reporting;

    public Workspace()
    {
        Text = Profile == "Offline" ? "PaymentGo · 离线演练" : "PaymentGo · DSH 联调演练";
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.White;
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96, 96);
        var area = Screen.PrimaryScreen?.WorkingArea.Size ?? new Size(1280, 800);
        ClientSize = new Size(Math.Min(1440, (int)(area.Width * 0.92)), Math.Min(920, (int)(area.Height * 0.88)));
        MinimumSize = new Size(620, 420);
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Controls.Add(frame);
        Controls.Add(status);
        status.BringToFront();
        Shown += async (_, _) => await InitialiseAsync();
    }

    private async Task InitialiseAsync()
    {
        try
        {
            string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "PaymentGoWorkbench", Profile, "WebView2");
            CoreWebView2EnvironmentOptions? options = null;
            var smokePort = Environment.GetEnvironmentVariable("PG_SMOKE_CDP_PORT");
            if (!string.IsNullOrWhiteSpace(smokePort) && int.TryParse(smokePort, out var parsedPort))
            {
                // Test-only surface: enabling this environment variable opens a local CDP port
                // for the Windows runner smoke. Normal launches do not set it.
                options = new CoreWebView2EnvironmentOptions
                {
                    AdditionalBrowserArguments = "--remote-debugging-port=" + parsedPort,
                };
            }
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: data, options: options);
            if (shuttingDown) return;
            if (!string.Equals(Path.TrimEndingDirectorySeparator(environment.UserDataFolder),
                    Path.TrimEndingDirectorySeparator(data), StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("WebView2 未使用独立的演练数据目录。");
            await frame.EnsureCoreWebView2Async(environment);
            if (shuttingDown) return;
#if PG_DSH
            status.Text = "正在连接随包的本机演练服务…";
            var start = await service.StartAsync(lifetime.Token);
            if (shuttingDown) return;
            _ = WatchServiceAsync();
#else
            var start = new Uri(Boundary.OfflineOrigin);
#endif
            OpenPage(environment, start);
        }
        catch (Exception ex) when (!shuttingDown)
        {
            var message = ex is WebView2RuntimeNotFoundException
                ? "未找到 WebView2 Runtime。请通过公司软件中心安装或修复运行时。"
                : "工作台初始化失败。请检查 WebView2 Runtime，并核对安装包是否完整。";
            Fail($"{message}\n{ex.GetType().Name} · 0x{ex.HResult:X8}");
        }
        catch (Exception) when (shuttingDown)
        {
            // Closing can cancel a pending WebView or Node readiness operation.
        }
    }

#if PG_DSH
    private async Task WatchServiceAsync()
    {
        try
        {
            await service.ExitedAsync();
            Fail("本机演练服务意外结束。为避免重复提交，请重新打开工作台并核对未完成任务。");
        }
        catch (Exception ex)
        {
            Fail($"无法确认演练服务状态。请退出后重试。\n{ex.GetType().Name}");
        }
    }
#endif

    private void OpenPage(CoreWebView2Environment environment, Uri start)
    {
        var web = frame.CoreWebView2;
        frame.AllowExternalDrop = false;
        web.Settings.IsGeneralAutofillEnabled = false;
        web.Settings.IsPasswordAutosaveEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        web.Settings.AreHostObjectsAllowed = false;
        web.Settings.AreDefaultContextMenusEnabled = false;
        web.Settings.IsWebMessageEnabled = false;
        web.NewWindowRequested += (_, e) => e.Handled = true;
        // The redesigned workbench embeds its legacy bundles through one srcdoc iframe.
        // Only local about: documents are allowed; all other nested navigation stays blocked.
        web.FrameNavigationStarting += (_, e) => e.Cancel = e.Uri is not ("about:srcdoc" or "about:blank");
        web.LaunchingExternalUriScheme += (_, e) => e.Cancel = true;
        web.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
        web.NavigationStarting += (_, e) => e.Cancel = !Boundary.Matches(start, e.Uri, true);
        web.DownloadStarting += (_, e) =>
        {
            var trusted = e.DownloadOperation.Uri.StartsWith("blob:" + start.AbsoluteUri, StringComparison.Ordinal);
            e.Cancel = !trusted;
        };
        web.ProcessFailed += (_, e) =>
        {
            if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.BrowserProcessExited
                or CoreWebView2ProcessFailedKind.RenderProcessExited)
                Fail("工作台视图意外结束。请重新打开应用并核对未完成任务。");
        };
        web.NavigationCompleted += (_, e) =>
        {
            if (shuttingDown) return;
            if (!e.IsSuccess && status.Visible) Fail("页面载入失败，状态为 " + e.WebErrorStatus);
            if (e.IsSuccess)
            {
                status.Hide();
                frame.Focus();
            }
        };

#if !PG_DSH
        using var page = typeof(Program).Assembly.GetManifestResourceStream("PaymentGo.html")
            ?? throw new FileNotFoundException("安装包缺少工作台。");
        using var memory = new MemoryStream();
        page.CopyTo(memory);
        var app = memory.ToArray();
#endif
        web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
            CoreWebView2WebResourceRequestSourceKinds.All);
        web.WebResourceRequested += (_, e) =>
        {
#if PG_DSH
            if (!shuttingDown && Boundary.Matches(start, e.Request.Uri, false)) return;
#else
            if (!shuttingDown && e.Request.Method == "GET" && Boundary.Matches(start, e.Request.Uri, true))
            {
                e.Response = environment.CreateWebResourceResponse(new MemoryStream(app, writable: false), 200, "OK",
                    "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
                return;
            }
#endif
            e.Response = environment.CreateWebResourceResponse(null, 404, "Not Found", "Cache-Control: no-store");
        };
        web.Navigate(start.AbsoluteUri);
    }

    private void Fail(string message)
    {
        if (shuttingDown || reporting || IsDisposed) return;
        reporting = true;
        MessageBox.Show(this, message, "PaymentGo", MessageBoxButtons.OK, MessageBoxIcon.Error);
        Close();
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!allowClose)
        {
            e.Cancel = true;
            if (!shuttingDown)
            {
                shuttingDown = true;
                lifetime.Cancel();
                BeginInvoke((Action)Shutdown);
            }
        }
        base.OnFormClosing(e);
    }

    private async void Shutdown()
    {
        try
        {
            status.Text = "正在结束演练…";
            status.Show();
            status.BringToFront();
            frame.Dispose();
#if PG_DSH
            await service.StopAsync();
#else
            await Task.Yield();
#endif
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, $"演练退出时未收到完整的关闭回执，请检查未完成的任务。\n{ex.GetType().Name}",
                "PaymentGo", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        finally
        {
#if PG_DSH
            service.Dispose();
#endif
            lifetime.Dispose();
            allowClose = true;
            Close();
        }
    }
}
