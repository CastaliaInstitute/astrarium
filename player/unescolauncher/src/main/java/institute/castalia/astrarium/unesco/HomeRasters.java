package institute.castalia.astrarium.unesco;

import android.util.AtomicFile;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceResponse;
import java.io.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** One revision per source. Keep Home separate from the evictable WebView cache. */
final class HomeRasters {
    private final File root;
    HomeRasters(File root){this.root=root;}
    private static int slot(String path){
        return switch(path){
            case "/unesco/nautilus/inspect/driveway/dem.tif" -> 0;
            case "/unesco/nautilus/inspect/driveway/aerial.jpg" -> 1;
            case "/lcars/earth-landing/monument/woodland.png" -> 2;
            default -> -1;
        };
    }
    private static final String[] MIME={"image/tiff","image/jpeg","image/png"};
    private static final int LIMIT=8*1024*1024;
    private AtomicFile file(int i){return new AtomicFile(new File(root,"home-raster-"+i));}
    private static byte[] digest(byte[] data){
        try{return MessageDigest.getInstance("SHA-256").digest(data);}
        catch(NoSuchAlgorithmException impossible){throw new AssertionError(impossible);}
    }
    @JavascriptInterface public synchronized void save(String path,String revision,String encoded){
        if(path==null||revision==null||revision.length()>128||encoded==null||encoded.length()>LIMIT*4/3)return;
        int i=slot(path);
        if(i<0)return;
        AtomicFile target=file(i);
        FileOutputStream raw=null;
        try{
            byte[] bytes=Base64.decode(encoded,Base64.NO_WRAP);
            if(bytes.length==0)return;
            raw=target.startWrite();
            DataOutputStream out=new DataOutputStream(raw);
            out.writeUTF(revision);out.writeInt(bytes.length);out.write(digest(bytes));out.write(bytes);
            out.flush();target.finishWrite(raw);
            android.util.Log.i("TourExit","Saved launch raster "+i);
        }catch(IOException|IllegalArgumentException error){if(raw!=null)target.failWrite(raw);}
    }
    synchronized WebResourceResponse local(String path,String revision){
        int i=slot(path);
        if(i>=0)try(DataInputStream in=new DataInputStream(new BufferedInputStream(file(i).openRead()))){
            if(revision.equals(in.readUTF())){
                int size=in.readInt();
                if(size>0&&size<=LIMIT){
                    byte[] expected=new byte[32],bytes=new byte[size];
                    in.readFully(expected);in.readFully(bytes);
                    if(MessageDigest.isEqual(expected,digest(bytes))){
                        android.util.Log.i("TourExit","Local launch raster "+i);
                        return new WebResourceResponse(MIME[i],null,new ByteArrayInputStream(bytes));
                    }
                }
            }
        }catch(IOException ignored){}
        return new WebResourceResponse("text/plain","UTF-8",404,"Missing",null,new ByteArrayInputStream(new byte[0]));
    }
}
