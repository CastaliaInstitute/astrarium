package institute.castalia.safari;

import android.app.Activity;
import institute.castalia.nautilusgl.WebSceneView;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.IOException;

public final class SafariActivity extends Activity {
    private WebView tour;
    private WebSceneView world;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        tour = new WebView(this);
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0)
            WebView.setWebContentsDebuggingEnabled(true);
        WebSettings settings = tour.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        TourCache cache = TourCache.shared(this);
        tour.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                android.net.Uri uri = request.getUrl();
                if (!"https".equals(uri.getScheme()) || !"castaliainstitute.github.io".equals(uri.getHost())) return null;
                String file, type;
                if (uri.getPath().startsWith("/isla-nublar/dinosaurs/animated/") &&
                        uri.getPath().endsWith(".glb")) {
                    try {
                        return new WebResourceResponse("model/gltf-binary", null,
                                getAssets().open("animated/" + uri.getLastPathSegment()));
                    } catch (IOException missing) {
                        // Unpacked builds use the regular asset or download cache below.
                    }
                }
                switch (uri.getPath()) {
                    case "/isla-nublar/tour/": file="index.html"; type="text/html"; break;
                    case "/isla-nublar/dinosaurs/tour.js": file="tour.js"; type="text/javascript"; break;
                    case "/isla-nublar/dinosaurs/tour.css": file="tour.css"; type="text/css"; break;
                    case "/isla-nublar/map/":
                    case "/isla-nublar/map/index.html": file="park-map.html"; type="text/html"; break;
                    case "/isla-nublar/map/park-map.css": file="park-map.css"; type="text/css"; break;
                    case "/isla-nublar/map/park-map-terrain.jpg": file="park-map-terrain.jpg"; type="image/jpeg"; break;
                    case "/isla-nublar/map/park-map.js": file="park-map.js"; type="text/javascript"; break;
                    case "/isla-nublar/dinosaurs/tour-fossils.json":
                    case "/isla-nublar/map/park-map-data.json":
                        file=uri.getLastPathSegment(); type="application/json"; break;
                    case "/isla-nublar/dinosaurs/animated/anzu-atlas.glb":
                    case "/isla-nublar/dinosaurs/animated/bambiraptor-atlas.glb":
                    case "/isla-nublar/dinosaurs/animated/dromaeosaurus-atlas.glb":
                        file=uri.getLastPathSegment(); type="model/gltf-binary"; break;
                    default: return "GET".equals(request.getMethod()) ? cache.get(uri.toString()) : null;
                }
                try {
                    return new WebResourceResponse(type,(file.endsWith(".glb") || type.startsWith("image/")) ? null : "UTF-8",getAssets().open(file));
                } catch (IOException e) {
                    return null;
                }
            }
        });
        if (((android.app.ActivityManager)getSystemService(ACTIVITY_SERVICE))
                    .getDeviceConfigurationInfo().reqGlEsVersion >= 0x30000) {
            world = new WebSceneView(this,tour,new IslandWorld());
            setContentView(world);
        } else {
            setContentView(tour);
        }
        tour.loadUrl("https://castaliainstitute.github.io/isla-nublar/tour/");
        tour.requestFocus();
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override public void onBackPressed() {
        tour.evaluateJavascript("(function(){const b=document.querySelector('.handles [aria-expanded=true]');if(b){b.click();b.focus();return true;}return false;})()",
            result -> { if (!"true".equals(result)) finish(); });
    }

    @Override protected void onPause() { tour.onPause(); if (world != null) world.pause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (world != null) world.resume(); tour.onResume(); }
    @Override protected void onDestroy() { if (tour != null) tour.destroy(); super.onDestroy(); }
}
