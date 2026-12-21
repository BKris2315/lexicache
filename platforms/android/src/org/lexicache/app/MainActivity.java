package org.lexicache.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Only the local app runs in this WebView. Links leave through Android. */
public final class MainActivity extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private static final int OPEN = 1, SAVE = 2;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView view;
    private ValueCallback<Uri[]> chooser;
    private String pendingPath;
    private String pendingJson;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        view = new WebView(this);
        setContentView(view);
        view.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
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

    private static String mime(String path) {
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".json") || path.endsWith(".webmanifest")) return "application/json";
        return "application/octet-stream";
    }

    public final class Exporter {
        @JavascriptInterface public void saveAsset(String path) {
            if (path != null && path.matches("(packs|sources)/[a-zA-Z0-9_.-]+") && !path.contains(".."))
                runOnUiThread(() -> save(path.substring(path.lastIndexOf('/')+1), path, null));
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
