package app.yearn.couples;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Updates from inside the app. A public repository holds the newest APK and a small file that describes it
 * (docs/OPERATIONS.md, "Releasing the Android app"). When that version is newer than this one, the app offers it. Update
 * downloads the APK, checks it against the file, and hands it to Android, which only accepts it if it is signed with
 * Yearn's own key.
 *
 * What is going on is one JSON object, `view`, that the web side reads (src/lib/update.ts).
 */
final class AppUpdate {

    private static final String FEED = BuildConfig.UPDATES_URL + "android.json";
    /** Opening the app looks again at most this often. */
    private static final long EVERY = 3 * 60 * 60_000L;
    /** How long "Update" is remembered while someone is in Android's settings, or while Android replaces the app. */
    private static final long REMEMBER = 10 * 60_000L;

    private static AppUpdate shared;

    static synchronized AppUpdate of(Context context) {
        if (shared == null) shared = new AppUpdate(context.getApplicationContext());
        return shared;
    }

    private record Latest(long code, String name, String apk, long size, String sha256) {}

    private static final class Cancelled extends IOException {}

    private final Context app;
    private final SharedPreferences kept;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());

    private String state = "idle";
    private String problem;
    private Latest latest;
    private long done;
    private long checkedAt;
    private boolean asking;
    private volatile boolean cancelled;
    private Runnable listener = () -> {};

    private AppUpdate(Context app) {
        this.app = app;
        kept = app.getSharedPreferences("update", Context.MODE_PRIVATE);
    }

    synchronized void listen(Runnable listener) {
        this.listener = listener;
    }

    synchronized JSONObject view() throws JSONException {
        JSONObject view = new JSONObject();
        view.put("state", state);
        view.put("version", BuildConfig.VERSION_NAME);
        if (isNewer()) view.put("latest", new JSONObject().put("version", latest.name).put("size", latest.size));
        if (state.equals("downloading")) view.put("done", done);
        if (problem != null) view.put("problem", problem);
        view.put("allowed", app.getPackageManager().canRequestPackageInstalls());
        return view;
    }

    private boolean isNewer() {
        return latest != null && latest.code > BuildConfig.VERSION_CODE;
    }

    private boolean isBusy() {
        return state.equals("checking") || state.equals("downloading") || state.equals("installing");
    }

    private synchronized void set(String state, String problem) {
        this.state = state;
        this.problem = problem;
        listener.run();
    }

    /** The app is in view again: carry on with an update that was waiting for permission, or look for one. */
    synchronized void resume() {
        if (state.equals("installing") && asking) {
            // Back from Android's question. If the answer was yes the app is about to be replaced. If the question was
            // left without an answer, Android never says so, and Update has to work again.
            main.postDelayed(() -> {
                synchronized (this) {
                    if (state.equals("installing") && asking) set("idle", null);
                }
            }, 10_000);
        }
        check(false);
    }

    /** `byHand` looks now, and says so when it could not. */
    synchronized void check(boolean byHand) {
        boolean wanted = recently("wanted") && app.getPackageManager().canRequestPackageInstalls();
        if (isBusy()) return;
        if (!byHand && !wanted && checkedAt > 0 && System.currentTimeMillis() - checkedAt < EVERY) return;
        set("checking", null);
        worker.execute(() -> {
            try {
                Latest found = read();
                synchronized (this) {
                    latest = found;
                    checkedAt = System.currentTimeMillis();
                }
                set("idle", null);
                if (wanted) install();
            } catch (Exception e) {
                set(byHand ? "failed" : "idle", byHand ? "check" : null);
            }
        });
    }

    /** Android lets an app install updates only after its person allows it once, in Android's own settings. */
    void askToBeAllowed(Context activity) {
        activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName())));
        remember("wanted");
    }

    synchronized void install() {
        if (!isNewer() || isBusy() || !app.getPackageManager().canRequestPackageInstalls()) return;
        kept.edit().remove("wanted").apply();
        Latest next = latest;
        cancelled = false;
        asking = false;
        done = 0;
        set("downloading", null);
        worker.execute(() -> {
            File file = new File(app.getCacheDir(), "update.apk");
            try {
                download(next, file);
                set("installing", null);
                handOver(file);
            } catch (Cancelled e) {
                set("idle", null);
            } catch (Exception e) {
                boolean full = app.getCacheDir().getUsableSpace() < next.size * 2;
                set("failed", full ? "space" : state.equals("installing") ? "install" : "download");
            } finally {
                file.delete();
            }
        });
    }

    void cancel() {
        cancelled = true;
    }

    private static HttpURLConnection open(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(30_000);
        connection.setUseCaches(false);
        int status = connection.getResponseCode();
        if (status != 200) {
            connection.disconnect();
            throw new IOException("HTTP " + status);
        }
        return connection;
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        for (int n; (n = in.read(buffer)) >= 0; ) out.write(buffer, 0, n);
    }

    private static Latest read() throws IOException, JSONException {
        HttpURLConnection connection = open(FEED);
        try (InputStream in = connection.getInputStream()) {
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            copy(in, text);
            JSONObject o = new JSONObject(text.toString("UTF-8"));
            String apk = o.getString("apk");
            if (!apk.matches("[\\w.-]+\\.apk")) throw new JSONException("apk");
            return new Latest(o.getLong("versionCode"), o.getString("versionName"), apk, o.getLong("size"), o.getString("sha256"));
        } finally {
            connection.disconnect();
        }
    }

    private void download(Latest next, File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        HttpURLConnection connection = open(BuildConfig.UPDATES_URL + next.apk);
        try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            long told = 0;
            for (int n; (n = in.read(buffer)) >= 0; ) {
                if (cancelled) throw new Cancelled();
                out.write(buffer, 0, n);
                digest.update(buffer, 0, n);
                synchronized (this) {
                    done += n;
                    if (done > next.size) throw new IOException("size");
                    if (done - told > next.size / 50) {
                        told = done;
                        listener.run();
                    }
                }
            }
        } finally {
            connection.disconnect();
        }
        if (cancelled) throw new Cancelled();
        StringBuilder sum = new StringBuilder();
        for (byte b : digest.digest()) sum.append(String.format("%02x", b));
        if (!sum.toString().equalsIgnoreCase(next.sha256)) throw new IOException("checksum");
    }

    private void handOver(File file) throws IOException {
        PackageInstaller installer = app.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo old : installer.getMySessions()) {
            try {
                installer.abandonSession(old.getSessionId());
            } catch (RuntimeException e) {
                // It ended by itself in the meantime.
            }
        }
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(app.getPackageName());
        params.setSize(file.length());
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(file); OutputStream out = session.openWrite("yearn.apk", 0, file.length())) {
                copy(in, out);
                session.fsync(out);
            }
            // Android fills in the answer, so it has to be able to change this intent.
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            remember("installing");
            session.commit(PendingIntent.getBroadcast(app, id, new Intent(app, UpdateReceiver.class), flags).getIntentSender());
        }
    }

    /** Android's answer. When an update succeeds the app has been replaced by then, so that never arrives here. */
    @SuppressWarnings("deprecation")
    synchronized void answer(Intent intent) {
        switch (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            case PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                asking = true;
                try {
                    app.startActivity(((Intent) intent.getParcelableExtra(Intent.EXTRA_INTENT)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (RuntimeException e) {
                    set("failed", "install");
                }
            }
            case PackageInstaller.STATUS_SUCCESS -> set("idle", null);
            // "Cancel" in Android's question, which is not a failure. The offer stays.
            case PackageInstaller.STATUS_FAILURE_ABORTED -> {
                if (state.equals("installing")) set("idle", null);
            }
            case PackageInstaller.STATUS_FAILURE_STORAGE -> set("failed", "space");
            default -> set("failed", "install");
        }
    }

    /** True once, right after an update that was started in the app. */
    boolean wasStartedHere() {
        boolean here = recently("installing");
        kept.edit().remove("installing").apply();
        return here;
    }

    private void remember(String what) {
        // Written at once: Android may close the app right after.
        kept.edit().putLong(what, System.currentTimeMillis()).commit();
    }

    private boolean recently(String what) {
        long passed = System.currentTimeMillis() - kept.getLong(what, 0);
        return passed >= 0 && passed < REMEMBER;
    }
}
