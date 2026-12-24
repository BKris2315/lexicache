package org.lexicache.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Only the local app runs in this WebView. Links leave through Android. */
public final class MainActivity extends Activity {
    private static final String ROOT = "https://appassets.androidplatform.net/";
    private static final int OPEN = 1, SAVE = 2, MICROPHONE = 3;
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
    // Speech (speech.js): the phone's text-to-speech voices and speech recognition.
    private TextToSpeech tts;
    private volatile int ttsState; // 0 starting, 1 ready, -1 unavailable
    private final Handler main = new Handler(Looper.getMainLooper());
    // One listening session at a time, kept on the UI thread. The session restarts the recognizer
    // itself between phrases, so no words are lost in a round trip to the page. Callbacks from an
    // older session or recognizer are ignored.
    private SpeechRecognizer recognizer;
    private Intent listenIntent;
    private boolean listenOnDevice;
    private int sessionId;
    private boolean sessionOpen, listenContinuous, stopRequested, heardAny;
    private boolean roundActive;     // a round started and has not ended; later end messages are strays
    private String pendingText = ""; // the latest partial result, not yet sent as final
    private long lastHeard;          // when recognized words last arrived
    private int restarts, retries;
    private String permissionLang;   // waiting for microphone permission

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
        tts = new TextToSpeech(this, status -> ttsState = status == TextToSpeech.SUCCESS ? 1 : -1);
        view.addJavascriptInterface(new Speech(), "LexiCacheSpeech");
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

    private static boolean validLang(String lang) {
        return lang != null && lang.matches("[a-z]{2,3}(-[A-Za-z0-9]{2,8})*");
    }

