package institute.castalia.lula.piper;
import android.app.Activity;
import android.os.Bundle;
import android.widget.*;
import android.view.WindowManager;
import android.media.MediaPlayer;
import java.io.*;
import java.nio.*;
import java.nio.file.*;
import java.util.*;
import org.json.*;
import ai.onnxruntime.*;

public class Piper extends Activity {
    volatile boolean cancel;
    TextView status;
    Button run;
    MediaPlayer audio;
    File dir;
    void report(String s) {
        android.util.Log.i("LulaPiper",s);
        runOnUiThread(()->status.setText(s));
    }
    public void onCreate(Bundle state) {
        super.onCreate(state);
        dir=new File(getExternalFilesDir(null),"piper");
        dir.mkdirs();
        LinearLayout box=new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(48,36,48,36);
        box.setBackgroundColor(0xff102033);
        status=new TextView(this);
        status.setTextSize(19);
        box.addView(status);
        report("Nautilus  /  British voices     •     Piper VCTK     •     Offline");
        run=new Button(this);
        run.setText("Generate episode dialogue");
        run.setOnClickListener(v->{
            if(audio!=null) audio.reset();
            run.setEnabled(false);
            cancel=false;
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            new Thread(this::generate).start();
        });
        box.addView(run);
        Button stop=new Button(this);
        stop.setText("Stop after current line");
        stop.setOnClickListener(v->cancel=true);
        box.addView(stop);
        LinearLayout row=new LinearLayout(this);
        box.addView(row);
        for(String name:new String[]{"Finn","Aleia","Mimo","Narrator"}){
            Button b=new Button(this);
            b.setText(name);
            row.addView(b);
            b.setOnClickListener(v->{
                try {
                    if(audio==null)audio=new MediaPlayer();
                    audio.reset();
                    audio.setDataSource(new File(getFilesDir(),name+".wav").getPath());
                    audio.prepare();
                    audio.start();
                } catch(Exception e){report("Generate the dialogue first to hear "+name);}
            });
        }
        setContentView(box);
    }
    public void onDestroy(){
        cancel=true;
        if(audio!=null)audio.release();
        super.onDestroy();
    }
    void generate(){
        try{
            report("Loading Piper…");
            String revision;
            try(Scanner reader=new Scanner(getAssets().open("revision.txt"),"UTF-8")){
                revision=reader.next();
            }
            android.content.SharedPreferences cache=getPreferences(MODE_PRIVATE);
            File model=new File(getFilesDir(),"vctk1.onnx");
            if(!revision.equals(cache.getString("revision","")) || !model.isFile()){
                try(InputStream in=getAssets().open("voice.onnx")){
                    Files.copy(in,model.toPath(),StandardCopyOption.REPLACE_EXISTING);
                }
                cache.edit().clear().putString("revision",revision).commit();
            }
            JSONArray lines;
            try(Scanner s=new Scanner(getAssets().open("script.json"),"UTF-8")){
                lines=new JSONArray(s.useDelimiter("\\A").next());
            }
            OrtEnvironment env=OrtEnvironment.getEnvironment();
            try(OrtSession.SessionOptions opts=new OrtSession.SessionOptions()){
                opts.setIntraOpNumThreads(2);
                opts.setMemoryPatternOptimization(false);
                opts.setCPUArenaAllocator(false);
                try(OrtSession session=env.createSession(model.getPath(),opts)){
                    Set<String> heard=new HashSet<>();
                    for(int i=0;i<lines.length()&&!cancel;i++){
                        JSONArray line=lines.getJSONArray(i);
                        String who=line.getString(1);
                        File wav=new File(dir,String.format(Locale.ROOT,"%03d.wav",line.getInt(0)));
                        report(who+"   "+(i+1)+" / "+lines.length());
                        if(wav.length()<100 || !revision.equals(cache.getString(wav.getName(),""))){
                            byte[] bytes=render(env,session,line);
                            File tmp=new File(dir,"partial");
                            Files.write(tmp.toPath(),bytes);
                            Files.move(tmp.toPath(),wav.toPath(),StandardCopyOption.REPLACE_EXISTING);
                            cache.edit().putString(wav.getName(),revision).apply();
                        }
                        if(heard.add(who)) Files.copy(wav.toPath(),new File(getFilesDir(),who+".wav").toPath(),StandardCopyOption.REPLACE_EXISTING);
                    }
                }
            }
            report(cancel?"Stopped. Generate again to resume.":"Ready • Choose a voice to listen");
        }catch(Exception e){android.util.Log.e("LulaPiper","Failed",e);report(e.toString());}
        finally{runOnUiThread(()->{run.setEnabled(true);getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);});}
    }
    byte[] render(OrtEnvironment env,OrtSession session,JSONArray line)throws Exception{
        int hz=line.getInt(3);
        JSONArray parts=line.getJSONArray(4);
        ByteArrayOutputStream pcm=new ByteArrayOutputStream();
        for(int i=0;i<parts.length();i++){
            JSONArray ids=parts.getJSONArray(i);
            long[] x=new long[ids.length()];
            for(int j=0;j<x.length;j++)x[j]=ids.getLong(j);
            try(OnnxTensor input=OnnxTensor.createTensor(env,new long[][]{x});
                OnnxTensor len=OnnxTensor.createTensor(env,new long[]{x.length});
                OnnxTensor scales=OnnxTensor.createTensor(env,new float[]{.333f,(float)line.optDouble(6,1),line.length()>6?.35f:.5f});
                OnnxTensor sid=OnnxTensor.createTensor(env,new long[]{line.getInt(2)})){
                Map<String,OnnxTensor> args=new HashMap<>();
                args.put("input",input);args.put("input_lengths",len);args.put("scales",scales);args.put("sid",sid);
                try(OrtSession.Result result=session.run(args)){
                    FloatBuffer buf=((OnnxTensor)result.get(0)).getFloatBuffer(); float[] samples=new float[buf.remaining()]; buf.get(samples);
                    int a=0,b=samples.length;
                    while(a<b&&Math.abs(samples[a])<.002)a++;
                    while(b>a&&Math.abs(samples[b-1])<.002)b--;
                    if(b-a<100)throw new IOException("No speech");
                    if(i>0)pcm.write(new byte[hz/10*2]);
                    for(int k=Math.max(0,a-350);k<Math.min(samples.length,b+550);k++){
                        int value=Math.round(Math.max(-1,Math.min(1,samples[k]))*32000);
                        pcm.write(value);pcm.write(value>>8);
                    }
                }
            }
        }
        int size=pcm.size();
        return ByteBuffer.allocate(44+size).order(ByteOrder.LITTLE_ENDIAN)
            .put("RIFF".getBytes()).putInt(36+size).put("WAVEfmt ".getBytes()).putInt(16)
            .putShort((short)1).putShort((short)1).putInt(hz).putInt(hz*2)
            .putShort((short)2).putShort((short)16).put("data".getBytes()).putInt(size)
            .put(pcm.toByteArray()).array();
    }
}
