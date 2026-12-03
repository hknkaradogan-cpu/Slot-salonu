package com.slotsalonu.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;

/**
 * Uygulama içi güncelleme (Play Store dışı dağıtım için).
 * Web istemcisi sunucudan son sürümü öğrenir, kullanıcı onaylarsa burada APK indirilir ve
 * Android kurulum ekranı açılır. Tüm sürümler aynı imza anahtarıyla imzalandığı için güncelleme
 * mevcut uygulamanın üzerine kurulur; oyuncu verileri silinmez.
 *
 * JS: AndroidUpdate.versionCode(), AndroidUpdate.versionName(), AndroidUpdate.download(url)
 * Olaylar: window.__update(type, json)  type = progress | ready | error | permission
 */
public class UpdateBridge {
    private final Activity activity;
    private final WebView webView;
    private volatile boolean busy = false;

    public UpdateBridge(Activity activity, WebView webView) { this.activity = activity; this.webView = webView; }

    @JavascriptInterface
    public int versionCode() { return BuildConfig.VERSION_CODE; }

    @JavascriptInterface
    public String versionName() { return BuildConfig.VERSION_NAME; }

    @JavascriptInterface
    public boolean enabled() { return BuildConfig.SELF_UPDATE; }

    @JavascriptInterface
    public void download(final String apkUrl) {
        if (!BuildConfig.SELF_UPDATE || busy) return;
        if (!apkUrl.startsWith("https://")) { emit("error", "Güvenli olmayan güncelleme adresi."); return; }
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            emit("permission", "Güncellemeyi kurmak için bu uygulamaya \"bilinmeyen uygulamaları yükleme\" izni verin, sonra tekrar deneyin.");
            try {
                activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName())));
            } catch (Exception ignored) { }
            return;
        }
        busy = true;
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                File dir = new File(activity.getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("klasör");
                File[] old = dir.listFiles(); if (old != null) for (File f : old) f.delete(); // eski/yarım kalmış dosyalar kurulumu bozmasın
                File out = new File(dir, "SlotSalonu-update-" + System.currentTimeMillis() + ".apk");
                c = (HttpURLConnection) new URL(apkUrl).openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(30000);
                c.connect();
                if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
                long total = c.getContentLength(), done = 0; int last = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                    byte[] buf = new byte[64 * 1024]; int n;
                    while ((n = in.read(buf)) > 0) {
                        fo.write(buf, 0, n); done += n;
                        int pct = total > 0 ? (int) (done * 100 / total) : -1;
                        if (pct != last && pct % 5 == 0) { last = pct; emit("progress", String.valueOf(pct)); }
                    }
                }
                if (total > 0 && done != total) { out.delete(); throw new Exception("indirme yarım kaldı (" + done + "/" + total + ")"); }
                // Kurulumdan ÖNCE doğrula: aynı paket, aynı imza, daha yeni sürüm. Uymazsa Android'in
                // "paket çakışıyor" hatası yerine anlaşılır bir mesaj gösterilir ve hiçbir şey kurulmaz.
                String bad = check(out);
                if (bad != null) { out.delete(); emit("error", bad); return; }
                emit("ready", "");
                activity.runOnUiThread(() -> install(out));
            } catch (Exception e) {
                emit("error", "Güncelleme indirilemedi: " + e.getMessage());
            } finally {
                if (c != null) c.disconnect();
                busy = false;
            }
        }).start();
    }

    @SuppressWarnings("deprecation")
    private Set<String> certs(PackageInfo pi) throws Exception {
        Set<String> out = new HashSet<>();
        Signature[] sigs = null;
        if (Build.VERSION.SDK_INT >= 28 && pi.signingInfo != null) {
            sigs = pi.signingInfo.hasMultipleSigners() ? pi.signingInfo.getApkContentsSigners() : pi.signingInfo.getSigningCertificateHistory();
        }
        if (sigs == null) sigs = pi.signatures;
        if (sigs == null) return out;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (Signature g : sigs) {
            byte[] d = md.digest(g.toByteArray()); StringBuilder b = new StringBuilder();
            for (byte x : d) b.append(String.format("%02x", x));
            out.add(b.toString());
        }
        return out;
    }

    @SuppressWarnings("deprecation")
    private String check(File apk) {
        try {
            PackageManager pm = activity.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo nu = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
            if (nu == null) return "İndirilen güncelleme dosyası bozuk. Lütfen tekrar deneyin.";
            if (!activity.getPackageName().equals(nu.packageName)) return "Güncelleme bu uygulamaya ait değil; kurulmadı.";
            PackageInfo cur = pm.getPackageInfo(activity.getPackageName(), flags);
            long nv = Build.VERSION.SDK_INT >= 28 ? nu.getLongVersionCode() : nu.versionCode;
            long cv = Build.VERSION.SDK_INT >= 28 ? cur.getLongVersionCode() : cur.versionCode;
            if (nv <= cv) return "Bu sürüm zaten yüklü.";
            Set<String> a = certs(cur), b = certs(nu);
            if (a.isEmpty() || b.isEmpty()) return null; // imza okunamadıysa kararı Android kurucusu verir
            for (String x : b) if (a.contains(x)) return null;
            return "Telefondaki sürüm farklı bir anahtarla imzalanmış (test sürümü). Bu güncelleme üzerine kurulamaz: uygulamayı bir kez kaldırıp resmi sürümü kurun, sonraki güncellemeler otomatik olur. Hesabınız ve jetonlarınız sunucuda korunur.";
        } catch (Exception e) {
            return null;
        }
    }

    private void install(File apk) {
        try {
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", apk);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(i);
        } catch (Exception e) {
            emit("error", "Kurulum ekranı açılamadı: " + e.getMessage());
        }
    }

    private void emit(String type, String msg) {
        try {
            String js = "window.__update && window.__update(" + JSONObject.quote(type) + "," + JSONObject.quote(msg) + ")";
            webView.post(() -> webView.evaluateJavascript(js, null));
        } catch (Exception ignored) { }
    }
}
