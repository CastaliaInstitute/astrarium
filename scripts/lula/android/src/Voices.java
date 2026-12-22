package institute.castalia.lula.voices;

import android.app.Activity;
import android.os.*;
import android.speech.tts.*;
import android.view.*;
import android.widget.*;
import android.content.*;
import android.graphics.Color;
import android.media.MediaPlayer;
import org.json.*;
import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import java.nio.charset.StandardCharsets;

public class Voices extends Activity {
    final String[] roles = {"Finn","Aleia","Mimo","Narrator"};
    final int[] sample = new int[4];
    final float[] pitch={1.09f,1.15f,.97f,1f}, rate={.94f,.91f,.96f,.91f};
    final ArrayList<Voice> voices=new ArrayList<>();
    final Spinner[] pick=new Spinner[4];
    final ArrayList<View> controls=new ArrayList<>();
    final ExecutorService worker=Executors.newSingleThreadExecutor();
    final ConcurrentMap<String,CompletableFuture<Boolean>> pending=new ConcurrentHashMap<>();
    final Handler ui=new Handler(Looper.getMainLooper());
    volatile boolean stopped;
    TextToSpeech tts;
    TextView status;
    LinearLayout box;
    File folder;
    JSONArray lines;
    MediaPlayer audio;
    Button stop;
    SharedPreferences prefs;
    void message(String s){android.util.Log.i("LulaVoices",s);ui.post(()->status.setText(s));}
    TextView label(String s,int size){
        TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setPadding(12,6,12,6);
        t.setTextColor(Color.rgb(250,230,180));return t;
    }
    Button button(String s,Runnable action){
        Button b=new Button(this);b.setText(s);b.setAllCaps(false);
        b.setOnClickListener(v->action.run());return b;
    }
    LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setGravity(Gravity.CENTER_VERTICAL);box.addView(l);return l;}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        prefs=getPreferences(MODE_PRIVATE);
        ScrollView scroll=new ScrollView(this);box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(32,32,32,32);box.setBackgroundColor(0xff101e32);scroll.addView(box);setContentView(scroll);
        box.addView(label("Nautilus  /  Offline voices",24));
        status=label("Checking installed voices…",16);box.addView(status);
        LinearLayout top=row();
        top.addView(button("Voice settings",()->{try{startActivity(new Intent("com.android.settings.TTS_SETTINGS"));}catch(Exception e){message("Use Android Settings to install an offline English voice.");}}));
        top.addView(button("Reload voices",this::recreate));
        try(InputStream in=getAssets().open("lines.json")){
            byte[] bytes=new byte[in.available()];new DataInputStream(in).readFully(bytes);
            lines=new JSONArray(new String(bytes,StandardCharsets.UTF_8));
            for(int i=0;i<lines.length();i++){
                JSONArray line=lines.getJSONArray(i);
                int role=Arrays.asList(roles).indexOf(line.getString(3));
                if(sample[role]==0 && line.getString(4).length()>=18)sample[role]=i+1;
            }
            folder=new File(getExternalFilesDir(null),"clips");Files.createDirectories(folder.toPath());
        }catch(Exception e){message(e.toString());return;}
        tts=new TextToSpeech(this,code->ui.post(()->ready(code)));
    }
    void ready(int code){
        if(isDestroyed())return;
        if(code!=TextToSpeech.SUCCESS){message("No working speech engine. Install an offline English engine and reload.");return;}
        Set<Voice> available=tts.getVoices();
        if(available!=null)for(Voice v:available){
            Set<String> f=v.getFeatures();
            if(v.getLocale().getLanguage().equals("en")&&!v.isNetworkConnectionRequired()&&
               (f==null||!f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)))voices.add(v);
        }
        voices.sort(Comparator.comparingInt((Voice v)->v.getLocale().getCountry().equals("GB")?0:1)
            .thenComparingInt(v->-v.getQuality()).thenComparing(Voice::getName));
        int uk=0;ArrayList<String> names=new ArrayList<>();
        for(Voice v:voices){if(v.getLocale().getCountry().equals("GB"))uk++;names.add(v.getLocale()+"  ·  "+v.getName());}
        if(voices.isEmpty()){message("No local English voices found. Install English (United Kingdom) and reload.");return;}
        message(uk+" UK voices available. "+voices.size()+" local English voices in total.");
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener(){
            public void onStart(String id){}
            public void onDone(String id){finishLine(id,true);}
            public void onError(String id){finishLine(id,false);}
        });
        for(int i=0;i<4;i++){
            int id=i;LinearLayout l=row();
            TextView name=label(roles[i],17);name.setMinWidth(160);l.addView(name);
            Spinner s=pick[i]=new Spinner(this);
            s.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,names));
            int index=(i+1)%Math.max(1,uk>0?uk:voices.size()); String preferred="en-gb-x-"+new String[]{"gbb","gba","gbd","gbc"}[i]+"-local";for(int j=0;j<voices.size();j++)if(voices.get(j).getName().equals(preferred))index=j;
            for(int j=0;j<voices.size();j++)if(voices.get(j).getName().equals(prefs.getString(roles[i],"")))index=j;
            s.setSelection(index);l.addView(s,new LinearLayout.LayoutParams(0,-2,1));controls.add(s);
            Button play=button("Hear "+roles[i],()->run(id));l.addView(play);controls.add(play);
        }
        LinearLayout l=row();
        Button all=button("Generate episode dialogue",()->run(-1));controls.add(all);l.addView(all);
        stop=button("Stop",()->{stopped=true;tts.stop();for(CompletableFuture<Boolean> f:pending.values())f.complete(false);});
        stop.setEnabled(false);l.addView(stop);
        box.addView(label("Choose a voice for each role. Generating saves individual WAV files on this device. Unchanged lines are reused.",14));
        box.addView(label(folder.toString(),12));
    }
    void finishLine(String id,boolean ok){CompletableFuture<Boolean> f=pending.get(id);if(f!=null)f.complete(ok);}
    void busy(boolean b){
        for(View v:controls)v.setEnabled(!b);stop.setEnabled(b);
        if(b)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    void run(int preview){
        if(audio!=null){audio.release();audio=null;}
        Voice[] cast=new Voice[4];
        for(int i=0;i<4;i++){
            cast[i]=voices.get(pick[i].getSelectedItemPosition());
            prefs.edit().putString(roles[i],cast[i].getName()).apply();
        }
        busy(true);stopped=false;
        worker.execute(()->{
            try{
                if(preview>=0){
                    File clip=synth(sample[preview],cast,true);
                    ui.post(()->{try{
                        if(isDestroyed())return;
                        audio=new MediaPlayer();audio.setDataSource(clip.toString());audio.prepare();audio.start();
                        message(roles[preview]+"  ·  "+cast[preview].getName());
                    }catch(Exception e){message(e.toString());}});
                }else{
                    for(int i=1;i<=lines.length()&&!stopped;i++){
                        message("Saving "+i+" of "+lines.length());synth(i,cast,false);
                    }
                    message(stopped?"Stopped. Generate again to resume.":lines.length()+" dialogue files ready.");
                }
            }catch(Exception e){message(stopped?"Stopped.":e.toString());}
            finally{ui.post(()->{if(!isDestroyed())busy(false);});}
        });
    }
    File synth(int n,Voice[] cast,boolean preview)throws Exception{
        JSONArray line=lines.getJSONArray(n-1);
        int role=Arrays.asList(roles).indexOf(line.getString(3));
        Voice voice=cast[role];String words=line.getString(4);
        String id=String.format(Locale.ROOT,"%03d",n);
        File out=new File(preview?folder.getParentFile():folder,preview?"preview.wav":id+".wav");
        String signature=voice.getName()+"|"+pitch[role]+"|"+rate[role]+"|"+words;
        if(!preview&&out.length()>100&&signature.equals(prefs.getString(id,"")))return out;
        if(tts.setVoice(voice)!=TextToSpeech.SUCCESS||tts.getVoice()==null||
           !tts.getVoice().getName().equals(voice.getName())||tts.getVoice().isNetworkConnectionRequired())
            throw new IOException("Voice unavailable. Check installed data.");
        tts.setPitch(pitch[role]);tts.setSpeechRate(rate[role]);
        File tmp=new File(out.getParentFile(),id+".part.wav");tmp.delete();
        CompletableFuture<Boolean> future=new CompletableFuture<>();pending.put(id,future);
        try{
            if(stopped||tts.synthesizeToFile(words,new Bundle(),tmp,id)!=TextToSpeech.SUCCESS||
               !future.get(90,TimeUnit.SECONDS)||tmp.length()<=100)throw new IOException("Cannot render line "+id+" with "+voice.getName());
            Files.move(tmp.toPath(),out.toPath(),StandardCopyOption.REPLACE_EXISTING);
            if(!preview)prefs.edit().putString(id,signature).apply();return out;
        }finally{pending.remove(id);tmp.delete();}
    }
    @Override public void onDestroy(){
        stopped=true;worker.shutdownNow();if(tts!=null){tts.stop();tts.shutdown();}
        if(audio!=null)audio.release();super.onDestroy();
    }
}
