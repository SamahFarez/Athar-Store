package com.athar.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "Athar")
public class AtharPlugin extends Plugin {

    @Override
    public void load() {
        try {
            AtharWorker.schedule(getContext());
        } catch (Exception ignored) {
        }
    }

    /** Has the user allowed Athar to install apps? */
    @PluginMethod
    public void canInstall(PluginCall call) {
        boolean ok = Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
        JSObject r = new JSObject();
        r.put("granted", ok);
        call.resolve(r);
    }

    /** Opens the "Install unknown apps" switch for Athar (asked only once). */
    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent i;
            if (Build.VERSION.SDK_INT >= 26) {
                i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            } else {
                i = new Intent(Settings.ACTION_SECURITY_SETTINGS);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** Which of these packages are installed, and with which versionCode. */
    @PluginMethod
    public void getInstalled(PluginCall call) {
        JSObject out = new JSObject();
        PackageManager pm = getContext().getPackageManager();
        JSArray pkgs = call.getArray("packages");
        if (pkgs != null) {
            for (int k = 0; k < pkgs.length(); k++) {
                String p = pkgs.optString(k, "");
                if (p.isEmpty()) continue;
                try {
                    PackageInfo pi = pm.getPackageInfo(p, 0);
                    long vc = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
                    out.put(p, vc);
                } catch (PackageManager.NameNotFoundException ignored) {
                    // not installed
                }
            }
        }
        JSObject r = new JSObject();
        r.put("apps", out);
        call.resolve(r);
    }

    /** Downloads the APK inside Athar, then opens Android's installer. */
    @PluginMethod
    public void install(final PluginCall call) {
        final String url = call.getString("url", "");
        final String name = call.getString("name", "app");
        if (url == null || !url.startsWith("https://")) {
            call.reject("bad url");
            return;
        }
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                File dir = new File(getContext().getCacheDir(), "apks");
                if (!dir.exists()) dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                File out = new File(dir, name.replaceAll("[^a-zA-Z0-9._-]", "_") + ".apk");

                URL u = new URL(url);
                int redirects = 0;
                while (true) {
                    c = (HttpURLConnection) u.openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("User-Agent", "Athar");
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400 && redirects < 8) {
                        String loc = c.getHeaderField("Location");
                        c.disconnect();
                        if (loc == null) throw new Exception("redirect without location");
                        u = new URL(u, loc);
                        redirects++;
                        continue;
                    }
                    if (code != 200) throw new Exception("HTTP " + code);
                    break;
                }

                int total = c.getContentLength();
                InputStream in = c.getInputStream();
                FileOutputStream fo = new FileOutputStream(out);
                byte[] buf = new byte[65536];
                long done = 0;
                int n;
                int last = -1;
                while ((n = in.read(buf)) != -1) {
                    fo.write(buf, 0, n);
                    done += n;
                    if (total > 0) {
                        int pct = (int) (done * 100 / total);
                        if (pct != last) {
                            last = pct;
                            JSObject ev = new JSObject();
                            ev.put("pct", pct);
                            notifyListeners("progress", ev);
                        }
                    }
                }
                fo.close();
                in.close();

                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    /** Opens an installed app. */
    @PluginMethod
    public void open(PluginCall call) {
        String p = call.getString("package", "");
        Intent i = getContext().getPackageManager().getLaunchIntentForPackage(p);
        if (i == null) {
            call.reject("not installed");
            return;
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** Asks Android to uninstall an app (Android shows its own confirmation). */
    @PluginMethod
    public void uninstall(PluginCall call) {
        try {
            String p = call.getString("package", "");
            Intent i = new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + p));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** Newest build number of each GitHub repo ("owner/repo"), read directly from GitHub. */
    @PluginMethod
    public void latestTags(final PluginCall call) {
        final JSArray repos = call.getArray("repos");
        new Thread(() -> {
            // all apps at the same time (up to 8 together) instead of one after the other
            java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(8);
            java.util.List<String> names = new java.util.ArrayList<>();
            java.util.List<java.util.concurrent.Future<Long>> jobs = new java.util.ArrayList<>();
            if (repos != null) {
                for (int i = 0; i < repos.length(); i++) {
                    final String r = repos.optString(i, "");
                    if (r.isEmpty()) continue;
                    names.add(r);
                    jobs.add(pool.submit(() -> AtharWorker.latestTag(r)));
                }
            }
            JSObject tags = new JSObject();
            for (int i = 0; i < jobs.size(); i++) {
                try {
                    long v = jobs.get(i).get(12, java.util.concurrent.TimeUnit.SECONDS);
                    if (v > 0) tags.put(names.get(i), v);
                } catch (Exception ignored) {
                }
            }
            pool.shutdownNow();
            JSObject out = new JSObject();
            out.put("tags", tags);
            call.resolve(out);
        }).start();
    }

    /** Phone maker and whether Athar may run in the background without battery limits. */
    @PluginMethod
    public void background(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = true;
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                ok = pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
            }
        } catch (Exception ignored) {
        }
        r.put("battery", ok);
        r.put("maker", String.valueOf(Build.MANUFACTURER).toLowerCase());
        call.resolve(r);
    }

    /** Asks Android to let Athar run without battery limits (one system dialog). */
    @PluginMethod
    public void askBattery(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                Intent i = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e2) {
                call.reject(String.valueOf(e2.getMessage()));
            }
        }
    }

    /** Opens the "Autostart" screen on Xiaomi / Poco / Redmi and similar phones (or the app's settings). */
    @PluginMethod
    public void openAutostart(PluginCall call) {
        String[][] screens = {
            {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
            {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
            {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
            {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
            {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"},
            {"com.asus.mobilemanager", "com.asus.mobilemanager.MainActivity"}
        };
        for (String[] s : screens) {
            try {
                Intent i = new Intent();
                i.setComponent(new android.content.ComponentName(s[0], s[1]));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
                return;
            } catch (Exception ignored) {
            }
        }
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** What the background check already announced (so Athar doesn't announce it twice). */
    @PluginMethod
    public void getState(PluginCall call) {
        SharedPreferences sp = getContext().getSharedPreferences("athar", Context.MODE_PRIVATE);
        JSObject r = new JSObject();
        try {
            r.put("seen", new JSArray(sp.getString("seen", "[]")));
            r.put("told", new JSObject(sp.getString("told", "{}")));
        } catch (Exception e) {
            r.put("seen", new JSArray());
            r.put("told", new JSObject());
        }
        call.resolve(r);
    }

    /** Settings for the background check (list address, texts, what was already seen). */
    @PluginMethod
    public void sync(PluginCall call) {
        SharedPreferences.Editor ed = getContext().getSharedPreferences("athar", Context.MODE_PRIVATE).edit();
        ed.putString("url", call.getString("url", ""));
        Boolean en = call.getBoolean("enabled", true);
        ed.putBoolean("enabled", en == null || en);
        ed.putString("title", call.getString("title", "Athar"));
        ed.putString("tNew", call.getString("tNew", "New app: {name}"));
        ed.putString("tNews", call.getString("tNews", "{n} new apps"));
        ed.putString("tUpd", call.getString("tUpd", "Update available: {name}"));
        ed.putString("tStore", call.getString("tStore", "New version of Athar"));
        SharedPreferences sp = getContext().getSharedPreferences("athar", Context.MODE_PRIVATE);
        try {
            java.util.LinkedHashSet<String> all = new java.util.LinkedHashSet<>();
            org.json.JSONArray oldSeen = new org.json.JSONArray(sp.getString("seen", "[]"));
            for (int i = 0; i < oldSeen.length(); i++) all.add(oldSeen.optString(i));
            JSArray seen = call.getArray("seen");
            if (seen != null) for (int i = 0; i < seen.length(); i++) all.add(seen.optString(i));
            org.json.JSONArray seenOut = new org.json.JSONArray();
            for (String s : all) if (!s.isEmpty()) seenOut.put(s);
            ed.putString("seen", seenOut.toString());

            org.json.JSONObject told = new org.json.JSONObject(sp.getString("told", "{}"));
            JSObject inTold = call.getObject("told");
            if (inTold != null) {
                java.util.Iterator<String> keys = inTold.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    told.put(k, Math.max(told.optLong(k, 0), inTold.optLong(k, 0)));
                }
            }
            ed.putString("told", told.toString());
        } catch (Exception ignored) {
        }
        ed.apply();
        call.resolve();
    }
}
