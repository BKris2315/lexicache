using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class LexiCache : Form
{
    private const string Home = "https://folio.invalid/index.html";
    // The page asks this private host to download from free sources (see formats.js).
    private const string RemoteHost = "https://lexicache-remote.invalid/";
    private static readonly HashSet<string> RemoteHosts = new HashSet<string> {
        "freedict.org", "download.freedict.org", "raw.githubusercontent.com", "github.com",
        "objects.githubusercontent.com", "release-assets.githubusercontent.com", "download.wikdict.com", "kaikki.org",
        "storage.googleapis.com"
    };
    // On the shared Google Cloud host, only Mozilla's translation model registry.
    private const string MozillaModels = "/moz-fx-translations-data--303e-prod-translations-data/";
    private static readonly HttpClient Http = CreateClient();

    private static HttpClient CreateClient()
    {
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
        return new HttpClient { Timeout = TimeSpan.FromMinutes(15) };
    }

    private static async Task<CoreWebView2WebResourceResponse> Remote(CoreWebView2Environment env, string address)
    {
        const string cors = "Access-Control-Allow-Origin: *";
        var query = new Uri(address).Query;
        var target = query.StartsWith("?url=") ? Uri.UnescapeDataString(query.Substring(5)) : "";
        Uri url;
        if (!Uri.TryCreate(target, UriKind.Absolute, out url) || url.Scheme != "https" || !RemoteHosts.Contains(url.Host)
            || (url.Host == "storage.googleapis.com" && !url.AbsolutePath.StartsWith(MozillaModels)))
            return env.CreateWebResourceResponse(null, 403, "Forbidden", cors);
        try
        {
            var bytes = await Http.GetByteArrayAsync(url);
            return env.CreateWebResourceResponse(new MemoryStream(bytes), 200, "OK",
                cors + "\nContent-Type: application/octet-stream");
        }
        catch (Exception)
        {
            return env.CreateWebResourceResponse(null, 502, "Bad Gateway", cors);
        }
    }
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
            core.AddWebResourceRequestedFilter(RemoteHost + "*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += async (_, e) => {
                var deferral = e.GetDeferral();
                try { e.Response = await Remote(env, e.Request.Uri); }
                finally { deferral.Complete(); }
            };
            core.NavigationStarting += (_, e) => {
                if (e.Uri == Home) return;
                e.Cancel = true;
                OpenExternal(e.Uri);
            };
            // Voice input (speech.js) records from the microphone without a second prompt.
            core.PermissionRequested += (_, e) => {
                if (e.PermissionKind == CoreWebView2PermissionKind.Microphone)
                    e.State = e.Uri.StartsWith("https://folio.invalid/") ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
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
