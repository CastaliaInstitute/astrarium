package institute.castalia.safari;

import android.content.Context;
import android.util.Log;
import android.webkit.WebResourceResponse;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HashMap;
import java.util.Map;

final class TourCache {
    private static final String ROOT = "https://castaliainstitute.github.io/isla-nublar/";
    private final File folder;
    private final Map<String, Entry> files = new HashMap<>();

    private static final class Entry {
        final int size;
        final String hash;
        Entry(String[] row) {
            size = Integer.parseInt(row[1]);
            hash = row[2];
        }
    }

    private static TourCache instance;

    static synchronized TourCache shared(Context context) {
        if (instance == null) instance = new TourCache(context.getApplicationContext());
        return instance;
    }

    private TourCache(Context context) {
        folder = new File(context.getCacheDir(), "wildlife");
        if (!folder.isDirectory() && !folder.mkdirs()) return;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                context.getAssets().open("tour-files.tsv"), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String[] row = line.split("\t");
                files.put(ROOT + row[0], new Entry(row));
            }
        } catch (IOException error) {
            Log.w("SafariCache", "Manifest unavailable", error);
            return;
        }
        java.util.Set<String> current = new java.util.HashSet<>();
        for (Entry entry : files.values()) current.add(entry.hash);
        File[] stored = folder.listFiles();
        if (stored != null) {
            for (File file : stored) {
                if (!current.contains(file.getName())) file.delete();
            }
        }
    }

    WebResourceResponse get(String url) {
        String key = url.equals(ROOT + "map/?embed=1") ? ROOT + "map/index.html" : url;
        Entry entry = files.get(key);
        if (entry == null) return null;
        synchronized (entry) {
            File file = new File(folder, entry.hash);
            try {
                if (file.length() != entry.size) {
                    if (folder.getUsableSpace() < entry.size + 256L * 1024 * 1024) return null;
                    download(key, entry, file);
                } else {
                    Log.d("SafariCache", "Hit " + key.substring(ROOT.length()));
                }
                String type = mime(key);
                String encoding = type.startsWith("text/") || type.endsWith("json") ? "UTF-8" : null;
                return new WebResourceResponse(type, encoding, new FileInputStream(file));
            } catch (IOException error) {
                Log.w("SafariCache", "Using WebView fallback for " + key, error);
                return null;
            }
        }
    }

    private static String mime(String path) {
        if (path.endsWith(".glb")) return "model/gltf-binary";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".jpg")) return "image/jpeg";
        return "application/octet-stream";
    }

    private void download(String url, Entry entry, File destination) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(6000);
        connection.setReadTimeout(12000);
        connection.setInstanceFollowRedirects(false);
        File partial = File.createTempFile("load-", ".part", folder);
        try {
            if (connection.getResponseCode() != 200) throw new IOException("Unexpected HTTP response");
            // Match the Git blob ID of the asset shipped with this tour version.
            MessageDigest digest = MessageDigest.getInstance("SHA-1");
            digest.update(("blob " + entry.size + "\0").getBytes(StandardCharsets.US_ASCII));
            int total = 0;
            try (InputStream input = connection.getInputStream();
                 OutputStream output = new BufferedOutputStream(new FileOutputStream(partial))) {
                byte[] buffer = new byte[32768];
                int n;
                while ((n = input.read(buffer)) != -1) {
                    total += n;
                    if (total > entry.size) throw new IOException("Unexpected file size");
                    digest.update(buffer, 0, n);
                    output.write(buffer, 0, n);
                }
            }
            StringBuilder hash = new StringBuilder();
            for (byte value : digest.digest()) {
                hash.append(Character.forDigit((value & 255) >> 4, 16));
                hash.append(Character.forDigit(value & 15, 16));
            }
            if (total != entry.size || !entry.hash.contentEquals(hash))
                throw new IOException("Asset version mismatch");
            if (!partial.renameTo(destination)) throw new IOException("Could not save asset");
        } catch (NoSuchAlgorithmException error) {
            throw new IOException(error);
        } finally {
            connection.disconnect();
            partial.delete();
        }
    }
}
