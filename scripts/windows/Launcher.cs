using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Threading;
using System.Windows.Forms;

internal sealed class Launcher : Form
{
    private static readonly bool Chinese = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh";
    private static string L(string zh, string en) { return Chinese ? zh : en; }
    private readonly bool smoke;
    private readonly EventWaitHandle activate;
    private readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    private readonly Label status = new Label();
    private readonly Button open = new Button();
    private readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
    private Process server;
    private string url;
    private bool closing;
    private DateTime started;
    private const string Port = "48761";

    private Launcher(bool smoke, EventWaitHandle activate)
    {
        this.smoke = smoke;
        this.activate = activate;
        Text = L("像素维修站", "Pixel Repair Lab");
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(420, 208);
        MaximizeBox = false;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        BackColor = Color.FromArgb(240, 248, 244);
        Font = new Font("Segoe UI", 10);
        var mark = new PictureBox { Image = Icon.ToBitmap(), Location = new Point(24, 24), Size = new Size(38, 38), SizeMode = PictureBoxSizeMode.Zoom };
        var heading = new Label { Text = Text, AutoSize = true, Location = new Point(72, 24), Font = new Font(Font.FontFamily, 18, FontStyle.Bold), ForeColor = Color.FromArgb(28, 68, 54) };
        status.SetBounds(24, 77, 371, 63);
        open.SetBounds(24, 150, 176, 38);
        open.BackColor = Color.FromArgb(23, 107, 79);
        open.ForeColor = Color.White;
        open.FlatStyle = FlatStyle.Flat;
        open.Click += delegate { if (server == null) StartGame(); else OpenGame(); };
        Controls.AddRange(new Control[] { mark, heading, status, open });
        timer.Interval = 300;
        timer.Tick += delegate {
            if (activate != null && activate.WaitOne(0)) {
                if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                Activate();
                if (url != null) OpenGame();
            }
            if (server != null && url == null && (DateTime.UtcNow - started).TotalSeconds > 30)
                Failed(L("启动超时，请再试一次。", "Startup timed out. Please try again."));
        };
        Shown += delegate {
            if (smoke) Hide();
            timer.Start();
            StartGame();
        };
        FormClosing += delegate { closing = true; timer.Stop(); StopServer(); };
    }

    private void OnUI(MethodInvoker action)
    {
        try { if (IsHandleCreated && !IsDisposed) BeginInvoke(action); }
        catch (InvalidOperationException) { /* The window closed while Node was exiting. */ }
    }

    private void StartGame()
    {
        try {
            var data = smoke ? Environment.GetEnvironmentVariable("PIXEL_REPAIR_SMOKE_DIR")
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PixelRepairLab");
            Directory.CreateDirectory(data);
            var game = Path.Combine(root, "game");
            var python = Path.Combine(root, "runtime", "python", "python.exe");
            var entry = Path.Combine(game, "server", "index.mjs");
            if (!File.Exists(entry) || !File.Exists(python))
                throw new IOException(L("请先完整解压游戏压缩包。", "Extract the entire game ZIP before opening it."));
            var config = Path.Combine(data, ".env");
            var info = new ProcessStartInfo(Path.Combine(root, "runtime", "node.exe")) {
                Arguments = (File.Exists(config) ? "--env-file=.env " : "") + "\"" + entry + "\" --production --parent-stdin",
                WorkingDirectory = data, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true
            };
            info.EnvironmentVariables["HOST"] = "127.0.0.1";
            info.EnvironmentVariables["PORT"] = smoke ? "0" : Port;
            info.EnvironmentVariables["PIXEL_REPAIR_DATA_DIR"] = data;
            info.EnvironmentVariables["PIXEL_REPAIR_ENV_FILE"] = config;
            info.EnvironmentVariables["PIXEL_REPAIR_PYTHON"] = python;
            // A developer's Node preload or AI credentials should not leak into the game.
            foreach (var key in new[] { "NODE_OPTIONS", "NODE_PATH", "AI_API_KEY", "AI_API_BASE_URL", "AI_API_MODEL" })
                info.EnvironmentVariables.Remove(key);
            string lastError = null;
            var child = new Process { StartInfo = info, EnableRaisingEvents = true };
            child.OutputDataReceived += delegate(object sender, DataReceivedEventArgs args) {
                const string prefix = "Pixel Repair Lab is running at ";
                if (args.Data == null || !args.Data.StartsWith(prefix, StringComparison.Ordinal)) return;
                Uri address;
                if (!Uri.TryCreate(args.Data.Substring(prefix.Length), UriKind.Absolute, out address)
                    || address.Scheme != "http" || address.Host != "127.0.0.1" || address.Port < 1) return;
                OnUI(delegate {
                    if (server != child || closing) return;
                    url = address.GetLeftPart(UriPartial.Authority);
                    if (smoke) {
                        Console.WriteLine(url);
                        Console.Out.Flush();
                        var input = new Thread(delegate() { Console.ReadLine(); OnUI(delegate { Close(); }); });
                        input.IsBackground = true;
                        input.Start();
                        return;
                    }
                    status.Text = L("游戏已打开。玩完后关闭此窗口即可退出维修站。", "Your game is open. Close this window when you are finished playing.");
                    open.Enabled = true;
                    OpenGame();
                });
            };
            child.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs args) {
                if (!String.IsNullOrEmpty(args.Data)) Interlocked.Exchange(ref lastError, args.Data);
            };
            child.Exited += delegate {
                OnUI(delegate {
                    if (server != child || closing) return;
                    Failed(L("游戏服务已停止。", "The game service stopped.") + " " +
                        (lastError ?? L("请重新打开。", "Try opening it again.")));
                });
            };
            status.Text = L("正在打开维修站…", "Opening the workshop…");
            open.Text = L("打开游戏", "Open game");
            open.Enabled = false;
            started = DateTime.UtcNow;
            server = child;
            child.Start();
            child.BeginOutputReadLine();
            child.BeginErrorReadLine();
        } catch (Exception ex) { Failed(ex.Message); }
    }

    private void OpenGame()
    {
        try {
            var edge = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft", "Edge", "Application", "msedge.exe");
            if (File.Exists(edge)) Process.Start(new ProcessStartInfo(edge, "--app=" + url) { UseShellExecute = true });
            else Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        } catch {
            status.Text = L("请在浏览器中打开 ", "Open this address in your browser: ") + url;
        }
    }

    private void Failed(string message)
    {
        StopServer();
        if (smoke) { Console.Error.WriteLine(message); Environment.ExitCode = 1; Close(); return; }
        status.Text = message;
        open.Enabled = true;
        open.Text = L("重试", "Try again");
    }

    private void StopServer()
    {
        var child = server;
        url = null;
        server = null;
        if (child == null) return;
        try {
            // The child's --parent-stdin also receives EOF if Windows terminates this launcher.
            child.StandardInput.Close();
            if (!child.WaitForExit(2000)) child.Kill();
        } catch (InvalidOperationException) { }
        finally { child.Dispose(); }
    }

    [STAThread]
    private static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if (Array.IndexOf(args, "--smoke-test") >= 0) { Application.Run(new Launcher(true, null)); return; }
        bool owner;
        using (var activate = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\PixelRepairLab.Open"))
        using (var instance = new Mutex(true, @"Local\PixelRepairLab.App", out owner)) {
            if (owner) Application.Run(new Launcher(false, activate));
            else activate.Set();
        }
    }
}
