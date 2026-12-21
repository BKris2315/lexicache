package org.lexicache.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Only the local app runs in this WebView. Links leave through Android. */
public final class MainActivity extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private static final int OPEN = 1, SAVE = 2;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private static final int LIGHT = 0xFFFFFEFA;
    // Free sources the page may download from through remote?url=… (see formats.js).
    private static final Set<String> REMOTE_HOSTS = new HashSet<>(Arrays.asList(
        "freedict.org", "download.freedict.org", "raw.githubusercontent.com", "github.com",
        "objects.githubusercontent.com", "release-assets.githubusercontent.com", "download.wikdict.com", "kaikki.org",
        "storage.googleapis.com"));
    // On the shared Google Cloud host, only Mozilla's translation model registry.
    private static final String MOZILLA_MODELS = "/moz-fx-translations-data--303e-prod-translations-data/";
    private WebView view;
    private FrameLayout root;
    private ValueCallback<Uri[]> chooser;
    private String pendingPath;
    private String pendingJson;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        view = new WebView(this);
        // A WebView ignores its own padding, so the system-bar insets go on a container.
        root = new FrameLayout(this);
        root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                                                        ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        applyBars(LIGHT, false);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int left, top, right, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                // Android 15 draws apps edge to edge and no longer resizes for the keyboard.
                android.graphics.Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
                left = bars.left; top = bars.top; right = bars.right;
                bottom = Math.max(bars.bottom, ime.bottom);
            } else {
                left = insets.getSystemWindowInsetLeft(); top = insets.getSystemWindowInsetTop();
                right = insets.getSystemWindowInsetRight(); bottom = insets.getSystemWindowInsetBottom();
            }
            v.setPadding(left, top, right, bottom);
            return insets;
        });
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("https://raw.githubusercontent.com/freedict/fd-dictionaries/") && !request.isForMainFrame())
                    return null;
                if (url.startsWith(ROOT + "remote?url=")) return remote(request.getUrl().getQueryParameter("url"));
                if (url.startsWith(ROOT)) {
                    String path = url.substring(ROOT.length());
                    if (path.matches("[A-Za-z0-9_./-]+") && !path.contains("..")) {
                        try {
                            return new WebResourceResponse(mime(path), null, getAssets().open(path));
                        } catch (IOException ignored) { }
                    }
                }
                return new WebResourceResponse("text/plain", "utf-8", null);
            }

            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.equals(ROOT+"index.html")) return false;
                if (request.isForMainFrame() && url.startsWith("https://") && !url.startsWith(ROOT)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); }
                    catch (android.content.ActivityNotFoundException e) { notifyUser("No browser available"); }
                }
                return true;
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback,
                                                        FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                Intent open = new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
                    .addCategory(Intent.CATEGORY_OPENABLE);
                try { startActivityForResult(open, OPEN); }
                catch (android.content.ActivityNotFoundException e) {
                    chooser = null;
                    callback.onReceiveValue(null);
                    notifyUser("No file picker available");
                }
                return true;
            }
        });
        view.addJavascriptInterface(new Exporter(), "LexiCacheAndroid");
        view.loadUrl(ROOT+"index.html");
    }

    /** Downloads a file for the page. Runs on WebView's background thread. */
    private static WebResourceResponse remote(String target) {
        try {
            URL address = new URL(target);
            if (!"https".equals(address.getProtocol()) || !REMOTE_HOSTS.contains(address.getHost())) return failure(403);
            if ("storage.googleapis.com".equals(address.getHost()) && !address.getPath().startsWith(MOZILLA_MODELS)) return failure(403);
            HttpURLConnection connection = (HttpURLConnection) address.openConnection();
            connection.setInstanceFollowRedirects(true);
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(120000);
            int status = connection.getResponseCode();
            if (status != 200) { connection.disconnect(); return failure(status >= 400 && status < 600 ? status : 502); }
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", "*");
            if (connection.getContentLength() > 0) headers.put("Content-Length", String.valueOf(connection.getContentLength()));
            return new WebResourceResponse("application/octet-stream", null, 200, "OK", headers, connection.getInputStream());
        } catch (IOException | IllegalArgumentException e) {
            return failure(502);
        }
    }

    private static WebResourceResponse failure(int status) {
        return new WebResourceResponse("text/plain", "utf-8", status, "Download failed", new HashMap<>(),
                                       new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String path) {
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        if (path.endsWith(".tsv")) return "text/tab-separated-values";
        return "application/octet-stream";
    }

    /** Colors the system-bar area like the app header and keeps its icons readable. */
    private void applyBars(int color, boolean dark) {
        root.setBackgroundColor(color);
        // Before Android 15 the bars are drawn by the system, so color them too. Android 15 ignores this.
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                          | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                bars.setSystemBarsAppearance(dark ? 0 : light, light);
            }
        } else {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            View decor = getWindow().getDecorView();
            int current = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(dark ? current & ~flags : current | flags);
        }
    }

    public final class Exporter {
        @JavascriptInterface public void setBars(String hex, boolean dark) {
            if (hex == null || !hex.matches("#[0-9a-fA-F]{6}")) return;
            int color = 0xFF000000 | Integer.parseInt(hex.substring(1), 16);
            runOnUiThread(() -> applyBars(color, dark));
        }
        @JavascriptInterface public void saveAsset(String path) {
            if (path != null && path.matches("(packs|sources)/[a-zA-Z0-9_.-]+") && !path.contains(".."))
                runOnUiThread(() -> save(path.substring(path.lastIndexOf('/')+1), path, null));
        }
        @JavascriptInterface public void saveText(String name, String text) {
            if (name != null && name.matches("[A-Za-z0-9_.-]{1,80}\\.tsv") && text != null && text.length() <= 10000000)
                runOnUiThread(() -> save(name, null, text));
        }
        @JavascriptInterface public void savePack(String json) {
            if (json != null && json.length() <= 10000000)
                runOnUiThread(() -> save("lexicache-pack.json", null, json));
        }
    }

    private void save(String name, String path, String json) {
        if (!(ROOT+"index.html").equals(view.getUrl()) || pendingPath != null || pendingJson != null) return;
        pendingPath = path;
        pendingJson = json;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime(name)).putExtra(Intent.EXTRA_TITLE, name);
        try { startActivityForResult(intent, SAVE); }
        catch (android.content.ActivityNotFoundException e) {
            pendingJson = pendingPath = null;
            notifyUser("No document provider available");
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN && chooser != null) {
            chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
            chooser = null;
        } else if (request == SAVE) {
            final String path = pendingPath, json = pendingJson;
            final Uri dest = uri;
            pendingJson = pendingPath = null;
            if (dest == null || (path == null && json == null)) return;
            io.execute(() -> {
                try (InputStream in = path != null ? getAssets().open(path) :
                            new ByteArrayInputStream(json.getBytes("UTF-8"));
                     OutputStream out = getContentResolver().openOutputStream(dest,"wt")) {
                    if (out == null) throw new IOException();
                    byte[] buffer = new byte[65536];
                    for (int n; (n = in.read(buffer)) != -1;) out.write(buffer,0,n);
                } catch (IOException | SecurityException e) {
                    notifyUser("Could not save this file");
                    return;
                }
                notifyUser("File saved");
            });
        }
    }

    private void notifyUser(String text) {
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_SHORT).show());
    }
    @Override protected void onDestroy() {
        if (chooser != null) chooser.onReceiveValue(null);
        view.destroy();
        io.shutdown();
        super.onDestroy();
    }
}
