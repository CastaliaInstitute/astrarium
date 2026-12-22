package institute.castalia.astrarium.projector;

import android.content.Context;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Random;

/**
 * Streams the Reality View soundtrack from the WebView to the Astrarium
 * spatial audio receiver. The WebView sends interleaved float32 PCM
 * (8 channels, 48 kHz) over a local WebSocket (saucer-spatial.js); this
 * bridge repacketizes it as raw signed 16-bit RTP/UDP for the Pi, which
 * plays it out of its HDMI port as 7.1. Receiver setup:
 * scripts/astrarium_audio/pi-receiver-install.sh
 */
final class SpatialLink {

    private static final String TAG = "AstrariumSpatial";
    private static final int PORT = 8907;
    static final int RTP_PORT = 5004;
    private static final int CHANNELS = 8;
    private static final int SAMPLES = 240;              // one RTP packet, 5 ms
    private static final int FLOAT_FRAME = SAMPLES * CHANNELS * 4;
    private static final int FRAME = SAMPLES * CHANNELS * 2;
    private static final String GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

    /** Receiver host name; override with the "audioReceiver" preference. */
    static volatile String receiver = "pi4.local";

    private static volatile boolean running;
    private static volatile boolean streaming;
    private static volatile long lastData;
    private static volatile InetAddress address;
    private static volatile long lastResolve;

    private SpatialLink() {}

    static void start(Context context) {
        if (running) return;
        running = true;
        receiver = context.getSharedPreferences("projector", Context.MODE_PRIVATE)
                .getString("audioReceiver", receiver);
        new Thread(SpatialLink::listen, "astrarium-spatial").start();
        Log.i(TAG, "spatial link ready · receiver " + receiver + ":" + RTP_PORT);
    }

    static void stop() {
        running = false;
    }

    private static void listen() {
        try (ServerSocket server = new ServerSocket(PORT, 1, InetAddress.getLoopbackAddress())) {
            server.setSoTimeout(2000);
            while (running) {
                Socket socket;
                try {
                    socket = server.accept();
                } catch (SocketTimeoutException idle) {
                    continue;
                }
                try {
                    handle(socket);
                } catch (Exception e) {
                    Log.i(TAG, "spatial client dropped", e);
                }
            }
        } catch (Exception e) {
            if (running) Log.w(TAG, "spatial link closed", e);
        }
    }

    private static void handle(Socket socket) throws Exception {
        streaming = false;
        Log.i(TAG, "spatial client connected");
        try (Socket link = socket;
             DatagramSocket out = new DatagramSocket()) {
            link.setSoTimeout(5);
            InputStream in = link.getInputStream();
            OutputStream os = link.getOutputStream();
            String head = head(in);
            String key = field(head, "sec-websocket-key");
            if (key == null) return;
            byte[] accept = Base64.getEncoder().encode(
                MessageDigest.getInstance("SHA-1")
                    .digest((key + GUID).getBytes("UTF-8")));
            os.write(("HTTP/1.1 101 Switching Protocols\r\n"
                + "Upgrade: websocket\r\nConnection: Upgrade\r\n"
                + "Sec-WebSocket-Accept: " + new String(accept, "UTF-8") + "\r\n\r\n")
                .getBytes("UTF-8"));
            os.flush();
            int seq = 1;
            int ssrc = new Random().nextInt();
            long ts = 0;
            ByteArrayOutputStream stream = new ByteArrayOutputStream(FRAME * 4);
            while (running) {
                int first;
                try {
                    first = in.read();
                } catch (SocketTimeoutException idle) {
                    if (streaming) {
                        send(out, new byte[FLOAT_FRAME], seq, ts, ssrc);
                        seq = (seq + 1) & 0xFFFF;
                        ts += SAMPLES;
                    }
                    continue;
                }
                if (first < 0) break;
                int second = in.read();
                if (second < 0) break;
                int opcode = first & 0x0F;
                long length = second & 0x7F;
                if (length == 126) length = readShort(in);
                else if (length == 127) length = readLong(in);
                if (opcode == 8) break;                       // close
                byte[] mask = new byte[4];
                readN(in, mask);
                byte[] body = new byte[(int) length];
                readN(in, body);
                for (int i = 0; i < body.length; i++) body[i] ^= mask[i & 3];
                if (opcode == 9) {                            // ping -> pong
                    os.write(new byte[] {(byte) 0x8A, (byte) body.length});
                    os.write(body);
                    os.flush();
                    continue;
                }
                if (opcode != 2 || body.length == 0) continue; // binary frames only
                streaming = true;
                lastData = System.nanoTime();
                stream.write(body, 0, body.length - body.length % (CHANNELS * 4));
                while (stream.size() >= FLOAT_FRAME) {
                    byte[] all = stream.toByteArray();
                    byte[] floats = new byte[FLOAT_FRAME];
                    System.arraycopy(all, 0, floats, 0, FLOAT_FRAME);
                    stream.reset();
                    stream.write(all, FLOAT_FRAME, all.length - FLOAT_FRAME);
                    send(out, floats, seq, ts, ssrc);
                    seq = (seq + 1) & 0xFFFF;
                    ts += SAMPLES;
                }
            }
        }
        streaming = false;
        Log.i(TAG, "spatial client gone");
    }

