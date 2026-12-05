package com.athar.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/** Checks the app list every few hours, even when Athar is closed, and sends notifications. */
public class AtharWorker extends Worker {

    private static final String CHANNEL = "athar_updates";

    public AtharWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    public static void schedule(Context ctx) {
        Constraints cons = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(AtharWorker.class, 15, TimeUnit.MINUTES)
            .setConstraints(cons)
            .build();
        // UPDATE: phones that had an older schedule switch to this one (15 min = Android minimum)
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("athar_check", ExistingPeriodicWorkPolicy.UPDATE, req);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();
        SharedPreferences sp = ctx.getSharedPreferences("athar", Context.MODE_PRIVATE);
        if (!sp.getBoolean("enabled", true)) return Result.success();
        String url = sp.getString("url", "");
        if (url == null || !url.startsWith("https://")) return Result.success();
        try {
            JSONObject cat = new JSONObject(fresh(url));
            JSONArray apps = cat.optJSONArray("apps");
            if (apps == null) return Result.success();

            JSONArray seenArr = new JSONArray(sp.getString("seen", "[]"));
            HashSet<String> seen = new HashSet<>();
            for (int i = 0; i < seenArr.length(); i++) seen.add(seenArr.optString(i));
            boolean first = seenArr.length() == 0;
            JSONObject told = new JSONObject(sp.getString("told", "{}"));
            String title = sp.getString("title", "Athar");
            PackageManager pm = ctx.getPackageManager();

            List<String> fresh = new ArrayList<>();
            int nid = 2000;
            for (int i = 0; i < apps.length(); i++) {
                JSONObject a = apps.optJSONObject(i);
                if (a == null) continue;
                String id = a.optString("id", "");
                String name = a.optString("name", id);
                String pkg = a.optString("package", "");
                long vc = Math.max(a.optLong("versionCode", 0), latestTag(repoOf(a.optString("apk", ""))));
                if (id.isEmpty()) continue;
                if (!seen.contains(id)) {
                    if (!first) fresh.add(name);
                    seen.add(id);
                }
                if (!pkg.isEmpty()) {
                    try {
                        PackageInfo pi = pm.getPackageInfo(pkg, 0);
                        long iv = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
                        if (iv < vc && told.optLong(id, 0) < vc) {
                            told.put(id, vc);
                            notify(ctx, nid + (id.hashCode() & 0xfff), title, sp.getString("tUpd", "Update available: {name}").replace("{name}", name));
                        }
                    } catch (PackageManager.NameNotFoundException ignored) {
                        // not installed: no update notification
                    }
                }
            }
            if (fresh.size() == 1) {
                notify(ctx, 1001, title, sp.getString("tNew", "New app: {name}").replace("{name}", fresh.get(0)));
            } else if (fresh.size() > 1) {
                notify(ctx, 1001, title, sp.getString("tNews", "{n} new apps").replace("{n}", String.valueOf(fresh.size())) + ": " + android.text.TextUtils.join(", ", fresh));
            }

            JSONObject store = cat.optJSONObject("store");
            if (store != null) {
                long svc = Math.max(store.optLong("versionCode", 0), latestTag(repoOf(store.optString("apk", ""))));
                PackageInfo me = pm.getPackageInfo(ctx.getPackageName(), 0);
                long mine = Build.VERSION.SDK_INT >= 28 ? me.getLongVersionCode() : me.versionCode;
                if (svc > mine && told.optLong("__store", 0) < svc) {
                    told.put("__store", svc);
                    notify(ctx, 1002, title, sp.getString("tStore", "New version of Athar"));
                }
            }

            JSONArray seenOut = new JSONArray();
            for (String s : seen) seenOut.put(s);
            sp.edit().putString("seen", seenOut.toString()).putString("told", told.toString()).apply();
        } catch (Exception ignored) {
            // try again at the next check
        }
        return Result.success();
    }

    /** "owner/repo" from a GitHub download link, or null. */
    static String repoOf(String apk) {
        if (apk == null) return null;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("^https://github\\.com/([A-Za-z0-9._-]+/[A-Za-z0-9._-]+)/releases/").matcher(apk);
        return m.find() ? m.group(1) : null;
    }

    /** Newest build number published on GitHub for "owner/repo" (tag v<number>), read directly, or 0. */
    static long latestTag(String repo) {
        if (repo == null || !repo.matches("[A-Za-z0-9._-]+/[A-Za-z0-9._-]+")) return 0;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("https://github.com/" + repo + "/releases/latest").openConnection();
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("HEAD");
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setRequestProperty("User-Agent", "Athar");
            c.getResponseCode();
            String loc = c.getHeaderField("Location");
            if (loc == null) return 0;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("/tag/v(\\d+)/?$").matcher(loc);
            return m.find() ? Long.parseLong(m.group(1)) : 0;
        } catch (Exception e) {
            return 0;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** The list, read from GitHub's always-fresh address first (the raw address can serve an old copy). */
    private static String fresh(String rawUrl) throws Exception {
        java.util.regex.Matcher m = java.util.regex.Pattern
            .compile("^https://raw\\.githubusercontent\\.com/([^/]+)/([^/]+)/([^/]+)/(.+)$").matcher(rawUrl);
        if (m.find()) {
            try {
                return get("https://api.github.com/repos/" + m.group(1) + "/" + m.group(2) + "/contents/" + m.group(4) + "?ref=" + m.group(3),
                    "application/vnd.github.raw+json");
            } catch (Exception ignored) {
                // fall back to the raw address
            }
        }
        return get(rawUrl + "?t=" + System.currentTimeMillis(), null);
    }

    private static String get(String address, String accept) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        if (accept != null) c.setRequestProperty("Accept", accept);
        c.setConnectTimeout(20000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent", "Athar");
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) sb.append(line).append('\n');
            r.close();
            return sb.toString();
        } finally {
            c.disconnect();
        }
    }

    private static void notify(Context ctx, int id, String title, String text) {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
                    nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Athar", NotificationManager.IMPORTANCE_HIGH));
                }
            }
            Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            PendingIntent pi = null;
            if (open != null) {
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                pi = PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            }
            NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(0xFF2A9D7A)
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH);
            if (pi != null) b.setContentIntent(pi);
            NotificationManagerCompat.from(ctx).notify(id, b.build());
        } catch (SecurityException ignored) {
            // notifications not allowed by the user
        }
    }
}
