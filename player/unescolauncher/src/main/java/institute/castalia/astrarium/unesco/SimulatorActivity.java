package institute.castalia.astrarium.unesco;

import android.app.Activity;
import institute.castalia.nautilusgl.WebSceneView;
import institute.castalia.nautilusgl.FlightWorld;
import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.util.AtomicFile;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import java.io.File;
import java.io.FileOutputStream;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import java.net.URLConnection;
import java.nio.charset.StandardCharsets;

public final class SimulatorActivity extends Activity {
    private static final String TOUR = "https://astrarium.castalia.institute/lcars/saucer-world.html?camera=reality&v=shared56";
    private WebView simulator;
    private WebSceneView world;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        simulator = new WebView(this);
        WebSettings settings = simulator.getSettings();
        settings.setJavaScriptEnabled(true);
        if (!online()) settings.setCacheMode(WebSettings.LOAD_CACHE_ELSE_NETWORK);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        boolean legacy = settings.getUserAgentString().contains("Chrome/83.");
        boolean nativeEarth = getSystemService(android.app.ActivityManager.class)
                .getDeviceConfigurationInfo().reqGlEsVersion >= 0x30000;
        HomeRasters rasters=new HomeRasters(getNoBackupFilesDir());
        if(legacy)simulator.addJavascriptInterface(rasters,"HomeRasters");
        if (legacy || nativeEarth) {
            simulator.setWebViewClient(new WebViewClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    if (!"https".equals(request.getUrl().getScheme())
                            || !"astrarium.castalia.institute".equals(request.getUrl().getHost())) return null;
                    String path = request.getUrl().getPath();
                    String version=request.getUrl().getQueryParameter("hyLocalHome");
                    if(legacy && version!=null)return rasters.local(path,version);
                    try {
                        if (legacy && ("/lcars/sky/gaia-starfield.js".equals(path)
                                || "/lcars/saucer-mission-music.js".equals(path)
                                || "/lcars/saucer-flight.js".equals(path)
                                || "/lcars/saucer-google-terrain.js".equals(path))) {
                            String compatible=fetchSource(request).replaceAll("(?m)^( +)([a-zA-Z]+) [?][?]= ", "$1$2 = $2 ?? ");
                            return script(new ByteArrayInputStream(compatible.getBytes(StandardCharsets.UTF_8)));
                        }
                        if (legacy && "/lcars/astrolabe-mirrors.css".equals(path)) {
                            String css=fetchSource(request).replace("dvh","vh");
                            return new WebResourceResponse("text/css","UTF-8",new ByteArrayInputStream(css.getBytes(StandardCharsets.UTF_8)));
                        }
                        if (legacy && "/lcars/saucer-world.js".equals(path)) {
                            String source=readLive(request).replace("trenchLoading ??=", "trenchLoading = trenchLoading ??");
                            source=source.replace("start().catch(error => {","start().catch(error => { console.error(error.stack || error.message);");
                            return script(new java.io.SequenceInputStream(getAssets().open("chrome83-shims.js"),
                                new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8))));
                        }
                        if (legacy && "/unesco/nautilus/music/tour.js".equals(path)) {
                            String score = readLive(request);
                            if(score.contains("const group = context.createGain();") && score.contains("group.connect(master);") && score.contains("osc.type = 'triangle';") && score.contains("for (const [pitch, beats] of work.notes)")){
                                score = score.replace("const opening = works.spring;", "const opening = works.bach || works.spring;")
                                    .replace("current = [0, null, 'spring', 'Launch'];", "current = [0, null, works.bach ? 'bach' : 'spring', 'Launch'];")
                                    .replace("for (const [pitch, beats] of work.notes)", "let phraseNote=0; for (const [pitch, beats] of work.notes)")
                                    .replace("const group = context.createGain();", "const {input,output:group}=window.tourRoom(context,master);")
                                    .replace("group.connect(master);", "")
                                    .replace("osc.connect(env).connect(group);", "osc.connect(env).connect(input);")
                                    .replace("old.gain.setTargetAtTime(0, context.currentTime, .018);", "old.gain.cancelScheduledValues(context.currentTime); old.gain.setTargetAtTime(0,context.currentTime,enabled.checked && running ? .055 : .012);")
                                    .replace("node.stop(context.currentTime + .09)", "node.stop(context.currentTime + (enabled.checked && running ? .28 : .065))")
                                    .replace("group.disconnect();", "setTimeout(()=>group.disconnect(),80);")
                                    .replace("osc.type = 'triangle';", "const tone=window.tourTone(context,osc,work.title,phraseNote++%4===0,beats);")
                                    .replace(".26, t + .012", "tone.gain, t + Math.min(tone.attack,(end-t)*.25)")
                                    .replace(".05, end - .035", "tone.sustain, end - Math.min(.075,(end-t)*.22)");
                                return script(new java.io.SequenceInputStream(getAssets().open("hy-tone.js"),
                                        new ByteArrayInputStream(score.getBytes(StandardCharsets.UTF_8))));
                            }
                        }
                        if (nativeEarth && "/lcars/saucer-stream-terrain.js".equals(path)) {
                            String source = readLive(request).replace("return createImageBitmap(data);",
                                    "return createImageBitmap(data).then(pic=>{if(url.startsWith(imageryRoot))pic._source=data;return pic;});")
                                .replace("earth.add(tile.mesh);", "earth.add(tile.mesh); if(requireImagery && tile.photo) window.hyPrepareTile?.(tile.mesh);")
                                .replace("tile.retryAfter = performance.now() + 16000;", """
                                    tile.failures=(tile.failures||0)+1;
                                    const retry=Math.min(16000,750*2**Math.min(5,tile.failures-1));
                                    tile.retryAfter=performance.now()+retry;
                                    if(requireImagery) console.info('Terrain retry',tile.key,retry);
                                    """)
                                .replace("requireImagery ? 256 : 108", "requireImagery ? 192 : 108");
                            return script(new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8)));
                        }
                        if (nativeEarth && "/unesco/hy-flight.js".equals(path))return script(getAssets().open("hy-flight.js"));
                        if (nativeEarth && ("/unesco/nautilus/inspect/mammoth.js".equals(path)
                                || "/unesco/nautilus/inspect/carlsbad.js".equals(path))) {
                            String args=path.endsWith("mammoth.js")?"THREE,renderer,scene,camera,escort,lamps,daylight,-7":
                                    "T,renderer,scene,camera,escort,lamps,day,-8";
                            String source=readLive(request);
                            if(path.endsWith("mammoth.js") && source.contains("const stride=81,rows=")
                                    && source.contains("const domeLight=new THREE.PointLight(")){
                                // Geometry and materials are already packed into the GLES assets.
                                // Keep the original route, lamps, controls, map and geology notes.
                                source=source.substring(0,source.indexOf("const stride=81,rows="))
                                    + """
                                      const markers=[];
                                      for(let i=0;i<=Math.floor((length-9)/19);i++){
                                        const s=9+i*19,{p,side,w}=section(s);
                                        p.addScaledVector(side,(i%2?1:-1)*w*.63);p.y+=.69;
                                        markers.push({p,s});
                                      }
                                      const exterior={};
                                      """
                                    + source.substring(source.indexOf("const domeLight=new THREE.PointLight("));
                                source=source.replace("const rand=seeded(1704), map=yield* limestone();","const map=null;")
                                    .replace("const begin=Math.max(0,Math.floor((distance-35)*rows/length));","")
                                    .replace("const end=Math.min(rows,Math.ceil((distance+155)*rows/length));","")
                                    .replace("geo.setDrawRange(begin*480,(end-begin)*480);","");
                            }
                            if(path.endsWith("carlsbad.js") && source.contains("const ring=144,rows=")
                                    && source.contains("const lamps=Array.from({length:6}")){
                                // The native mesh includes all static formations and passage lighting.
                                source=source.substring(0,source.indexOf("const ring=144,rows="))
                                    + "const canopy=new T.PointLight();const bulbs=[];const lamps=[];"
                                    + source.substring(source.indexOf("// Keep the same lights on a given formation"));
                                source=source.replace("map=yield* limestone()","map=null")
                                    .replace("offset=distance=lift=speed=0;station=-1;geology=extended;", """
                                        offset=lift=speed=0;station=-1;geology=extended;
                                        distance=extended && (window.hyFormations || new URLSearchParams(location.search).get('formations')==='1')?at(19)-38:0;
                                        window.hyFormations=false;
                                        """)
                                    .replace("camera.lookAt(eye);camera.updateMatrixWorld();", """
                                        if(automatic && geology){
                                          // Look up into the overhead fringe, then ease down to the
                                          // spires on the eastern side of Fairyland. Match the lamp aim.
                                          const roof=bell(distance-at(20)+10,12);
                                          const floor=bell(distance-at(21)+10,14);
                                          eye.y+=roof*15-floor*2;
                                          aim.y+=roof*21-floor*2.8;
                                        }
                                        camera.lookAt(eye);camera.updateMatrixWorld();
                                        """);
                                source=source.substring(0,source.indexOf("const first=Math.max(0,Math.floor(Math.min(distance,at(17))"))
                                    + source.substring(source.indexOf("const day=1-smoothstep(distance,5,60);"));
                            }
                            source=source.replace("for(const icon of [marker,dot])","for(const icon of (panel.open ? [marker,dot] : [dot]))")
                                .replace("for(const segment of [trail,traveled])", "for(const segment of (panel.open ? [trail,traveled] : [traveled]))")
                                .replace("chart.update(distance);",
                                    "if(!automatic || panel.open || chart.hyDistance===undefined || Math.abs(distance-chart.hyDistance)>=5 || distance>=finish){chart.hyDistance=distance;chart.update(distance);}")
                                .replace("renderer.render(scene,camera);",
                                    "if(!window.hyCave?.("+args+",automatic,headlights))renderer.render(scene,camera);");
                            return script(new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8)));
                        }
                        if (nativeEarth && "/unesco/nautilus/inspect/driveway-launch.js".equals(path)) {
                            String source = readLive(request)
                                .replace("const bearing = THREE.MathUtils.degToRad(monumentDriveway.bearing);",
                                    "terrain.hyHomeKey=await window.hyHomeKey(monumentDriveway,rasters); const bearing = THREE.MathUtils.degToRad(monumentDriveway.bearing);")
                                .replace("      cullTrees();",
                                "      if(window.hyDriveway?.(THREE,renderer,terrain,camera,ship,elapsed))return; cullTrees();");
                            return script(new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8)));
                        }
                        if (nativeEarth && "/unesco/nautilus/inspect/earth-approach.js".equals(path)) {
                            String source = readLive(request);
                            String draw = "renderer.render(space, distantCamera);";
                            if (source.contains(draw) && source.contains("space.add(globe);")) {
                                // Keep several seconds of verified travel in reserve. Only
                                // traverse the route again once the streamer can request tiles.
                                source = source.replace("return { ground, locate,", "return { hyLayers:()=>[[approachMap.value,approachRect.value,approachGain.value],[regionalMap.value,regionalRect.value,regionalGain.value],[focusMap.value,focusRect.value,focusGain.value]], ground, locate,")
                                    // Project only the required grid around the palace. Keep
                                    // original DEM spacing near the ledge for camera clearance.
                                    .replace("anchor.cliffPalace || anchor.rimGrid ? 1024", "anchor.cliffPalace ? 256 : anchor.rimGrid ? 1024")
                                    .replace("const core = anchor.rimGrid ?", "const core = anchor.cliffPalace ? 88 : anchor.rimGrid ?")
                                    .replace("const spacing = (anchor.blocks", "const spacing = anchor.cliffPalace ? span/1024 : (anchor.blocks")
                                    .replace("progress + .0018 / Math.max(flight.arc.angle, .0018)", "progress + (flight.duration ? .0018 : .00065) / Math.max(flight.arc.angle, .0018)")
                                    .replace("const load = () => regionalImage(detail, imageSignal);",
                                        "const orthoSignal=currentImages.signal; const load = () => regionalImage(detail, AbortSignal.any([orthoSignal,AbortSignal.timeout(30000)]));")
                                    .replace("const timeout = setTimeout(settled, 12000);","const timeout = setTimeout(settled, 30000);")
                                    .replace("buffer / 1.1", "buffer / 3.8")
                                    .replace("const { safe } = transitBuffer(renderer, flight, phase, now);", """
                                        if (!flight.hyRoute || now >= flight.hyRoute.next || phase >= flight.hyRoute.safe) {
                                          flight.hyRoute={...transitBuffer(renderer,flight,phase,now),next:now+175};
                                        }
                                        const {safe}=flight.hyRoute;
                                        """)
                                    .replace("streamedTerrain.update(performance.now(), ...terrainPosition(eye), renderer.domElement.clientHeight, true);",
                                        "if (!flight.hyRoute) streamedTerrain.update(performance.now(), ...terrainPosition(eye), renderer.domElement.clientHeight, true);")
                                    .replace(draw, """
                                    if (window.NautilusGL && renderer.getContext().getContextAttributes().alpha) {
                                      distantCamera.updateMatrixWorld();
                                      const clip = new THREE.Matrix4().multiplyMatrices(
                                        distantCamera.projectionMatrix, distantCamera.matrixWorldInverse);


                                      space.background = null;
                                      globe.material.colorWrite = false;
                                      renderer.setClearColor(0, 0);
                                      for (let node = renderer.domElement; node; node = node.parentElement)
                                        node.style.background = 'transparent';
                                      if (streamScene.visible && window.hyFlight?.(THREE,renderer,space,streamScene,distantCamera,clip))return;
                                      window.TourTiles.end();
                                      window.NautilusGL.camera(clip.elements);
                                    }
                                    renderer.render(space, distantCamera);
                                    """);
                            }
                            return script(new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8)));
                        }
                        if ("/unesco/nautilus/inspect/inspect.js".equals(path)) {
                            String source = readLive(request);
                            if (legacy) {
                                source = source.replace("manualHeading ??= new THREE.Vector3();",
                                        "if (manualHeading == null) manualHeading = new THREE.Vector3();");
                                // WebView reports half the output width in CSS pixels. Set one
                                // physical buffer budget instead of stacking two scale factors.
                                source = source.replace("function pixelRatio() {", """
                                        function pixelRatio() {
                                          if (window.NautilusGL) {
                                            const edge = Math.max(canvas.clientWidth, canvas.clientHeight, 1);
                                            return Math.min(devicePixelRatio, 1920 / edge);
                                          }
                                        """).replace("function adaptResolution(now) {",
                                        "function adaptResolution(now) { if (window.NautilusGL) return;");
                            }
                            if (nativeEarth) source = source.replace("renderer.render(scene, camera);",
                                    "if (!window.hyLocal?.(THREE,renderer,scene,camera,earth,asset,modelList.value,!projecting && !cityRenderer,false,Boolean(playlist && (animation || holdUntil)))) { if (window.hyFlight?.active) window.hyFlight.reset(); renderer.render(scene, camera); }")
                                    .replace("$('geology-mammoth').onclick=()=>enterCave(true);", """
                                        $('geology-mammoth').onclick=()=>enterCave(true);
                                        const formations=$('geology-mammoth').cloneNode(false);
                                        formations.id='carlsbad-formations';
                                        formations.textContent='Hall of Giants and Fairyland';
                                        formations.hidden=true;
                                        formations.onclick=()=>{window.hyFormations=true;enterCave(true)};
                                        $('geology-mammoth').after(formations);
                                        """)
                                    .replace("$('mammoth-links').hidden=carlsbad;", """
                                        $('mammoth-links').hidden=carlsbad;
                                        if($('carlsbad-formations'))$('carlsbad-formations').hidden=!carlsbad;
                                        """)
                                    // Keep Street View available without interrupting native autopilot.
                                    .replace("let startStreetInspection;", """
                                        let startStreetInspection;
                                        const autoStreet=document.createElement('input');
                                        autoStreet.type='checkbox';
                                        autoStreet.id='auto-street';
                                        autoStreet.checked=localStorage.getItem('hyAutoStreet')==='1';
                                        autoStreet.onchange=()=>localStorage.setItem('hyAutoStreet',autoStreet.checked?'1':'0');
                                        const streetLabel=document.createElement('label');
                                        streetLabel.append(autoStreet,' Open Street View on arrival');
                                        streetButton?.after(streetLabel);
                                        """)
                                    .replace("&& streetInspection()) startStreetInspection?.();",
                                        "&& autoStreet.checked && streetInspection()) startStreetInspection?.();")
                                    .replace("transit.elapsed = next * transit.duration;", """
                                        transit.elapsed = next * transit.duration;
                                        const decile=Math.floor(next*10);
                                        if(transit.hyDecile!==decile){
                                          transit.hyDecile=decile;
                                          console.info('Route progress',decile*10);
                                        }
                                        """)
                                    .replace("function fadeSceneFrame() {", "function fadeSceneFrame() { if(window.hyFlight?.active)return;")
                                    .replace("if (arrivalReady && transit.arrival === undefined) transit.arrival = approachPose();", """
                                        if (arrivalReady && transit.arrival === undefined) transit.arrival = approachPose();
                                        // A late focus image can invalidate an earlier prepared atlas.
                                        // Recheck the stamp until touchdown, only during world flight.
                                        transit.hyEncoding=false;
                                        if (arrivalReady && transit.arrival && window.hyFlight?.inTransit) {
                                          const state=window.hyLocal?.(THREE,renderer,scene,camera,earth,asset,modelList.value,!cityRenderer,true);
                                          if(state==='pending'){
                                            if(transit.hyStarted==null)transit.hyStarted=now;
                                            transit.hyEncoding=now-transit.hyStarted<20000;
                                          }else transit.hyStarted=null;
                                        }
                                        """)
                                    .replace("const limit = arrivalReady ? 1 : .78;",
                                        "const limit = !arrivalReady ? .78 : transit.hyEncoding ? phase+.35*(1-phase) : 1;")
                                    .replace("new THREE.WebGLRenderer({ canvas,",
                                    "new THREE.WebGLRenderer({ canvas, alpha: true,");
                            if (!source.contains("function createSiteCaption()") && source.contains("function render(now) {")) {
                                source = source.replace("function render(now) {", """
                                        const updateSiteCaption = simulator ? createSiteCaption() : null;
                                        function render(now) {
                                          updateSiteCaption?.(launch, transit || paused?.transit);
                                        """);
                                return script(new java.io.SequenceInputStream(getAssets().open("site-caption.js"),
                                        new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8))));
                            }
                            return script(new ByteArrayInputStream(source.getBytes(StandardCharsets.UTF_8)));
                        }
                        if (!legacy) return null;
                        if ("/unesco/hy320-compat.js".equals(path)) {
                            return script(getAssets().open("chrome83-shims.js"));
                        }
                        if (request.isForMainFrame() && "/unesco/".equals(path)) {
                            // Load polyfills synchronously, before launch fetches and audio scheduling.
                            String html = readLive(request)
                                .replace("async function openingRaster(path, bytes) {", """
                                    async function openingRaster(path, bytes) {
                                      const local=new URL(path, document.baseURI);
                                      local.searchParams.set('hyLocalHome',revision);
                                      try {
                                        const response=await fetch(local,{cache:'no-store'});
                                        if(response.ok){
                                          const saved=await response.blob();
                                          if(saved.size===bytes)return saved;
                                        }
                                      }catch(e){}
                                      const blob=await originalRaster(path,bytes);
                                      if(blob.size===bytes)try{
                                        const reader=new FileReader();
                                        const encoded=await new Promise((resolve,reject)=>{
                                          reader.onload=()=>resolve(reader.result.split(',')[1]);
                                          reader.onerror=reject;
                                          reader.readAsDataURL(blob);
                                        });
                                        HomeRasters.save(local.pathname,revision,encoded);
                                      }catch(e){}
                                      return blob;
                                    }
                                    async function originalRaster(path, bytes) {
                                    """).replace("<head>", "<head>"
                                    + "<script src=\"/unesco/hy320-compat.js\"></script>"
                                    + "<script src=\"/unesco/hy-flight.js\"></script>"
                                    + "<style>#tour-startup,.simulator .layout,.simulator .viewer,"
                                    + ".simulator main,.simulator #scene{top:0;right:0;bottom:0;left:0}"
                                    + ".simulator .display-panel{max-height:calc(50vh - 52px)}"
                                    + ".simulator .front>.display-handle,.simulator .front>.display-panel{top:40px;bottom:auto}"
                                    + ".simulator .rear>.display-handle,.simulator .rear>.display-panel{bottom:8px;top:auto}"
                                    + ".simulator .port>.display-handle,.simulator .port>.display-panel{left:0;right:auto}"
                                    + ".simulator .port[open]>.display-handle{left:var(--panel-width)}"
                                    + ".simulator .ship-display.starboard>.display-handle,"
                                    + ".simulator .ship-display.starboard>.display-panel{left:auto;right:0}"
                                    + ".simulator .ship-display.starboard[open]>.display-handle{right:var(--panel-width)}"
                                    + "</style>");
                            return new WebResourceResponse("text/html", "UTF-8",
                                    new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
                        }
                        if ("/lcars/vendor/three.core.js".equals(path)) {
                            return script(getAssets().open("three.core.chrome83.js"));
                        }
                        if ("/unesco/nautilus/inspect/navigation-map.js".equals(path)) {
                            return script(getAssets().open("navigation-map.chrome83.js"));
                        }
                    } catch (IOException ignored) {
                        return null;
                    }
                    return null;
                }
            });
        } else {
            simulator.setWebViewClient(new WebViewClient());
        }
        if (nativeEarth) {
            FlightWorld terrain = new FlightWorld(getNoBackupFilesDir());
            simulator.addJavascriptInterface(terrain, "TourTiles");
            world = new WebSceneView(this, simulator, terrain);
            setContentView(world);
        } else setContentView(simulator);
        int site=getIntent().getIntExtra("site",0);
        boolean geology=(site==150||site==721)&&getIntent().getBooleanExtra("geology",false);
        boolean formations=geology && site==721 && getIntent().getBooleanExtra("formations",false);
        String route = site==483 ? "&landmark=el-castillo" :
                site>0 && site<10000 ? "&atlas="+site+(geology?"&cave=geology":"")+(formations?"&formations=1":"") : "&atlas=earth";
        String tour=getIntent().getStringExtra("tour");
        if (site==0 && tour!=null && tour.matches("[a-z-]{1,40}")) route="&tour="+tour;
        if (state == null || simulator.restoreState(state) == null)
            simulator.loadUrl(TOUR+route);
        simulator.requestFocus();
    }

    @Override protected void onPause() {
        simulator.onPause();
        if (world != null) world.pause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (world != null) world.resume();
        simulator.onResume();
    }

    private boolean online() {
        ConnectivityManager manager = getSystemService(ConnectivityManager.class);
        NetworkCapabilities capabilities = manager.getNetworkCapabilities(manager.getActiveNetwork());
        return capabilities != null && capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    // The WebView HTTP cache does not see the launch scripts intercepted for native rendering.
    private synchronized String readLive(WebResourceRequest request) throws IOException {
        String path = request.getUrl().getPath();
        String name = path.endsWith("/") ? "index.html" : request.getUrl().getLastPathSegment();
        AtomicFile saved = new AtomicFile(new File(getFilesDir(), "launch-" + name));
        if (!online() && saved.getBaseFile().isFile()) {
            return new String(saved.readFully(), StandardCharsets.UTF_8);
        }
        String source;
        try {
            source = fetchSource(request);
            boolean html = name.endsWith(".html");
            if (html ? !source.contains("tour-startup") : name.equals("tour.js") ? !source.contains("window.tourMusic") : !source.contains("import ")) {
                throw new IOException("Unexpected simulator response");
            }
        } catch (IOException failure) {
            if (!saved.getBaseFile().isFile()) throw failure;
            return new String(saved.readFully(), StandardCharsets.UTF_8);
        }
        FileOutputStream output = null;
        try {
            output = saved.startWrite();
            output.write(source.getBytes(StandardCharsets.UTF_8));
            saved.finishWrite(output);
        } catch (IOException failure) {
            if (output != null) saved.failWrite(output);
        }
        return source;
    }

    private static String fetchSource(WebResourceRequest request) throws IOException {
        URLConnection connection = new URL(request.getUrl().toString()).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(15000);
        try (InputStream live = connection.getInputStream()) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            while ((read = live.read(buffer)) != -1) bytes.write(buffer, 0, read);
            return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static WebResourceResponse script(InputStream stream) {
        return new WebResourceResponse("text/javascript", "UTF-8", stream);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        simulator.saveState(state);
        super.onSaveInstanceState(state);
    }
}
