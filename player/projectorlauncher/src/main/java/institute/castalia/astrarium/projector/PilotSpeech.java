package institute.castalia.astrarium.projector;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.speech.*;
import android.webkit.WebView;
import android.widget.Toast;
import android.widget.TextView;
import android.widget.FrameLayout;
import android.view.Gravity;
import android.view.ViewGroup;
import android.util.Log;
import org.json.JSONObject;

// One foreground command per physical button press. No WebView recording bridge.
final class PilotSpeech implements RecognitionListener {
    private final Activity activity;
    private final WebView web;
    private final Runnable done;
    private final String page;
    private SpeechRecognizer recognizer;
    private boolean closed;
    private TextView prompt;
    private void status(String text){
        if(closed)return;
        if(prompt==null){
            prompt=new TextView(activity);
            prompt.setTextSize(17);
            prompt.setPadding(28,14,28,14);
            prompt.setTextColor(0xffffcc75);
            prompt.setBackgroundColor(0xf0061525);
            prompt.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);
            FrameLayout.LayoutParams pos=new FrameLayout.LayoutParams(-2,-2,Gravity.TOP|Gravity.CENTER_HORIZONTAL);
            pos.topMargin=22;
            activity.addContentView(prompt,pos);
        }
        prompt.setText(text);
    }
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
            status("Starting microphone…");
            Log.i("PilotSpeech","Requested one voice command");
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
        if(prompt!=null && prompt.getParent() instanceof ViewGroup parent)parent.removeView(prompt);
        if(recognizer!=null){recognizer.cancel();recognizer.destroy();}
        done.run();
        if(message!=null)Toast.makeText(activity,message,Toast.LENGTH_SHORT).show();
    }
    public void onReadyForSpeech(Bundle params){
        status("Listening…   ·   Back to cancel");
        Log.i("PilotSpeech","Recognizer ready");
    }
    public void onResults(Bundle results){
        if(closed)return;
        var matches=results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if(matches==null || matches.isEmpty() || matches.get(0).trim().isEmpty()){finish("No command heard");return;}
        if(page==null || !page.equals(web.getUrl())){cancel();return;}
        String phrase=matches.get(0).trim();
        if(phrase.length()>140){finish("Please use a shorter command");return;}
        Log.i("PilotSpeech","Recognition result received");
        finish(null);
        web.evaluateJavascript("(()=>{const bar=document.getElementById('pilotBar'),input=document.getElementById('pilotText');"+
            "if(!bar?.onsubmit||!input)return false;const phrase="+JSONObject.quote(phrase)+";"+
            "const query=document.getElementById('atlasQuery');if(query && query===document.activeElement){"+
            "query.value=phrase;query.dispatchEvent(new Event('input',{bubbles:true}));return true;}input.value=phrase"+
            ";bar.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}));return true})()",
            ok->{if(!"true".equals(ok))Toast.makeText(activity,"Flight controls are still loading",Toast.LENGTH_SHORT).show();});
    }
    public void onError(int code){
        if(closed)return;
        Log.w("PilotSpeech","Recognition error "+code);
        finish(switch(code){
            case SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech heard. Hold OK to try again.";
            case SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech service offline. Check Wi-Fi.";
            case SpeechRecognizer.ERROR_AUDIO -> "Microphone unavailable. Check the remote connection.";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Allow microphone access in Android settings.";
            default -> "Android voice service unavailable ("+code+")";
        });
    }
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float rms){}
    public void onBufferReceived(byte[] data){}
    public void onEndOfSpeech(){status("Recognizing…");}
    public void onPartialResults(Bundle partial){}
    public void onEvent(int type,Bundle params){}
}