    /** Listening and voice input for the page. Results return through lexicacheSpeechEvent. */
    public final class Speech {
        @JavascriptInterface public String ttsStatus(String lang) {
            if (ttsState == 0) return "starting";
            if (ttsState < 0 || !validLang(lang)) return "unavailable";
            int result = tts.isLanguageAvailable(Locale.forLanguageTag(lang));
            return result >= TextToSpeech.LANG_AVAILABLE ? "ready"
                 : result == TextToSpeech.LANG_MISSING_DATA ? "missing" : "unsupported";
        }
        @JavascriptInterface public String speak(String text, String lang) {
            String status = ttsStatus(lang);
            if (!"ready".equals(status) || text == null) return status;
            if (text.length() > TextToSpeech.getMaxSpeechInputLength())
                text = text.substring(0, TextToSpeech.getMaxSpeechInputLength());
            tts.setLanguage(Locale.forLanguageTag(lang));
            return tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "lexicache") == TextToSpeech.SUCCESS ? "ok" : "unavailable";
        }
        @JavascriptInterface public void stopSpeaking() {
            if (ttsState > 0) tts.stop();
        }
        /** Opens the voice download screen of the text-to-speech engine, or the system settings. */
        @JavascriptInterface public void installVoices() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA)); }
                catch (android.content.ActivityNotFoundException e) {
                    try { startActivity(new Intent("com.android.settings.TTS_SETTINGS")); }
                    catch (android.content.ActivityNotFoundException e2) { notifyUser("No text-to-speech settings found"); }
                }
            });
        }
        @JavascriptInterface public boolean canListen() {
            return SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
        }
        /**
         * Sends "listening", "partial" and "final" messages, then one closing message: end, nomatch,
         * stopped, permission, network, language or error. Words heard before the close always
         * arrive as "final" first. continuous: keep listening across pauses (translator).
         */
        @JavascriptInterface public void listen(String lang, int id, boolean continuous) {
            if (lang == null || (!lang.isEmpty() && !validLang(lang))) { reply(id, "error", null); return; }
            runOnUiThread(() -> startSession(lang, id, continuous));
        }
        @JavascriptInterface public void stopListening() {
            runOnUiThread(MainActivity.this::requestStop);
        }
        @JavascriptInterface public void offlineStatus(String lang, int id) {
            if (!validLang(lang)) { reply(id, "unknown", null); return; }
            runOnUiThread(() -> checkOffline(lang, id));
        }
        @JavascriptInterface public void downloadOffline(String lang) {
            if (validLang(lang)) runOnUiThread(() -> downloadModel(lang));
        }
    }

    private void reply(int id, String state, String text) {
        try {
            JSONObject data = new JSONObject().put("state", state);
            if (text != null) data.put("text", text);
            String script = "window.lexicacheSpeechEvent&&lexicacheSpeechEvent(" + id + "," + JSONObject.quote(data.toString()) + ")";
            runOnUiThread(() -> view.evaluateJavascript(script, null));
        } catch (JSONException ignored) { }
    }

    /** "hu" becomes "hu-HU": recognizers and their offline packs are registered by language and region. */
    private static String speechTag(String lang) {
        if (lang.isEmpty() || lang.contains("-")) return lang;
        android.icu.util.ULocale likely = android.icu.util.ULocale.addLikelySubtags(new android.icu.util.ULocale(lang));
        String country = likely.getCountry();
        return country.isEmpty() ? lang : lang + "-" + country;
    }

    private Intent recognizeIntent(String lang) {
        return recognizeIntent(lang, false);
    }

    private Intent recognizeIntent(String lang, boolean continuous) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            // Longer pauses before the recognizer decides the speaker is done; some services ignore these.
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L);
        if (!lang.isEmpty()) intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, speechTag(lang));
        if (continuous && Build.VERSION.SDK_INT >= 33) {
            // Results arrive per pause through onSegmentResults; the session ends after 4 s of silence.
            intent.putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS)
                  .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 4000L);
        }
        return intent;
    }

    private void startSession(String lang, int id, boolean continuous) {
        // A new session replaces the last one, which first hands over the words it heard.
        if (sessionOpen) endSession(sessionId, "stopped");
        sessionId = id;
        sessionOpen = true;
        listenContinuous = continuous;
        stopRequested = heardAny = false;
        pendingText = "";
        lastHeard = 0;
        restarts = retries = 0;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            permissionLang = lang;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICROPHONE);
            return;
        }
        chooseRecognizer(lang, id);
    }

    private void requestStop() {
        if (!sessionOpen) return;
        stopRequested = true;
        final int id = sessionId;
        if (recognizer != null) recognizer.stopListening();
        // A recognizer that does not finish within 2 s is ended here with the words it has sent.
        main.postDelayed(() -> endSession(id, "stopped"), 2000);
    }

    /**
     * Offline packs downloaded through downloadModel() belong to the on-device recognizer, not to
     * the default one: listen with it when the language is installed there, otherwise use the
     * default recognizer, which goes online when it has no offline model of its own.
     */
    private void chooseRecognizer(String lang, int id) {
        if (!lang.isEmpty() && Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            SpeechRecognizer device = SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
            device.checkRecognitionSupport(recognizeIntent(lang), getMainExecutor(), new RecognitionSupportCallback() {
                @Override public void onSupportResult(RecognitionSupport support) {
                    List<String> installed = support.getInstalledOnDeviceLanguages();
                    if (hasLanguage(installed, lang)) begin(id, device, true, recognizeIntent(findTag(installed, lang), listenContinuous));
                    else { device.destroy(); begin(id, null, false, recognizeIntent(lang, listenContinuous)); }
                }
                @Override public void onError(int error) {
                    device.destroy();
                    begin(id, null, false, recognizeIntent(lang, listenContinuous));
                }
            });
        } else begin(id, null, false, recognizeIntent(lang, listenContinuous));
    }

    private SpeechRecognizer newRecognizer() {
        return listenOnDevice && Build.VERSION.SDK_INT >= 31 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(this)
             : SpeechRecognizer.createSpeechRecognizer(this);
    }

    private void begin(int id, SpeechRecognizer next, boolean onDevice, Intent intent) {
        if (id != sessionId || !sessionOpen || stopRequested) {
            if (next != null) next.destroy();
            endSession(id, "stopped");
            return;
        }
        listenOnDevice = onDevice;
        listenIntent = intent;
        recognizer = next != null ? next : newRecognizer();
        recognizer.setRecognitionListener(new Listener(id, recognizer));
        roundActive = true;
        recognizer.startListening(intent);
    }

    /** Sends the words of the phrase in progress as final. */
    private void sendFinal(int id, String text) {
        if (text == null || text.isEmpty()) text = pendingText;
        pendingText = "";
        if (text.isEmpty()) return;
        heardAny = true;
        reply(id, "final", text);
    }

    /** The recognizer finished a round: listen again, or end the session. */
    private void roundEnded(int id) {
        if (stopRequested || !listenContinuous) { endSession(id, heardAny ? "end" : "nomatch"); return; }
        // A recognizer that stops within 2 s of the last words stopped at a short pause: listen again
        // at once. After a longer silence the speaker is done, as in Google Translate.
        boolean recent = lastHeard > 0 && SystemClock.elapsedRealtime() - lastHeard < 2000;
        if (!recent || ++restarts > 100) { endSession(id, heardAny ? "end" : "nomatch"); return; }
        final SpeechRecognizer owner = recognizer;
        main.post(() -> {
            if (id != sessionId || !sessionOpen || recognizer != owner) return;
            if (stopRequested) { endSession(id, "end"); return; }
            roundActive = true;
            owner.startListening(listenIntent);
        });
    }

    /** A recognizer that is still busy with its last round is cancelled and started again shortly. */
    private void retry(int id) {
        final SpeechRecognizer owner = recognizer;
        roundActive = false;
        owner.cancel();
        main.postDelayed(() -> {
            if (id != sessionId || !sessionOpen || recognizer != owner) return;
            if (stopRequested) { endSession(id, "stopped"); return; }
            if (retries >= 2) {
                // Still failing: a new recognizer.
                owner.destroy();
                recognizer = newRecognizer();
                recognizer.setRecognitionListener(new Listener(id, recognizer));
            }
            roundActive = true;
            recognizer.startListening(listenIntent);
        }, 250L * retries);
    }

    private void endSession(int id, String state) {
        if (id != sessionId || !sessionOpen) return;
        sendFinal(id, null);
        sessionOpen = false;
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        reply(id, state, null);
    }

    private static String errorState(int error) {
        return error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "nomatch"
            : error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "permission"
            : error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT
              || error == SpeechRecognizer.ERROR_SERVER ? "network"
            : Build.VERSION.SDK_INT >= 31 && (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED
              || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) ? "language" : "error";
    }

    private final class Listener implements RecognitionListener {
        private final int id;
        private final SpeechRecognizer owner;
        Listener(int id, SpeechRecognizer owner) { this.id = id; this.owner = owner; }
        private boolean live() { return id == sessionId && sessionOpen && owner == recognizer; }

        @Override public void onReadyForSpeech(Bundle params) {
            if (!live()) return;
            retries = 0;
            reply(id, "listening", null);
        }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float rms) { }
        @Override public void onBufferReceived(byte[] buffer) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int type, Bundle params) { }
        @Override public void onPartialResults(Bundle results) {
            String text = first(results);
            if (!live() || text.isEmpty()) return;
            pendingText = text;
            lastHeard = SystemClock.elapsedRealtime();
            reply(id, "partial", text);
        }
        /** Android 13+ segmented sessions: the words up to each pause. */
        @Override public void onSegmentResults(Bundle results) {
            if (!live()) return;
            String text = first(results);
            if (!text.isEmpty()) lastHeard = SystemClock.elapsedRealtime();
            sendFinal(id, text);
        }
        @Override public void onEndOfSegmentedSession() {
            if (!live() || !roundActive) return;
            roundActive = false;
            sendFinal(id, null);
            roundEnded(id);
        }
        @Override public void onResults(Bundle results) {
            if (!live() || !roundActive) return;
            roundActive = false;
            String text = first(results);
            if (!text.isEmpty() || !pendingText.isEmpty()) lastHeard = SystemClock.elapsedRealtime();
            sendFinal(id, text);
            roundEnded(id);
        }
        @Override public void onError(int error) {
            if (!live()) return;
            // A recognizer told to stop between rounds may answer with an error: the session ends.
            if (!roundActive) { if (stopRequested) endSession(id, "stopped"); return; }
            roundActive = false;
            // Some recognizers send words only as partial results.
            sendFinal(id, null);
            if (stopRequested) { endSession(id, "stopped"); return; }
            if ((error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || error == SpeechRecognizer.ERROR_CLIENT) && retries < 4) {
                retries++;
                retry(id);
            } else if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) roundEnded(id);
            else endSession(id, errorState(error));
        }
    }

    private static String first(Bundle results) {
        ArrayList<String> matches = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return matches == null || matches.isEmpty() ? "" : matches.get(0);
    }

    private static boolean hasLanguage(List<String> tags, String lang) {
        for (String tag : tags) if (Locale.forLanguageTag(tag).getLanguage().equals(lang)) return true;
        return false;
    }

    private static String findTag(List<String> tags, String lang) {
        for (String tag : tags) if (Locale.forLanguageTag(tag).getLanguage().equals(lang)) return tag;
        return lang;
    }

    /** installed, downloading, available (can be downloaded), online (only online) or unknown. */
    private void checkOffline(String lang, int id) {
        if (Build.VERSION.SDK_INT < 33 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            reply(id, "unknown", null);
            return;
        }
        SpeechRecognizer device = SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
        device.checkRecognitionSupport(recognizeIntent(lang), getMainExecutor(), new RecognitionSupportCallback() {
            @Override public void onSupportResult(RecognitionSupport support) {
                String state = hasLanguage(support.getInstalledOnDeviceLanguages(), lang) ? "installed"
                    : hasLanguage(support.getPendingOnDeviceLanguages(), lang) ? "downloading"
                    : hasLanguage(support.getSupportedOnDeviceLanguages(), lang) ? "available" : "online";
                device.destroy();
                reply(id, state, null);
            }
            @Override public void onError(int error) {
                device.destroy();
                reply(id, "unknown", null);
            }
        });
    }

    /** Asks the system to download offline recognition for a language (Android 13+), or opens voice input settings. */
    private void downloadModel(String lang) {
        if (Build.VERSION.SDK_INT >= 33 && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            SpeechRecognizer device = SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
            device.checkRecognitionSupport(recognizeIntent(lang), getMainExecutor(), new RecognitionSupportCallback() {
                @Override public void onSupportResult(RecognitionSupport support) {
                    String tag = findTag(support.getSupportedOnDeviceLanguages(), lang);
                    device.triggerModelDownload(recognizeIntent(tag));
                    device.destroy();
                    notifyUser("Download started. Android shows its progress.");
                }
                @Override public void onError(int error) {
                    device.destroy();
                    openVoiceSettings();
                }
            });
        } else openVoiceSettings();
    }

    private void openVoiceSettings() {
        try { startActivity(new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS)); }
        catch (android.content.ActivityNotFoundException e) {
            try { startActivity(new Intent(Settings.ACTION_SETTINGS)); }
            catch (android.content.ActivityNotFoundException e2) { notifyUser("No settings app found"); }
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != MICROPHONE || permissionLang == null) return;
        String lang = permissionLang;
        permissionLang = null;
        if (!sessionOpen) return;
        if (results.length == 0 || results[0] != PackageManager.PERMISSION_GRANTED) endSession(sessionId, "permission");
        else if (stopRequested) endSession(sessionId, "stopped");
        else chooseRecognizer(lang, sessionId);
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
    /** Android does not let a hidden app use the microphone: finish listening with what was heard. */
    @Override protected void onStop() {
        requestStop();
        super.onStop();
    }
    @Override protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (chooser != null) chooser.onReceiveValue(null);
        if (recognizer != null) recognizer.destroy();
        tts.shutdown();
        view.destroy();
        io.shutdown();
        super.onDestroy();
    }
}