    private static void send(DatagramSocket out, byte[] floats, int seq, long ts, int ssrc) {
        if (System.nanoTime() - lastData > 250_000_000L) return;   // paused source
        if (address == null || System.nanoTime() - lastResolve > 5_000_000_000L) {
            lastResolve = System.nanoTime();
            address = resolve();
            if (address == null) return;
        }
        try {
            byte[] datagram = new byte[12 + FRAME];
            datagram[0] = (byte) 0x80;
            datagram[1] = 96;                                      // dynamic PT
            datagram[2] = (byte) (seq >> 8);
            datagram[3] = (byte) seq;
            writeInt(datagram, 4, (int) ts);
            writeInt(datagram, 8, ssrc);
            for (int i = 0; i < CHANNELS * SAMPLES; i++) {
                int bits = (floats[4 * i] & 0xFF)
                    | (floats[4 * i + 1] & 0xFF) << 8
                    | (floats[4 * i + 2] & 0xFF) << 16
                    | (floats[4 * i + 3] & 0xFF) << 24;
                float value = Float.intBitsToFloat(bits);
                int sample = (int) (value * 32767f);
                if (sample > 32767) sample = 32767;
                else if (sample < -32767) sample = -32767;
                datagram[12 + 2 * i] = (byte) (sample >> 8);
                datagram[13 + 2 * i] = (byte) sample;
            }
            out.send(new DatagramPacket(datagram, datagram.length, address, RTP_PORT));
        } catch (IOException e) {
            Log.w(TAG, "rtp send failed", e);
        }
    }

    private static InetAddress resolve() {
        try {
            return InetAddress.getByName(receiver);
        } catch (UnknownHostException unreachable) {
            Log.i(TAG, "receiver unreachable · " + receiver);
            return null;
        }
    }

    private static String head(InputStream in) throws IOException {
        StringBuilder text = new StringBuilder();
        while (true) {
            int b = in.read();
            if (b < 0) throw new EOFException();
            text.append((char) b);
            if (text.length() >= 4 && text.substring(text.length() - 4).equals("\r\n\r\n")) break;
        }
        return text.toString();
    }

    private static String field(String head, String name) {
        for (String line : head.split("\r\n")) {
            int at = line.indexOf(':');
            if (at > 0 && name.equalsIgnoreCase(line.substring(0, at).trim()))
                return line.substring(at + 1).trim();
        }
        return null;
    }

    private static long readShort(InputStream in) throws IOException {
        byte[] body = new byte[2];
        readN(in, body);
        return ((body[0] & 0xFF) << 8) | (body[1] & 0xFF);
    }

    private static long readLong(InputStream in) throws IOException {
        byte[] body = new byte[8];
        readN(in, body);
        long length = 0;
        for (byte b : body) length = length << 8 | (b & 0xFF);
        return length;
    }

    private static void readN(InputStream in, byte[] body) throws IOException {
        int off = 0;
        while (off < body.length) {
            int got = in.read(body, off, body.length - off);
            if (got < 0) throw new EOFException();
            off += got;
        }
    }

    private static void writeInt(byte[] target, int at, int value) {
        target[at] = (byte) (value >> 24);
        target[at + 1] = (byte) (value >> 16);
        target[at + 2] = (byte) (value >> 8);
        target[at + 3] = (byte) value;
    }
}
