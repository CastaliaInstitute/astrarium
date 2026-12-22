package institute.castalia.astrarium.projector;

import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.UUID;

/** Kano Coding Wand notifications. GATT descriptor writes are serialized. */
final class KanoGatt {
    interface Listener { void event(String kind, byte[] bytes); }
    static UUID uuid(String prefix) {
        return UUID.fromString("64a7"+prefix+"-f691-4b93-a6f4-0968f5b648f8");
    }
    private static final UUID CCC=UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private final Context context;
    private final Handler main;
    private final Listener listener;
    private final ArrayDeque<BluetoothGattDescriptor> writes=new ArrayDeque<>();
    private BluetoothGatt current;
    private boolean ready;
    private final Runnable timeout=()->close();
    KanoGatt(Context context,Handler main,Listener listener) {
        this.context=context; this.main=main; this.listener=listener;
    }
    boolean active() { return current!=null; }
    void connect(BluetoothDevice device) {
        close();
        try {
            current=device.connectGatt(context,false,callback,BluetoothDevice.TRANSPORT_LE);
            main.postDelayed(timeout,15000);
        } catch(RuntimeException e) { close(); }
    }
    private final BluetoothGattCallback callback=new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(BluetoothGatt g,int status,int state) {
            main.post(()->{
                if(g!=current) return;
                if(status!=BluetoothGatt.GATT_SUCCESS || state==BluetoothGatt.STATE_DISCONNECTED) { close(); return; }
                if(state==BluetoothGatt.STATE_CONNECTED && !g.discoverServices()) close();
            });
        }
        @Override public void onServicesDiscovered(BluetoothGatt g,int status) {
            main.post(()->{
                if(g!=current) return;
                if(status!=BluetoothGatt.GATT_SUCCESS ||
                    !subscribe(g,"0011","0002") || !subscribe(g,"0012","000d")) { close(); return; }
                writeNext(g);
            });
        }
        @Override public void onDescriptorWrite(BluetoothGatt g,BluetoothGattDescriptor d,int status) {
            main.post(()->{
                if(g!=current) return;
                if(status!=BluetoothGatt.GATT_SUCCESS) { close(); return; }
                writeNext(g);
            });
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c) {
            byte[] value=c.getValue();
            if(value!=null) changed(g,c.getUuid(),value.clone());
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c,byte[] value) {
            changed(g,c.getUuid(),value.clone());
        }
    };
    private void changed(BluetoothGatt g,UUID id,byte[] value) {
        main.post(()->{
            if(g!=current || !ready) return;
            if(id.equals(uuid("0002"))) listener.event("quaternion",value);
            else if(id.equals(uuid("000d"))) listener.event("button",value);
        });
    }
    private boolean subscribe(BluetoothGatt g,String service,String characteristic) {
        BluetoothGattService s=g.getService(uuid(service));
        BluetoothGattCharacteristic c=s==null?null:s.getCharacteristic(uuid(characteristic));
        BluetoothGattDescriptor d=c==null?null:c.getDescriptor(CCC);
        if(d==null || !g.setCharacteristicNotification(c,true)) return false;
        writes.add(d);
        return true;
    }
    @SuppressWarnings("deprecation")
    private void writeNext(BluetoothGatt g) {
        BluetoothGattDescriptor d=writes.poll();
        if(d==null) {
            ready=true; main.removeCallbacks(timeout); listener.event("connected",new byte[0]); return;
        }
        boolean ok;
        if(Build.VERSION.SDK_INT>=33)
            ok=g.writeDescriptor(d,BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE)==android.bluetooth.BluetoothStatusCodes.SUCCESS;
        else {
            d.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
            ok=g.writeDescriptor(d);
        }
        if(!ok) close();
    }
    void close() {
        main.removeCallbacks(timeout);
        BluetoothGatt old=current; current=null; ready=false; writes.clear();
        if(old!=null) {
            try { old.disconnect(); } catch(RuntimeException ignored) {}
            try { old.close(); } catch(RuntimeException ignored) {}
            listener.event("disconnected",new byte[0]);
        }
    }
}
