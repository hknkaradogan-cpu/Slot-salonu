package com.slotsalonu.app;

import android.app.Activity;
import android.content.Intent;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;

import org.json.JSONObject;

/** Google ile giriş: Android hesap seçici açılır, seçilen hesabın kimlik belirteci (idToken) web istemcisine verilir; sunucu doğrular. */
public class GoogleBridge {
    static final int REQ = 9017;
    private final Activity activity;
    private final WebView web;

    GoogleBridge(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    @JavascriptInterface
    public boolean available() { return true; }

    /** webClientId: Google Cloud'daki "Web uygulaması" OAuth istemci kimliği (sunucuda yönetici panelinden ayarlanır). */
    @JavascriptInterface
    public void signIn(final String webClientId) {
        activity.runOnUiThread(() -> {
            try {
                GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                        .requestIdToken(webClientId).requestEmail().build();
                final GoogleSignInClient client = GoogleSignIn.getClient(activity, gso);
                // Önce çıkış yapılır: her seferinde "Bir hesap seçin" penceresi açılır
                client.signOut().addOnCompleteListener(t -> activity.startActivityForResult(client.getSignInIntent(), REQ));
            } catch (Exception e) {
                deliver(null, "exception", String.valueOf(e.getMessage()));
            }
        });
    }

    /** MainActivity.onActivityResult tarafından çağrılır; bu isteğe aitse true döner. */
    boolean handle(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ) return false;
        try {
            GoogleSignInAccount acc = GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException.class);
            String tok = acc.getIdToken();
            if (tok == null) deliver(null, "no_token", "Kimlik belirteci alınamadı");
            else deliver(tok, null, null);
        } catch (ApiException e) {
            deliver(null, String.valueOf(e.getStatusCode()), e.getMessage());
        } catch (Exception e) {
            deliver(null, "exception", String.valueOf(e.getMessage()));
        }
        return true;
    }

    private void deliver(String idToken, String code, String msg) {
        try {
            JSONObject o = new JSONObject();
            if (idToken != null) o.put("idToken", idToken);
            if (code != null) o.put("error", code);
            if (msg != null) o.put("message", msg);
            final String js = "window.__googleResult && window.__googleResult(" + o.toString() + ")";
            activity.runOnUiThread(() -> web.evaluateJavascript(js, null));
        } catch (Exception ignored) { }
    }
}
