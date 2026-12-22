package institute.castalia.astrarium.projector;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.BluetoothLeScanner;
import android.content.pm.PackageManager;
import android.media.midi.MidiDevice;
import android.media.midi.MidiDeviceInfo;
import android.media.midi.MidiManager;
import android.media.midi.MidiOutputPort;
import android.media.midi.MidiReceiver;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Owns one Android MIDI connection per BLE peripheral for the lifetime of the activity. */
final class BleMidiHub {
    static final int PERMISSION = 43;
    private static final ParcelUuid SERVICE = new ParcelUuid(UUID.fromString("03b80e5a-ede8-4b33-a751-6ce34ec4c700"));
    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<String,BluetoothDevice> found = new java.util.LinkedHashMap<>();
    private final Map<String,Connection> connected = new HashMap<>();
    private final Map<String,Object> opening = new HashMap<>();
    private BluetoothLeScanner scanner;
    private AlertDialog dialog;
    private LinearLayout rows;
    private TextView status;
    private Button trigger;
    private boolean closed;
    private final Set<String> wands=new HashSet<>();
    private final Map<String,String> names=new HashMap<>();
    private String wandAddress;
    private final KanoGatt kano;
    private final MidiManager manager;
    private final MidiManager.DeviceCallback devices=new MidiManager.DeviceCallback() {
        @Override public void onDeviceRemoved(MidiDeviceInfo info) {
            for(String address:new ArrayList<>(connected.keySet())) {
                Connection connection=connected.get(address);
                if(connection!=null && connection.device.getInfo().getId()==info.getId()) disconnect(address);
            }
        }
    };
    private static final class Connection {
        final MidiDevice device;
        final MidiOutputPort port;
        Connection(MidiDevice device, MidiOutputPort port) { this.device=device; this.port=port; }
        void close() {
            try { port.close(); } catch (Exception ignored) {}
            try { device.close(); } catch (Exception ignored) {}
        }
    }
    BleMidiHub(Activity activity, WebView web) {
        this.activity=activity; this.web=web;
        kano=new KanoGatt(activity,main,(kind,bytes)->{
            if(kind.equals("disconnected")) wandAddress=null;
            if(!closed && trustedPage()) {
                int[] unsigned=new int[bytes.length];
                for(int i=0;i<bytes.length;i++) unsigned[i]=bytes[i]&255;
                web.evaluateJavascript("window.dispatchEvent(new CustomEvent('astrarium-kano',{detail:{kind:"
                    +JSONObject.quote(kind)+",bytes:"+java.util.Arrays.toString(unsigned)+"}}))",null);
            }
            updateTrigger(); render();
        });
        manager=activity.getSystemService(MidiManager.class);
        if(manager!=null) manager.registerDeviceCallback(devices,main);
    }
    void attach(Button button) {
        trigger=button;
        button.setText("BLE MIDI");
        button.setOnClickListener(v->show());
    }
    private boolean permitted() {
        if(Build.VERSION.SDK_INT>=31)
            return activity.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN)==PackageManager.PERMISSION_GRANTED
                && activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)==PackageManager.PERMISSION_GRANTED;
        return activity.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED;
    }
    void open() {
        if(dialog==null || !dialog.isShowing()) show();
    }
    private void show() {
        if(!permitted()) {
            String[] permissions=Build.VERSION.SDK_INT>=31
                ?new String[]{Manifest.permission.BLUETOOTH_SCAN,Manifest.permission.BLUETOOTH_CONNECT}
                :new String[]{Manifest.permission.ACCESS_FINE_LOCATION};
            activity.requestPermissions(permissions,PERMISSION);
            return;
        }
        BluetoothManager bluetooth=activity.getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter=bluetooth==null?null:bluetooth.getAdapter();
        if(adapter==null || !adapter.isEnabled()) {
            new AlertDialog.Builder(activity).setMessage("Turn on Bluetooth to connect MIDI instruments.")
                .setPositiveButton("OK",null).show();
            return;
        }
        LinearLayout content=new LinearLayout(activity);
        content.setOrientation(LinearLayout.VERTICAL);
        int pad=(int)(16*activity.getResources().getDisplayMetrics().density);
        content.setPadding(pad,pad,pad,pad);
        status=new TextView(activity);
        content.addView(status);
        ScrollView scroll=new ScrollView(activity);
        rows=new LinearLayout(activity);
        rows.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(rows);
        content.addView(scroll);
        dialog=new AlertDialog.Builder(activity).setTitle("Bluetooth MIDI instruments")
            .setView(content).setPositiveButton("Done",null)
            .setNeutralButton("Scan again",(d,w)->main.post(this::show)).create();
        dialog.setOnDismissListener(d->{ stopScan(); rows=null; status=null; dialog=null; });
        dialog.show();
        for(BluetoothDevice device:adapter.getBondedDevices()) {
            if(device.getBluetoothClass()!=null) {
                // Only advertise devices already discovered by this app or connected.
                if(found.containsKey(device.getAddress()) || connected.containsKey(device.getAddress()))
                    found.put(device.getAddress(),device);
            }
        }
        render();
        startScan(adapter);
    }
    void permissionResult() { if(permitted() && !closed) show(); }
    private final ScanCallback callback=new ScanCallback() {
        @Override public void onScanResult(int type,ScanResult result) {
            main.post(()->{
                if(scanner==null || closed) return;
                BluetoothDevice d=result.getDevice();
                String address=d.getAddress();
                android.bluetooth.le.ScanRecord record=result.getScanRecord();
                String name=record==null?null:record.getDeviceName();
                List<ParcelUuid> services=record==null?null:record.getServiceUuids();
                boolean isWand=(name!=null && name.startsWith("Kano-Wand"))
                    || (services!=null && services.contains(new ParcelUuid(KanoGatt.uuid("0011"))));
                if(!isWand && (services==null || !services.contains(SERVICE))) return;
                boolean changed=!found.containsKey(address) || (name!=null && !name.equals(names.get(address)));
                found.put(address,d);
                if(name!=null) names.put(address,name);
                if((name!=null && name.startsWith("Kano-Wand"))
                        || (record!=null && record.getServiceUuids()!=null &&
                            record.getServiceUuids().contains(new ParcelUuid(KanoGatt.uuid("0011")))))
                    changed=wands.add(address) || changed;
                if(changed) render();
            });
        }
        @Override public void onScanFailed(int code) {
            main.post(()->{scanner=null; if(status!=null) status.setText("Scan failed ("+code+"). Check Bluetooth and try again.");});
        }
    };
    private final Runnable scanEnd=()->{stopScan(); render();};
    private void startScan(BluetoothAdapter adapter) {
        try {
            scanner=adapter.getBluetoothLeScanner();
            if(scanner==null) { if(status!=null) status.setText("BLE scanning unavailable."); return; }
            scanner.startScan(null,
                new android.bluetooth.le.ScanSettings.Builder().setScanMode(android.bluetooth.le.ScanSettings.SCAN_MODE_LOW_LATENCY).build(),callback);
            main.postDelayed(scanEnd,12000);
            render();
        } catch(RuntimeException e) { scanner=null; if(status!=null) status.setText("Could not start BLE scan."); }
    }
    private void stopScan() {
        main.removeCallbacks(scanEnd);
        if(scanner!=null) {
            try { scanner.stopScan(callback); } catch(RuntimeException ignored) {}
            scanner=null;
        }
    }
    private void render() {
        if(rows==null) return;
        rows.removeAllViews();
        status.setText((scanner!=null?"Scanning for BLE MIDI…":"Select instruments to connect.")
            +"\n"+connected.size()+" MIDI connected"+(kano.active()?" · wand connected":""));
        Set<String> addresses=new java.util.LinkedHashSet<>(found.keySet());
        addresses.addAll(connected.keySet());
        for(String address:addresses) {
            BluetoothDevice d=found.get(address);
            String name=names.get(address);
            if(name==null && d!=null) name=d.getName();
            Button b=new Button(activity);
            if(wands.contains(address) || (name!=null && name.startsWith("Kano-Wand"))) {
                boolean live=address.equals(wandAddress) && kano.active();
                b.setText((live?"Disconnect wand · ":"Connect wand · ")+(name==null?address:name));
                b.setOnClickListener(v->{
                    if(live) kano.close();
                    else if(d!=null) {
                        kano.close();
                        wandAddress=address;
                        kano.connect(d);
                    }
                    updateTrigger(); render();
                });
                rows.addView(b);
                continue;
            }
            boolean live=connected.containsKey(address), pending=opening.containsKey(address);
            String role=activity.getSharedPreferences("bleRoles",0).getString(address,"");
            b.setText((live?"Disconnect · ":pending?"Connecting · ":"Connect · ")
                +(role.isEmpty()?"":role+" · ")+(name==null?address:name));
            b.setEnabled(!pending);
            b.setOnClickListener(v->{if(live) disconnect(address); else connect(address,d);});
            LinearLayout row=new LinearLayout(activity);
            row.addView(b,new LinearLayout.LayoutParams(0,-2,1));
            Button assign=new Button(activity);
            assign.setText("Role");
            assign.setOnClickListener(v->assignRole(address));
            row.addView(assign);
            rows.addView(row);
        }
    }
    private void assignRole(String address) {
        String[] roles={"Guitar","Keyboard","Wind","Drum pad","Unassigned"};
        new AlertDialog.Builder(activity).setTitle("Instrument role").setItems(roles,(dialog,index)->{
            activity.getSharedPreferences("bleRoles",0).edit()
                .putString(address,index==4?"":roles[index]).apply();
            render();
        }).show();
    }
    private void connect(String address,BluetoothDevice device) {
        if(device==null || opening.containsKey(address) || connected.containsKey(address)) return;
        if(manager==null) { if(status!=null) status.setText("Android MIDI is unavailable on this device."); return; }
        Object token=new Object();
        opening.put(address,token);
        render();
        try {
            manager.openBluetoothDevice(device,(midi)->{
                if(closed || opening.get(address)!=token) {
                    if(midi!=null) try { midi.close(); } catch(Exception ignored) {}
                    return;
                }
                opening.remove(address);
                if(midi!=null) {
                    MidiOutputPort port=null;
                    for(MidiDeviceInfo.PortInfo info:midi.getInfo().getPorts()) {
                        if(info.getType()==MidiDeviceInfo.PortInfo.TYPE_OUTPUT) {
                            port=midi.openOutputPort(info.getPortNumber());
                            if(port!=null) break;
                        }
                    }
                    if(port!=null) {
                        final MidiOutputPort owned=port;
                        connected.put(address,new Connection(midi,port));
                        port.connect(new MidiReceiver() {
                            final MidiStream stream=new MidiStream((bytes)->{
                                main.post(()->{
                                    Connection current=connected.get(address);
                                    if(!closed && current!=null && current.port==owned && trustedPage()) {
                                        String role=activity.getSharedPreferences("bleRoles",0).getString(address,"");
                                        String script="(()=>{const e=new CustomEvent('astrarium-midi',{detail:"
                                            +java.util.Arrays.toString(bytes)+"});Object.defineProperties(e,{source:{value:"
                                            +JSONObject.quote("BLE:"+address)+"},role:{value:"+JSONObject.quote(role)
                                            +"}});window.dispatchEvent(e)})()";
                                        web.evaluateJavascript(script,null);
                                    }
                                });
                            });
                            @Override public void onSend(byte[] data,int offset,int count,long timestamp) {
                                stream.accept(data,offset,count);
                            }
                        });
                    } else try { midi.close(); } catch(Exception ignored) {}
                }
                updateTrigger();
                render();
                if(!connected.containsKey(address) && status!=null)
                    status.setText("Could not open MIDI input. Check the instrument and retry.");
            },main);
        } catch(RuntimeException e) {
            opening.remove(address);
            render();
            if(status!=null) status.setText("Could not connect to instrument.");
        }
    }
    private boolean trustedPage() {
        String url=web.getUrl();
        return url!=null && (url.startsWith("https://astrarium.castalia.institute/lcars/")
            || url.startsWith("https://appassets.androidplatform.net/"));
    }
    private void updateTrigger() {
        int count=connected.size()+(kano.active()?1:0);
        if(trigger!=null) trigger.setText(count==0?"BLE MIDI":"BLE MIDI · "+count);
    }
    private void disconnect(String address) {
        opening.remove(address);
        Connection c=connected.remove(address);
        if(c!=null) {
            c.close();
            if(trustedPage()) web.evaluateJavascript("window.dispatchEvent(new CustomEvent('astrarium-midi-disconnect',{detail:"
                +JSONObject.quote("BLE:"+address)+"}))",null);
        }
        updateTrigger(); render();
    }
    void close() {
        closed=true;
        kano.close();
        if(manager!=null) manager.unregisterDeviceCallback(devices);
        if(dialog!=null) dialog.dismiss();
        stopScan();
        opening.clear();
        for(Connection c:connected.values()) c.close();
        connected.clear();
        main.removeCallbacksAndMessages(null);
    }
}
