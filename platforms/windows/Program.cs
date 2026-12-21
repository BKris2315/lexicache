using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class LexiCache : Form
{
    private const string Home = "https://folio.invalid/index.html";
    private readonly WebView2 browser = new WebView2 { Dock = DockStyle.Fill };

    [STAThread]
    public static void Main()
    {
        Application.EnableVisualStyles();
        Application.Run(new LexiCache());
    }

    private LexiCache()
    {
        Text = "LexiCache";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        ClientSize = new Size(1120, 850);
        MinimumSize = new Size(400, 480);
        Controls.Add(browser);
        Shown += Start;
    }

    private static void OpenExternal(string address)
    {
        if (Uri.TryCreate(address, UriKind.Absolute, out var url) &&
            url.Scheme == "https" && url.Host != "folio.invalid")
            Process.Start(new ProcessStartInfo(url.AbsoluteUri) { UseShellExecute = true });
    }

    private async void Start(object sender, EventArgs args)
    {
        try
        {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                       "Folio", "WebView2");
            var env = await CoreWebView2Environment.CreateAsync(null, profile);
            await browser.EnsureCoreWebView2Async(env);
            var core = browser.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("folio.invalid",
                Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app"),
                CoreWebView2HostResourceAccessKind.Deny);
            core.Settings.AreHostObjectsAllowed = false;
            core.NavigationStarting += (_, e) => {
                if (e.Uri == Home) return;
                e.Cancel = true;
                OpenExternal(e.Uri);
            };
            core.NewWindowRequested += (_, e) => {
                e.Handled = true;
                OpenExternal(e.Uri);
            };
            core.DownloadStarting += (_, e) => {
                var deferral = e.GetDeferral();
                e.Handled = true;
                BeginInvoke(new Action(() => {
                    try
                    {
                        using (var dialog = new SaveFileDialog { FileName = Path.GetFileName(e.ResultFilePath),
                                                                 OverwritePrompt = true })
                        {
                            if (dialog.ShowDialog(this) == DialogResult.OK) e.ResultFilePath = dialog.FileName;
                            else e.Cancel = true;
                        }
                    }
                    finally { deferral.Complete(); }
                }));
            };
            core.Navigate(Home);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (MessageBox.Show("LexiCache needs Microsoft Edge WebView2. Open the runtime download page?",
                "LexiCache", MessageBoxButtons.YesNo) == DialogResult.Yes)
                OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");
            Close();
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "LexiCache could not start");
            Close();
        }
    }
}
