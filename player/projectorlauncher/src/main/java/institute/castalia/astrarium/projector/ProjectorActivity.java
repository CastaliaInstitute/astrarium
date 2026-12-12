package institute.castalia.astrarium.projector;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ArrayAdapter;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Spinner;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URI;
import java.util.Collections;

public final class ProjectorActivity extends Activity {
    private static final String PUBLIC_HOST = "https://astrarium.castalia.institute/lcars";
    private static final String OFFLINE_HOST = "appassets.androidplatform.net";
    private static final String[] OUTPUTS = {"front", "port", "starboard"};
    private static final String[] LABELS = {"Front", "Left (port)", "Right (starboard)"};

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeout = this::openOffline;
    private SharedPreferences settings;
    private WebView web;
    private Uri activePage;
    private boolean offline;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        settings = getSharedPreferences("projector", MODE_PRIVATE);
        web = new WebView(this);
        web.setBackgroundColor(0xff000000);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                return OFFLINE_HOST.equals(url.getHost()) ? offlineAsset(url) : null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return request.isForMainFrame() && !sameOrigin(request.getUrl(), activePage);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (Uri.parse(url).equals(activePage)) handler.removeCallbacks(timeout);
                fullscreen();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                useOfflineIfMain(request);
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse error) {
                useOfflineIfMain(request);
            }
        });
        setContentView(web);
        if (!settings.contains("output")) {
            openOffline();
            showSettings();
        } else {
            openSavedSource();
        }
    }

    private void useOfflineIfMain(WebResourceRequest request) {
        if (request.isForMainFrame() && !offline && request.getUrl().equals(activePage)) openOffline();
    }

    private void openSavedSource() {
        if (settings.getBoolean("offline", false)) {
            openOffline();
            return;
        }
        String host = settings.getString("host", PUBLIC_HOST);
        load(Uri.parse(host + "/projector/").buildUpon()
                .appendQueryParameter("output", selectedOutput()).build(), false);
        handler.postDelayed(timeout, 6500);
    }

    private void openOffline() {
        web.stopLoading();
        load(Uri.parse("https://" + OFFLINE_HOST + "/saucer-world.html").buildUpon()
                .appendQueryParameter("camera", selectedOutput()).build(), true);
    }

    private void load(Uri url, boolean local) {
        handler.removeCallbacks(timeout);
        offline = local;
        activePage = url;
        web.loadUrl(url.toString());
    }

    private String selectedOutput() {
        return OUTPUTS[settings.getInt("output", 0)];
    }

    private void showSettings() {
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        int padding = Math.round(20 * getResources().getDisplayMetrics().density);
        form.setPadding(padding, 0, padding, 0);
        TextView outputLabel = new TextView(this);
        outputLabel.setText("Screen assignment");
        Spinner output = new Spinner(this);
        ArrayAdapter<String> choices = new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, LABELS);
        output.setAdapter(choices);
        output.setSelection(settings.getInt("output", 0));
        EditText host = new EditText(this);
        host.setSingleLine(true);
        host.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        host.setHint("LAN host URL, or blank for Astrarium");
        String remembered = settings.getString("host", PUBLIC_HOST);
        if (!PUBLIC_HOST.equals(remembered)) host.setText(remembered);
        form.addView(outputLabel);
        form.addView(output);
        form.addView(host);
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("Astrarium Projector")
                .setView(form).setPositiveButton("Connect", null)
                .setNeutralButton("Play offline", (item, button) -> {
                    settings.edit().putInt("output", output.getSelectedItemPosition())
                            .putBoolean("offline", true).apply();
                    openOffline();
                }).setNegativeButton("Cancel", null).create();
        dialog.setOnShowListener(item -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            try {
                String address = hostAddress(host.getText().toString());
                settings.edit().putInt("output", output.getSelectedItemPosition())
                        .putString("host", address).putBoolean("offline", false).apply();
                dialog.dismiss();
                openSavedSource();
            } catch (IllegalArgumentException invalid) {
                host.setError("Enter an HTTP or HTTPS address, such as http://192.168.1.20:8900");
            }
        }));
        dialog.show();
    }

    private static String hostAddress(String input) {
        String value = input.trim().replaceFirst("/+$", "");
        if (value.isEmpty()) return PUBLIC_HOST;
        URI url = URI.create(value);
        if (!("http".equals(url.getScheme()) || "https".equals(url.getScheme())) ||
                url.getHost() == null || url.getUserInfo() != null ||
                url.getQuery() != null || url.getFragment() != null) {
            throw new IllegalArgumentException("Invalid Astrarium address");
        }
        return value;
    }

    private static boolean sameOrigin(Uri first, Uri second) {
        return second != null && first.getScheme() != null && first.getHost() != null &&
                first.getScheme().equals(second.getScheme()) && first.getHost().equals(second.getHost()) &&
                first.getPort() == second.getPort();
    }

    private WebResourceResponse offlineAsset(Uri url) {
        String path = url.getPath();
        if (path != null && path.matches("/[a-zA-Z0-9_.-]+(?:/[a-zA-Z0-9_.-]+)*") && !path.contains("..")) {
            try {
                String type = mimeType(path);
                String encoding = type.startsWith("text/") || type.equals("application/json") ? "UTF-8" : null;
                return new WebResourceResponse(type, encoding, getAssets().open("pwa" + path));
            } catch (IOException missing) {
                // Local requests must stay local when the file was not packaged.
            }
        }
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(),
                new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".tif")) return "image/tiff";
        return "application/octet-stream";
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fullscreen();
    }

    @SuppressWarnings("deprecation")
    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        showSettings();
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        web.destroy();
        super.onDestroy();
    }
}
