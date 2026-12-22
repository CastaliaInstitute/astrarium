package institute.castalia.lula.probe;
import java.io.*;
import java.util.*;
import java.nio.*;
import java.nio.file.*;
import ai.onnxruntime.*;
public class Probe extends android.app.Activity {
 public void onCreate(android.os.Bundle b){
  super.onCreate(b);
  new Thread(()->{
   for(String k:new String[]{"encoder","durations","prominence","predictor","acoustic"}){
    try{test(k);}catch(Throwable e){android.util.Log.e("XVTest",k,e);}
   }
   android.util.Log.i("XVTest","done");
  }).start();
 }
 void test(String k)throws Exception{
  OrtEnvironment env=OrtEnvironment.getEnvironment();
  File model=new File(getCacheDir(),k+".onnx");
  try(InputStream in=getAssets().open(k+".onnx")){Files.copy(in,model.toPath(),StandardCopyOption.REPLACE_EXISTING);}
  Map<String,OnnxTensor> inputs=new HashMap<>();
  try(DataInputStream in=new DataInputStream(getAssets().open(k+".bin"));OrtSession.SessionOptions opts=new OrtSession.SessionOptions()){
   opts.setIntraOpNumThreads(2);
   for(int n=in.readInt();n>0;n--){
    byte[] name=new byte[in.readInt()];in.readFully(name);
    long[] shape=new long[in.readInt()];for(int j=0;j<shape.length;j++)shape[j]=in.readInt();
    int type=in.readInt();byte[] data=new byte[in.readInt()];in.readFully(data);
    ByteBuffer buf=ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
    inputs.put(new String(name),type==4?OnnxTensor.createTensor(env,buf.asFloatBuffer(),shape):type==8?OnnxTensor.createTensor(env,buf.asLongBuffer(),shape):OnnxTensor.createTensor(env,buf.asIntBuffer(),shape));
   }
   try(OrtSession session=env.createSession(model.getPath(),opts)){
    long t=System.nanoTime();
    try(OrtSession.Result result=session.run(inputs)){
     FloatBuffer samples=((OnnxTensor)result.get(0)).getFloatBuffer();
     android.util.Log.i("XVTest",k+" count="+samples.remaining()+" ms="+(System.nanoTime()-t)/1000000);
     if(k.equals("acoustic")){
      ByteBuffer raw=ByteBuffer.allocate(samples.remaining()*4).order(ByteOrder.LITTLE_ENDIAN);
      raw.asFloatBuffer().put(samples);
      Files.write(new File(getFilesDir(),"audio.raw").toPath(),raw.array());
     }
    }
   }
  }finally{for(OnnxTensor val:inputs.values())val.close();}
 }
}
