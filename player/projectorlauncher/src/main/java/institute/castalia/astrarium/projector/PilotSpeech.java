package institute.castalia.astrarium.projector;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.speech.*;
import android.webkit.WebView;
import android.widget.Toast;
import org.json.JSONObject;

// One foreground command per physical button press. No WebView recording bridge.
final class PilotSpeech implements RecognitionListener {
    private final Activity activity;
    private final WebView web;
    private final Runnable done;
    private final String page;
    private SpeechRecognizer recognizer;
    private boolean closed;
    PilotSpeech(Activity owner,WebView viewer,Runnable finish){
        activity=owner;web=viewer;done=finish;page=viewer.getUrl();
    }
    void start(){
        try{
            if(!SpeechRecognizer.isRecognitionAvailable(activity)){finish("Speech service unavailable");return;}
            recognizer=SpeechRecognizer.createSpeechRecognizer(activity);
            recognizer.setRecognitionListener(this);
            Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS,1);
            recognizer.startListening(intent);
            web.postDelayed(timeout,15000);
        }catch(RuntimeException e){finish("Could not start voice control");}
    }
    private final Runnable timeout=()->finish("Voice command timed out");
    void cancel(){finish(null);}
    private void finish(String message){
        if(closed)return;
        closed=true;
        web.removeCallbacks(timeout);
        if(recognizer!=null){recognizer.cancel();recognizer.destroy();}
        done.run();
        if(message!=null)Toast.makeText(activity,message,Toast.LENGTH_SHORT).show();
    }
    public void onReadyForSpeech(Bundle params){
        if(!closed)Toast.makeText(activity,"Listening for a flight command…",Toast.LENGTH_SHORT).show();
    }
    public void onResults(Bundle results){
        if(closed)return;
        var matches=results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if(matches==null || matches.isEmpty() || matches.get(0).trim().isEmpty()){finish("No command heard");return;}
        if(page==null || !page.equals(web.getUrl())){cancel();return;}
        String phrase=matches.get(0).trim();
        if(phrase.length()>140){finish("Please use a shorter command");return;}
        finish(null);
        web.evaluateJavascript("(()=>{const bar=document.getElementById('pilotBar'),input=document.getElementById('pilotText');"+
            "if(!bar?.onsubmit||!input)return false;input.value="+JSONObject.quote(phrase)+
            ";bar.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));return true})()",
            ok->{if(!"true".equals(ok))Toast.makeText(activity,"Flight controls are still loading",Toast.LENGTH_SHORT).show();});
    }
    public void onError(int code){finish(code==SpeechRecognizer.ERROR_NO_MATCH?"No command heard":"Voice control unavailable ("+code+")");}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float rms){}
    public void onBufferReceived(byte[] data){}
    public void onEndOfSpeech(){}
    public void onPartialResults(Bundle partial){}
    public void onEvent(int type,Bundle params){}
}
