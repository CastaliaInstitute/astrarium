package institute.castalia.astrarium.projector;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.KeyEvent;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.widget.FrameLayout;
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
    private static final int VOICE_REQUEST=22;
    private PilotSpeech speech;
    private KeyEvent centerDown;
    private boolean longCenter;
    private final Runnable centerVoice=()->{
        if(centerDown!=null){longCenter=true;voiceCommand();}
    };
    private void voiceCommand(){
        if(speech!=null){speech.cancel();return;}
        if(surface!=null)surface.interact();
        if(!sameOrigin(Uri.parse(web.getUrl()==null?"":web.getUrl()),activePage))return;
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},VOICE_REQUEST);
            return;
        }
        speech=new PilotSpeech(this,web,()->speech=null);
        speech.start();
    }
    private static final int LOCATION_REQUEST = 21;
    private static final String PUBLIC_HOST = "https://astrarium.castalia.institute/lcars";
    private static final String OFFLINE_HOST = "appassets.androidplatform.net";
    private static final String[] OUTPUTS = {"front", "port", "starboard"};
    private static final String[] LABELS = {"Front", "Left (port)", "Right (starboard)"};

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable timeout = this::openOffline;
    private SharedPreferences settings;
    private WebView web;
    private BleMidiHub bleMidi;
    private android.webkit.PermissionRequest pendingWebAudio;
    private static final int WEB_AUDIO_REQUEST=44;
    private FrameLayout viewerRoot;
    private RealitySurface surface;
    private volatile Uri activePage;
    private volatile boolean offline;
    private volatile String library;
    // A pack is a media source only. Never give an HTTP page the native JS bridges.
    private static boolean packAddress(String value){
        try{
            URI uri=URI.create(value);
            String host=uri.getHost();
            return "http".equals(uri.getScheme()) && uri.getPort()==8932 && host!=null &&
                host.matches("[0-9]{1,3}([.][0-9]{1,3}){3}") && uri.getRawUserInfo()==null &&
                uri.getPath().isEmpty() && uri.getQuery()==null && uri.getFragment()==null &&
                java.net.InetAddress.getByName(host).isSiteLocalAddress();
        }catch(Exception invalid){return false;}
    }

    private WebResourceResponse localMedia(String path){
        String mime=mimeType(path);
        String base=library;
        if(base!=null && path.matches("([A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+[.](ogg|mid|m4a|jpg|webp|png|mp4|glb|i16|f32|bin|gz|tif|wav)")){
            java.net.HttpURLConnection conn=null;
            try{
                conn=(java.net.HttpURLConnection)new java.net.URL(base+"/"+path).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(900);conn.setReadTimeout(4000);
                if(conn.getResponseCode()==200)
                    return new WebResourceResponse(mime,null,conn.getInputStream());
            }catch(IOException ignored){/* Radio unavailable. Try the APK. */}
            if(conn!=null)conn.disconnect();
        }
        try{return new WebResourceResponse(mime,null,getAssets().open("pwa/"+path));}
        catch(IOException absent){return missingLocal();}
    }
    private static WebResourceResponse missingLocal(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private boolean lulaEpisode;
    private LulaStage episode;
    private boolean pointerPressed;
    private View shade;
    private boolean episodePlaying;
    private boolean profiling;
    private final Runnable endProfile=()->{
        profiling=false;
        surface.setUncapped(false);
        viewerRoot.setKeepScreenOn(episodePlaying);
        activeDisplay();
    };
    private long lastInput;
    private final Runnable idleCheck=new Runnable(){
        public void run(){
            if(shade==null || profiling || episodePlaying || isFinishing())return;
            long left=120000-(android.os.SystemClock.uptimeMillis()-lastInput);
            if(left>0){handler.postDelayed(this,left);return;}
            if(surface!=null)surface.setVisibility(View.INVISIBLE);
            shade.setVisibility(View.VISIBLE);
            android.view.WindowManager.LayoutParams p=getWindow().getAttributes();
            p.screenBrightness=0;getWindow().setAttributes(p);
            android.util.Log.i("AstrariumIdle","Idle display blanked");
        }
    };
    private void activeDisplay(){
        if(shade==null)return;
        lastInput=android.os.SystemClock.uptimeMillis();
        handler.removeCallbacks(idleCheck);
        if(!profiling && !episodePlaying)handler.postDelayed(idleCheck,120000);
        if(shade.getVisibility()==View.VISIBLE){
            shade.setVisibility(View.GONE);
            if(surface!=null)surface.setVisibility(View.VISIBLE);
            android.view.WindowManager.LayoutParams p=getWindow().getAttributes();
            p.screenBrightness=-1;getWindow().setAttributes(p);
        }
    }
    private void onPerformance(boolean on){
        runOnUiThread(()->{
            episodePlaying=on;
            viewerRoot.setKeepScreenOn(on);
            activeDisplay();
        });
    }
    @Override public void onUserInteraction(){super.onUserInteraction();activeDisplay();}
    private boolean hasLula() {
        try (java.io.InputStream ignored=getAssets().open("lula/stage/mesh.bin")) { return true; }
        catch(IOException missing) { return false; }
    }
    private volatile boolean navigationKeys;
    private final android.util.SparseBooleanArray captured=new android.util.SparseBooleanArray();
    private final class EpisodeMenu {
        @android.webkit.JavascriptInterface public void playLula(){
            runOnUiThread(()->{
                if(isFinishing() || !hasWindowFocus() || activePage==null ||
                    !activePage.toString().startsWith(PUBLIC_HOST+"/saucer-world.html?"))return;
                startActivity(new android.content.Intent(ProjectorActivity.this,ProjectorActivity.class)
                    .putExtra("episode","lula"));
                finish();
            });
        }
    }
    private final class NavigationKeys {
        @android.webkit.JavascriptInterface public void beat(){
            runOnUiThread(()->{if(hasWindowFocus() && !isFinishing())activeDisplay();});
        }
        @android.webkit.JavascriptInterface public void enabled(boolean value){navigationKeys=value;}
    }
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        settings = getSharedPreferences("projector", MODE_PRIVATE);
        SpatialLink.start(this);
        if(BuildConfig.PHONE_MUSIC && !settings.contains("output"))
            settings.edit().putInt("output",0).apply();
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0);
        lulaEpisode=!BuildConfig.PHONE_MUSIC && "lula".equals(getIntent().getStringExtra("episode")) && hasLula();
        web = new WebView(this);
        if(lulaEpisode)web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new NavigationKeys(),"NautilusNavigationKeys");
        web.setBackgroundColor(0xff000000);
        web.getSettings().setJavaScriptEnabled(true);
        if(BuildConfig.PHONE_MUSIC)
            web.getSettings().setUserAgentString(web.getSettings().getUserAgentString()+" AstrariumPhoneBLE");
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);

        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                if((message.message().startsWith("Lula ") ||
                    message.messageLevel()==android.webkit.ConsoleMessage.MessageLevel.ERROR))
                    android.util.Log.i("AstrariumLula",message.message());
                return super.onConsoleMessage(message);
            }
            @Override public void onPermissionRequest(android.webkit.PermissionRequest request) {
                runOnUiThread(()->{
                    if(!BuildConfig.PHONE_MUSIC || !sameOrigin(request.getOrigin(),activePage)
                            || !java.util.Arrays.asList(request.getResources()).contains(
                                android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                        request.deny(); return;
                    }
                    if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)
                        request.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    else if(pendingWebAudio==null) {
                        pendingWebAudio=request;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},WEB_AUDIO_REQUEST);
                    } else request.deny();
                });
            }
            @Override public void onPermissionRequestCanceled(android.webkit.PermissionRequest request) {
                if(pendingWebAudio==request) pendingWebAudio=null;
            }
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (!sameOrigin(Uri.parse(origin), activePage) || locationCallback != null) {
                    callback.invoke(origin, false, false);
                } else if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                } else {
                    locationCallback = callback;
                    locationOrigin = origin;
                    requestPermissions(new String[] {Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_REQUEST);
                }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                WebResourceResponse phone = BuildConfig.PHONE_MUSIC ? phoneModule(view.getContext(),url) : null;
                if(phone!=null) return phone;
                // The bundled scripts keep the Reality View camera and native renderer.
                if(library!=null && url.toString().startsWith(PUBLIC_HOST+"/flight-music/") &&
                   url.getPath().matches("/lcars/flight-music/[0-9]+[.]ogg"))
                    return localMedia(url.getPath().substring(7));
                WebResourceResponse local = bundledModule(view.getContext(),url);
                if (local!=null) return local;
                // Resolve the pinned projector entry's remaining imports from the same APK.
                Uri page=activePage;
                if(!BuildConfig.PHONE_MUSIC && page!=null && "gles60".equals(page.getQueryParameter("v"))
                        && url.toString().startsWith(PUBLIC_HOST+"/")){
                    String path=url.getPath().substring("/lcars/".length());
                    if("earth-landing/noaa-global-relief.i16".equals(path)){
                        try{return new WebResourceResponse("application/octet-stream",null,getAssets().open("pwa/"+path));}
                        catch(IOException missing){return null;}
                    }
                    if(path.matches("([A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+[.]m?js")){
                        for(String dir:new String[]{"pwa/","lula/"}){
                            try{return new WebResourceResponse("text/javascript","UTF-8",getAssets().open(dir+path));}
                            catch(IOException missing){/* Try the next packaged source. */}
                        }
                    }
                }
                if(OFFLINE_HOST.equals(url.getHost()))return offlineAsset(url);
                if(offline && surface!=null && !lulaEpisode){
                    if(url.toString().startsWith(PUBLIC_HOST+"/") && "GET".equals(request.getMethod())){
                        String path=url.getPath().substring(7);
                        if(!path.contains("..") && path.matches("([A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+"))return localMedia(path);
                    }
                    return missingLocal();
                }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if(request.isForMainFrame() && "nautilus://kano".equals(request.getUrl().toString())) {
                    if(request.hasGesture() && view.hasWindowFocus() && bleMidi!=null) bleMidi.open();
                    return true;
                }
                if(request.isForMainFrame() && "nautilus://voice".equals(request.getUrl().toString())){
                    if(request.hasGesture() && view.hasWindowFocus()) voiceCommand();
                    return true;
                }
                return request.isForMainFrame() && !sameOrigin(request.getUrl(), activePage);
            }

            @Override
            public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){
                navigationKeys=false;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if(BuildConfig.PHONE_MUSIC && url!=null && url.startsWith(PUBLIC_HOST+"/"))
                    view.evaluateJavascript("import('/lcars/phone-local-synth.mjs').then(m=>m.installPhoneSynth()).catch(console.error)",null);
                view.evaluateJavascript("""
                    (()=>{
                      const drawer=document.getElementById('navigationDrawer');
                      if(!drawer || drawer.dataset.remoteBound)return;
                      drawer.dataset.remoteBound='1';
                      // Keep the handler compiled; resolve focus and visibility at key-up.
                      window.astrariumRemoteSelect=()=>{
                        const focus=document.activeElement;
                        const world=document.getElementById('world');
                        if(!world?.classList.contains('projectorScreen') ||
                           document.querySelector('dialog[open],#pilotBar.expanded') ||
                           focus?.closest('input:not([type=checkbox]),select,textarea,[contenteditable]'))return false;
                        const drawer=document.getElementById('navigationDrawer');
                        if(drawer?.open && drawer.getClientRects().length){
                          const item=drawer.contains(focus) && focus.closest('button,summary,input[type=checkbox],a[href]');
                          // WebView must receive the physical key to authorize the score.
                          if(item?.dataset.tour==="planets")return false;
                          if(item && item.getClientRects().length)item.click();
                          else drawer.querySelector('.lcarsTab[aria-pressed=true]')?.focus();
                          return 'navigation';
                        }
                        if(document.querySelector('.ship-display[open]'))return false;
                        const dial=world.querySelector(':scope>.astrolabeMirror[data-station="navigation"]');
                        if((focus===document.body || focus===dial) && dial && !dial.hidden && dial.offsetWidth){
                          dial.click();
                          return 'open';
                        }
                        return false;
                      };

                      let sent=false, pending=false;
                      function update(){
                        pending=false;
                        const enabled=drawer.open && !document.querySelector('dialog[open]') &&
                          !document.activeElement?.closest('input:not([type=checkbox]),select,textarea,[contenteditable]');
                        if(enabled!==sent){
                          sent=enabled;
                          NautilusNavigationKeys.enabled(enabled);
                        }
                      }
                      drawer.addEventListener('toggle',update);
                      document.addEventListener('focusin',update,true);
                      document.addEventListener('focusout',()=>{
                        if(!drawer.open||pending)return;
                        pending=true;
                        queueMicrotask(()=>{if(pending)update()});
                      },true);
                      update();
                    })()
                    """,null);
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
        viewerRoot = new FrameLayout(this);
        if(lulaEpisode){
            episode=new LulaStage(getAssets(),this::onPerformance);
            surface=new RealitySurface(this,episode);
            viewerRoot.addView(surface,new FrameLayout.LayoutParams(-1,-1));
            web.setBackgroundColor(0);
            web.addJavascriptInterface(episode,"LulaStage");
        } else if (!BuildConfig.PHONE_MUSIC && getSystemService(android.app.ActivityManager.class).getDeviceConfigurationInfo().reqGlEsVersion>=0x30000
                && (PUBLIC_HOST.equals(settings.getString("host", PUBLIC_HOST)) || settings.getBoolean("offline",false)
                    || packAddress(settings.getString("host","")))) {
            surface = new RealitySurface(this);
            if("localOptimized".equals(BuildConfig.BUILD_TYPE) && getIntent().getBooleanExtra("profileGles",false)){
                profiling=true;
                surface.setUncapped(true);
                viewerRoot.setKeepScreenOn(true);
                handler.postDelayed(endProfile,8*60_000L);
            }
            viewerRoot.addView(surface,new FrameLayout.LayoutParams(-1,-1));
            web.setBackgroundColor(0);
            web.addJavascriptInterface(surface.bridge,"NautilusGL");
            if(hasLula())web.addJavascriptInterface(new EpisodeMenu(),"RealityEpisodes");
        }
        viewerRoot.addView(web,new FrameLayout.LayoutParams(-1,-1));
        if(BuildConfig.PHONE_MUSIC || surface!=null)bleMidi=new BleMidiHub(this,web);
        if(BuildConfig.PHONE_MUSIC) {
            android.widget.Button midiButton=new android.widget.Button(this);
            midiButton.setTextSize(12);
            midiButton.setMinHeight(0);
            midiButton.setMinimumHeight(0);
            bleMidi.attach(midiButton);
            android.widget.LinearLayout tools=new android.widget.LinearLayout(this);
            android.widget.Button games=new android.widget.Button(this);
            games.setText("Games");
            games.setTextSize(12);
            games.setOnClickListener(v->{
                String current=web.getUrl();
                if(current!=null && !current.contains("/saucer-world.html") && web.canGoBack()) web.goBack();
                else web.loadUrl(PUBLIC_HOST+"/midi-missions.html");
            });
            tools.addView(games);
            tools.addView(midiButton);
            FrameLayout.LayoutParams badge=new FrameLayout.LayoutParams(-2,-2,
                android.view.Gravity.BOTTOM | android.view.Gravity.RIGHT);
            badge.rightMargin=8; badge.bottomMargin=8;
            viewerRoot.addView(tools,badge);
        }
        if(!BuildConfig.PHONE_MUSIC){
            shade=new View(this);
            shade.setBackgroundColor(0xff000000);
            shade.setVisibility(View.GONE);
            viewerRoot.addView(shade,new FrameLayout.LayoutParams(-1,-1));
        }
        setContentView(viewerRoot);
        // Explicit local QA only. No navigation events, music or resume writes.
        int check=getIntent().getIntExtra("surveyCheck",-1);
        if(profiling && check>=0 && check<surface.bridge.heritageCount()){
            handler.removeCallbacks(endProfile);
            handler.postDelayed(endProfile,45*60_000L);
            web.setVisibility(View.GONE);
            surface.checkSurveys(check,getIntent().getIntExtra("surveyCount",Integer.MAX_VALUE),
                    getIntent().getIntExtra("surveyMillis",1000),()->{
                handler.removeCallbacks(endProfile);
                endProfile.run();
                finish();
            });
            return;
        }
        if(lulaEpisode) {
            load(Uri.parse("https://"+OFFLINE_HOST+"/native.html")
                .buildUpon().appendQueryParameter("start",Integer.toString(Math.max(0,Math.min(1429,getIntent().getIntExtra("start",0))))).build(),true);
        } else if (!settings.contains("output")) {
            showSettings();
        } else {
            openSavedSource();
        }
    }

    @Override public boolean dispatchGenericMotionEvent(android.view.MotionEvent event) {
        int action=event.getActionMasked();
        if(action==android.view.MotionEvent.ACTION_HOVER_MOVE || action==android.view.MotionEvent.ACTION_SCROLL)activeDisplay();
        if(episode!=null && action==android.view.MotionEvent.ACTION_HOVER_MOVE)
            episode.glance(event.getX(),event.getY(),web.getWidth(),web.getHeight());
        if(surface!=null && (action==android.view.MotionEvent.ACTION_HOVER_ENTER ||
                action==android.view.MotionEvent.ACTION_HOVER_MOVE)) surface.interact();
        return super.dispatchGenericMotionEvent(event);
    }

    @Override public boolean dispatchTouchEvent(android.view.MotionEvent event) {
        int action=event.getActionMasked();
        if(action==android.view.MotionEvent.ACTION_DOWN)pointerPressed=true;
        if(action==android.view.MotionEvent.ACTION_UP || action==android.view.MotionEvent.ACTION_CANCEL)pointerPressed=false;
        if(episode!=null && !pointerPressed && action==android.view.MotionEvent.ACTION_MOVE &&
                event.isFromSource(android.view.InputDevice.SOURCE_MOUSE))
            episode.glance(event.getX(),event.getY(),web.getWidth(),web.getHeight());
        if(surface!=null && action==android.view.MotionEvent.ACTION_DOWN) surface.interact();
        return super.dispatchTouchEvent(event);
    }

    // A short remote Select can arrive before the drawer toggle reaches
    // NavigationKeys. Resolve it against the current DOM in the same task
    // as activation. Keep native key handling for editors and other controls.
    private void remoteSelect(KeyEvent down,KeyEvent up){
        KeyEvent release=new KeyEvent(up);
        long start=release.getEventTime();
        long queued=android.os.SystemClock.uptimeMillis()-start;
        web.evaluateJavascript("window.astrariumRemoteSelect?.()",result->{
                if(isFinishing() || isDestroyed())return;
                if(!"\"navigation\"".equals(result) && !"\"open\"".equals(result)){
                    super.dispatchKeyEvent(down);
                    super.dispatchKeyEvent(release);
                    return;
                }
                if(android.util.Log.isLoggable("RealityInput",android.util.Log.DEBUG)){
                    long handled=android.os.SystemClock.uptimeMillis()-start;
                    web.postVisualStateCallback(start,new WebView.VisualStateCallback(){
                        @Override public void onComplete(long stamp){
                            android.util.Log.d("RealityInput","Select "+result+" queued="+queued+" handled="+handled+
                                " ready="+(android.os.SystemClock.uptimeMillis()-stamp)+" ms");
                        }
                    });
                }
            });
    }

    @Override public boolean dispatchKeyEvent(android.view.KeyEvent event) {
        if(event.getAction()==KeyEvent.ACTION_DOWN){
            activeDisplay();
            if(surface!=null)surface.interact();
        }
        int code=event.getKeyCode();
        if(lulaEpisode && (code==KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || code==KeyEvent.KEYCODE_P)){
            if(event.getAction()==KeyEvent.ACTION_DOWN && event.getRepeatCount()==0)
                web.evaluateJavascript("window.lulaToggle?.()",null);
            return true;
        }
        if(lulaEpisode && (code==KeyEvent.KEYCODE_DPAD_CENTER || code==KeyEvent.KEYCODE_ENTER || code==KeyEvent.KEYCODE_SPACE)){
            if(event.getAction()==KeyEvent.ACTION_DOWN && event.getRepeatCount()==0)
                web.evaluateJavascript("window.lulaTap?.()",null);
            return true;
        }
        if(code==KeyEvent.KEYCODE_VOICE_ASSIST || code==KeyEvent.KEYCODE_ASSIST || code==KeyEvent.KEYCODE_SEARCH){
            if(event.getAction()==KeyEvent.ACTION_DOWN && event.getRepeatCount()==0)voiceCommand();
            return true;
        }
        if(navigationKeys && (code==KeyEvent.KEYCODE_ENTER || code==KeyEvent.KEYCODE_NUMPAD_ENTER || code==KeyEvent.KEYCODE_BUTTON_A)){
            if(event.getAction()==KeyEvent.ACTION_DOWN && event.getRepeatCount()==0){
                captured.put(code,true);
                remoteSelect(new KeyEvent(event),KeyEvent.changeAction(event,KeyEvent.ACTION_UP));
            }
            if(event.getAction()==KeyEvent.ACTION_UP)captured.delete(code);
            return true;
        }
        if(event.getAction()==KeyEvent.ACTION_UP && captured.get(code)){
            captured.delete(code);
            return true;
        }
        if(code==KeyEvent.KEYCODE_DPAD_CENTER){
            if(event.getAction()==KeyEvent.ACTION_DOWN && event.getRepeatCount()==0){
                centerDown=new KeyEvent(event);
                longCenter=false;
                handler.postDelayed(centerVoice,650);
            }else if(event.getAction()==KeyEvent.ACTION_UP){
                handler.removeCallbacks(centerVoice);
                KeyEvent downEvent=centerDown;
                centerDown=null;
                if(!longCenter && !event.isCanceled() && downEvent!=null){
                    remoteSelect(downEvent,event);
                }
            }
            return true;
        }
        if(code==KeyEvent.KEYCODE_BACK || code==KeyEvent.KEYCODE_MENU){
            if(event.getAction()==KeyEvent.ACTION_UP && !event.isCanceled()){
                if(code==KeyEvent.KEYCODE_MENU)showSettings();
                else onBackPressed();
            }
            return true;
        }
        boolean up=code==KeyEvent.KEYCODE_DPAD_UP || code==KeyEvent.KEYCODE_PAGE_UP;
        boolean down=code==KeyEvent.KEYCODE_DPAD_DOWN || code==KeyEvent.KEYCODE_PAGE_DOWN;
        boolean left=code==KeyEvent.KEYCODE_DPAD_LEFT;
        boolean right=code==KeyEvent.KEYCODE_DPAD_RIGHT;
        if(up || down || left || right){
            if(event.getAction()==KeyEvent.ACTION_UP && captured.get(code)){
                captured.delete(code);
                return true;
            }
            if(event.getAction()==KeyEvent.ACTION_DOWN && navigationKeys && event.hasNoModifiers()){
                captured.put(code,true);
                String key=up?"ArrowUp":down?"ArrowDown":left?"ArrowLeft":"ArrowRight";
                web.evaluateJavascript("if(document.getElementById('navigationDrawer')?.open)"+
                    "document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'"+
                    key+"',code:'"+key+"'}))",null);
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override protected void onPause() {
        if(profiling){
            handler.removeCallbacks(endProfile);
            endProfile.run();
        }
        handler.removeCallbacks(centerVoice);
        centerDown=null;
        if(speech!=null)speech.cancel();
        if(lulaEpisode) web.evaluateJavascript("window.lulaPause?.()",null);
        handler.removeCallbacks(idleCheck);
        if (surface!=null) surface.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        activeDisplay();
        if (surface!=null) surface.onResume();
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if(requestCode==WEB_AUDIO_REQUEST) {
            if(pendingWebAudio!=null) {
                if(results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED)
                    pendingWebAudio.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else pendingWebAudio.deny();
                pendingWebAudio=null;
            }
            return;
        }
        if(requestCode==BleMidiHub.PERMISSION && bleMidi!=null) {
            bleMidi.permissionResult();
            return;
        }
        if(requestCode==VOICE_REQUEST){
            if(results.length>0 && results[0]==PackageManager.PERMISSION_GRANTED)
                voiceCommand();
            else android.widget.Toast.makeText(this,"Allow microphone access to use voice commands.",android.widget.Toast.LENGTH_SHORT).show();
            return;
        }
        if (requestCode == LOCATION_REQUEST && locationCallback != null) {
            boolean allowed = hasLocationPermission() && sameOrigin(Uri.parse(locationOrigin), activePage);
            locationCallback.invoke(locationOrigin, allowed, false);
            locationCallback = null;
            locationOrigin = null;
        }
    }

    private void useOfflineIfMain(WebResourceRequest request) {
        if (request.isForMainFrame() && !offline && request.getUrl().equals(activePage)) openOffline();
    }

    private static WebResourceResponse phoneModule(android.content.Context context, Uri url) {
        if(!"https".equals(url.getScheme()) || !"astrarium.castalia.institute".equals(url.getHost())
                || url.getPath()==null || !url.getPath().startsWith("/lcars/")) return null;
        String asset=url.getPath().substring("/lcars/".length());
        if(!asset.matches("[A-Za-z0-9_./-]+[.](js|mjs|css)")
                && !java.util.Arrays.asList("saucer-world.html","midi-missions.html",
                    "rockstar-stage.html","nautilus-staff-coaster.html","nautilus-conductor.html").contains(asset)) return null;
        if(asset.contains("..")) return null;
        String mime=asset.endsWith(".css")?"text/css":asset.endsWith(".html")?"text/html":"text/javascript";
        try {
            return new WebResourceResponse(mime,"UTF-8",context.getAssets().open("phone/"+asset));
        } catch(IOException missing) { return null; }
    }

    static WebResourceResponse bundledModule(android.content.Context context, Uri url) {
        if ("https".equals(url.getScheme()) && "astrarium.castalia.institute".equals(url.getHost()) && url.getPath() != null
                && url.getPath().startsWith("/lcars/")) {
            String asset = url.getPath().substring("/lcars/".length());
            if ("saucer-world.html".equals(asset) && "1".equals(url.getQueryParameter("hy320"))
                    && "gles60".equals(url.getQueryParameter("v"))) {
                try {
                    return new WebResourceResponse("text/html","UTF-8",
                            context.getAssets().open("hy83/saucer-world.html"));
                } catch (IOException missing) { return null; }
            }
            // Only serve exact revisions used by the packaged flight.
            String key=asset+"?"+url.getEncodedQuery();
            if(url.getQuery()==null && asset.matches("sky/planets/([a-z]+[.]jpg|jupiter-cassini[.]webp)")){
                try{
                    return new WebResourceResponse(asset.endsWith(".webp")?"image/webp":"image/jpeg",null,
                        context.getAssets().open("pwa/"+asset));
                }catch(IOException unavailable){return null;}
            }
            if(asset.matches("flight-music/[0-9]+[.]ogg") || asset.matches("art-flight/(audio/[0-9]+[.]m4a|(midi|regional)/[0-9]+[.]mid|items[.]json)")){
                try{return new WebResourceResponse(mimeType(asset),null,context.getAssets().open("pwa/"+asset));}
                catch(IOException missing){return null;}
            }
            if(asset.matches("planets/[a-z]+[.](js|json|png|vert|frag|m4a|mid)")){
                String mime=asset.endsWith(".js")?"text/javascript":asset.endsWith(".json")?"application/json":
                    asset.endsWith(".png")?"image/png":asset.endsWith(".mid")?"audio/midi":
                    asset.endsWith(".m4a")?"audio/mp4":"text/plain";
                try{return new WebResourceResponse(mime,mime.startsWith("text/")?"UTF-8":null,
                    context.getAssets().open("pwa/"+asset));}
                catch(IOException unavailable){return null;}
            }
            if(asset.matches("specimens/[A-Za-z0-9_.-]+[.]jpg")){
                try{return new WebResourceResponse("image/jpeg",null,context.getAssets().open("scene/unesco/"+asset));}
                catch(IOException absent){return null;}
            }
            if(url.getQuery()==null && asset.matches("landscapes/(images/[0-9]+[.]jpg|terrain/([0-9]+|oxbow)[.]i16|depth/[0-9]+[.]png|horizons/[0-9]+[.]webp)")){
                String mime=asset.endsWith(".jpg")?"image/jpeg":asset.endsWith(".png")?"image/png":
                    asset.endsWith(".webp")?"image/webp":"application/octet-stream";
                try{return new WebResourceResponse(mime,null,context.getAssets().open("pwa/"+asset));}
                catch(IOException missing){return null;}
            }
            switch(key){
                case "dinosaurs/collections.json?navigation=1":
                    try{return new WebResourceResponse("application/json","UTF-8",context.getAssets().open("pwa/dinosaurs/navigation.json"));}
                    catch(IOException missing){return null;}
                case "sky/planets/earth-blue-marble.jpg?null":
                case "lunar/half-moon.jpg?null":
                    try{return new WebResourceResponse("image/jpeg",null,context.getAssets().open("pwa/"+asset));}
                    catch(IOException missing){return null;}
                case "lcars-navigation.css?v=helm10":
                case "lcars-navigation.css?v=bridge7":
                case "astrolabe-mirrors.css?v=bridge7":
                case "lcars-navigation.css?v=links1":
                case "lcars-navigation.css?v=select3":
                case "lcars-navigation.css?v=flight2":
                    try{return new WebResourceResponse("text/css","UTF-8",context.getAssets().open("pwa/"+asset));}
                    catch(IOException missing){return null;}
                case "models/landmarks/el-castillo.glb?v=plaza1":
                case "nautilus-atlas.js?v=links1":
                case "saucer-voice.js?v=pilot1":
                case "saucer-reality.js?v=bridge7":
                case "saucer-reality.js?v=hull1":
                case "atlas-motion.js?v=510":
                case "astrolabe-mirrors.js?v=journey1":
                case "astrolabe-mirrors.js?v=course2":
                case "astrolabe-mirrors.js?v=disc3":
                case "astrolabe-mirrors.js?v=bridge7":
                case "astrolabe-mirrors.js?v=panel6":
                case "astrolabe-mirrors.js?v=hud5":
                case "astrolabe-mirrors.js?v=focus4":
                case "astrolabe-mirrors.js?v=exhibits1":
                case "saucer-science.js?v=1":
                case "saucer-collection.js?v=1":
                case "saucer-transit.js?v=1":
                case "orbit-cloud.js?v=508":
                case "painting-flight.js?v=gallery2":
                case "painting-launch.js?v=gallery2":
                case "landscapes/works.js?null":
                case "mission-links.js?v=1":
                case "painted-score.js?v=gallery2":
                case "painted-terrain.js?v=gallery2":
                case "painted-immersive.js?v=gallery2":
                case "painted-village.js?v=gallery2":
                case "painted-mountains.js?v=gallery2":
                case "niagara.js?v=gallery2":
                case "painted-projection.js?v=11":
                case "painting-launch.js?v=bridge7":
                case "painted-village.js?v=bridge7":
                case "painted-terrain.js?v=falls8":
                case "painted-terrain.js?v=bridge7":
                case "saucer-terrain.js?v=439":
                case "painting-launch.js?v=crest15":
                case "painted-village.js?v=crest15":
                case "kanagawa.js?v=gallery2":
                case "kanagawa.js?v=crest15":
                case "painted-terrain.js?v=colorado11":
                case "painting-flight.js?v=chart12":
                case "astrolabe-mirrors.js?v=chart12":
                case "painting-flight.js?v=andes11":
                case "painting-flight.js?v=helm10":
                case "painting-launch.js?v=helm10":
                case "astrolabe-mirrors.js?v=helm10":
                case "niagara.js?v=helm10":
                case "painted-village.js?v=helm10":
                case "painted-mountains.js?v=andes11":
                case "painted-mountains.js?v=helm10":
                case "models/aluminum-saucer.js?v=helm10":
                case "kanagawa.js?v=10":
                case "painted-projection.js?v=10":
                case "saucer-terrain.js?v=roof10":
                case "nautilus-site-themes.js?null":
                case "nautilus-engine.js?null":
                case "warp-horizon.js?null":
                case "niagara-flow.js?v=9":
                case "niagara.js?v=9":
                case "painting-launch.js?v=water9":
                case "painting-flight.js?v=water9":
                case "painting-flight.js?v=falls8":
                case "painting-flight.js?v=bridge7":
                case "painting-flight.js?v=dream1":
                case "lcars-navigation.js?v=planets1":
                case "astrolabe-mirrors.js?v=planets1":
                case "lcars-navigation.js?v=focus4":
                case "lcars-navigation.js?v=select3":
                case "lcars-navigation.js?v=flight2":
                case "lcars-navigation.js?v=links1":
                case "lcars-navigation.js?v=scroll1":
                case "castillo-path.js?v=journey1":
                case "xibalba/grounds.js?v=gles60":
                case "xibalba/osario.js?v=journey1":
                case "xibalba/scan.js?v=journey1":
                case "xibalba/section.js?v=pbr3":
                case "xibalba/sculptures.js?v=pbr3":
                case "xibalba/surfaces.js?v=pbr3":
                case "xibalba/night.js?v=pbr3":
                    try{
                        boolean model=asset.endsWith(".glb");
                        return new WebResourceResponse(model?"model/gltf-binary":"text/javascript",
                            model?null:"UTF-8",context.getAssets().open("pwa/"+asset));
                    }catch(IOException missing){return null;}
            }
            if (url.getQuery()==null) {
                try {
                    if ("terrain-data/chichen/satellite.jpg".equals(asset))
                        return new WebResourceResponse("image/jpeg",null,context.getAssets().open("scene/satellite.jpg"));
                    if ("xibalba/compact.glb".equals(asset))
                        return new WebResourceResponse("model/gltf-binary",null,context.getAssets().open("pwa/xibalba/compact.glb"));
                } catch (IOException ignored) { return null; }
            }
            // Never pin a future hosted entry point to this build's camera code.
            if ("saucer-world.js".equals(asset) && !"stats59".equals(url.getQueryParameter("v")) && !"gles60".equals(url.getQueryParameter("v")) && !"gles61".equals(url.getQueryParameter("v")) && !"bridge7".equals(url.getQueryParameter("v")) && !"falls8".equals(url.getQueryParameter("v")) && !"water9".equals(url.getQueryParameter("v")) && !"helm10".equals(url.getQueryParameter("v")) && !"andes11".equals(url.getQueryParameter("v")) && !"chart12".equals(url.getQueryParameter("v"))) return null;
            if (asset.matches("(vendor/three\\.(core|module)\\.js|saucer-world\\.js|earth-coasts\\.js|saucer-(flight|google-terrain|mission-music)\\.js|sky/gaia-starfield\\.js|xibalba/satellite\\.js)")) {
                try {
                    String bundled = asset.startsWith("vendor/") ? asset.substring(7) : asset;
                    return new WebResourceResponse("text/javascript", "UTF-8",
                            context.getAssets().open("hy83/" + bundled));
                } catch (IOException ignored) { return null; }
            }
        }
        return null;
    }

    private void openSavedSource() {
        if (settings.getBoolean("offline", false)) {
            openOffline();
            return;
        }
        String host = settings.getString("host", PUBLIC_HOST);
        boolean chichen = getIntent().getBooleanExtra("xibalba", false)
                || (getIntent().getComponent() != null
                    && getIntent().getComponent().getClassName().endsWith(".ChichenTourActivity"));
        library=surface!=null && packAddress(host)?host:null;
        if(library!=null)host=PUBLIC_HOST;
        if(surface!=null)surface.localOnly(library!=null);
        Uri source = PUBLIC_HOST.equals(host)
                ? Uri.parse(host + "/saucer-world.html").buildUpon()
                    .appendQueryParameter("camera", "reality")
                    .appendQueryParameter(chichen ? "landmark" : "atlas",
                            chichen ? "xibalba" : "earth")
                    .appendQueryParameter("dimension", "reality")
                    .appendQueryParameter("hy320", "1")
                    .appendQueryParameter("v", "gles60").build()
                : Uri.parse(host + "/projector/").buildUpon()
                    .appendQueryParameter("output", selectedOutput()).build();
        // Enter the same Reality View tour as Navigation > Tours > UNESCO.
        int survey=getIntent().getIntExtra("unescoIndex",-1);
        if (!chichen && survey>=0 && PUBLIC_HOST.equals(host) && "localOptimized".equals(BuildConfig.BUILD_TYPE))
            source=source.buildUpon().appendQueryParameter("unescoIndex",Integer.toString(survey)).build();
        if (chichen && PUBLIC_HOST.equals(host)) {
            String stop=getIntent().getStringExtra("stop");
            if ("osario".equals(stop)||"shaft".equals(stop)||"holtun".equals(stop))
                source=source.buildUpon().appendQueryParameter("stop",stop).build();
        }
        load(source,library!=null);
        if(library==null)handler.postDelayed(timeout,90000);
    }

    private void openOffline() {
        web.stopLoading();
        library=null;
        if(surface!=null && !lulaEpisode){
            surface.localOnly(true);
            load(Uri.parse(PUBLIC_HOST+"/saucer-world.html?camera=reality&atlas=earth&dimension=reality&hy320=1&v=gles60"),true);
            return;
        }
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
                    if(surface==null&&!BuildConfig.PHONE_MUSIC)recreate();else openOffline();
                }).setNegativeButton("Cancel", null).create();
        dialog.setOnShowListener(item -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            try {
                String address = hostAddress(host.getText().toString());
                settings.edit().putInt("output", output.getSelectedItemPosition())
                        .putString("host", address).putBoolean("offline", false).apply();
                if(!BuildConfig.PHONE_MUSIC && ((surface!=null)!=(PUBLIC_HOST.equals(address)||packAddress(address))))recreate();
                else openSavedSource();
                dialog.dismiss();
            } catch (IllegalArgumentException invalid) {
                host.setError("Enter an HTTP or HTTPS address, such as http://192.168.1.20:8900");
            }
        }));
        dialog.setOnDismissListener(item -> {
            if (activePage == null) openOffline();
        });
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
                if(lulaEpisode) {
                    try {return new WebResourceResponse(type,encoding,getAssets().open("lula"+path));}
                    catch(IOException sharedAsset) { /* Use the shared terrain and models. */ }
                }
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
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".mp4")) return "video/mp4";
        if (path.endsWith(".ogg")) return "audio/ogg";
        if (path.endsWith(".m4a")) return "audio/mp4";
        if (path.endsWith(".mid")) return "audio/midi";
        if (path.endsWith(".md")) return "text/plain";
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
        if(lulaEpisode){
            startActivity(new android.content.Intent(this,ProjectorActivity.class));
            finish();
            return;
        }
        if(speech!=null){speech.cancel();return;}
        if(BuildConfig.PHONE_MUSIC && web.getUrl()!=null && !web.getUrl().contains("/saucer-world.html")) {
            if(web.canGoBack()) web.goBack();
            else web.loadUrl(PUBLIC_HOST+"/saucer-world.html?camera=reality&atlas=earth&dimension=reality");
            return;
        }
        // Keep the running WebView and its camera. Android Back dismisses
        // one layer, even when a painting covers an open navigation drawer.
        web.evaluateJavascript("""
            (()=>{
              const find=s=>document.querySelector(s);
              const dialog=find('dialog[open]');
              if(dialog){
                if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
                return;
              }
              if(document.fullscreenElement)document.exitFullscreen();
              const art=find('#world.paintingFlight #paintingHelm button');
              if(art && !find('.ship-display[open]')){
                art.click();
                const drawer=find('#navigationDrawer');
                if(drawer)drawer.open=true;
                const item=document.activeElement;
                if(item?.closest('.artGrid'))item.scrollIntoView({block:'nearest'});
                return;
              }
              const focused=document.activeElement;
              const drawers=[...document.querySelectorAll('.ship-display[open]')];
              if(drawers.length){
                const current=focused?.closest('.ship-display[open]') || drawers[0];
                const dial=document.querySelector('.astrolabeMirror[aria-controls="'+current.id+'"]');
                (dial || current.querySelector('summary'))?.focus({preventScroll:true});
                for(const drawer of drawers){
                  drawer.classList.remove('expanded');
                  drawer.open=false;
                }
                return;
              }
              if(find('#pilotBar.expanded')){find('#pilotToggle')?.click();return;}
              const ship=find('#xib-flight:not([hidden]) #xib-ship');
              if(ship){ship.click();return;}
              (focused || document.body).dispatchEvent(new KeyboardEvent('keydown',
                {key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
            })()
            """,null);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        SpatialLink.stop();
        if(bleMidi!=null) bleMidi.close();
        web.destroy();
        super.onDestroy();
    }
}
