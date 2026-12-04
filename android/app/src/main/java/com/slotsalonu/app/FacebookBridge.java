package com.slotsalonu.app;

import android.app.Activity;
import android.content.Intent;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.facebook.AccessToken;
import com.facebook.CallbackManager;
import com.facebook.FacebookCallback;
import com.facebook.FacebookException;
import com.facebook.FacebookSdk;
import com.facebook.login.LoginManager;
import com.facebook.login.LoginResult;

import org.json.JSONObject;

import java.util.Arrays;

/** Facebook ile giriş: Facebook SDK erişim belirteci verir, sunucu Graph API ile doğrular. Uygulama kimliği sunucudan (yönetici paneli) gelir. */
public class FacebookBridge {
    private final Activity activity;
    private final WebView web;
    private final CallbackManager callbacks = CallbackManager.Factory.create();
    private boolean registered = false;

    FacebookBridge(Activity activity, WebView web) { this.activity = activity; this.web = web; }

    @JavascriptInterface
    public boolean available() { return true; }

    @JavascriptInterface
    public void signIn(final String appId, final String clientToken) {
        activity.runOnUiThread(() -> {
            try {
                FacebookSdk.setApplicationId(appId);
                if (clientToken != null && !clientToken.isEmpty()) FacebookSdk.setClientToken(clientToken);
                FacebookSdk.sdkInitialize(activity.getApplicationContext());
                if (!registered) {
                    registered = true;
                    LoginManager.getInstance().registerCallback(callbacks, new FacebookCallback<LoginResult>() {
                        @Override public void onSuccess(LoginResult r) { AccessToken t = r.getAccessToken(); deliver(t.getToken(), null, null); }
                        @Override public void onCancel() { deliver(null, "cancel", null); }
                        @Override public void onError(FacebookException e) { deliver(null, "error", String.valueOf(e.getMessage())); }
                    });
                }
                LoginManager.getInstance().logOut();
                LoginManager.getInstance().logInWithReadPermissions(activity, Arrays.asList("public_profile", "email"));
            } catch (Exception e) {
                deliver(null, "exception", String.valueOf(e.getMessage()));
            }
        });
    }

    boolean handle(int requestCode, int resultCode, Intent data) {
        try { return callbacks.onActivityResult(requestCode, resultCode, data); } catch (Exception e) { return false; }
    }

    private void deliver(String token, String code, String msg) {
        try {
            JSONObject o = new JSONObject();
            if (token != null) o.put("accessToken", token);
            if (code != null) o.put("error", code);
            if (msg != null) o.put("message", msg);
            final String js = "window.__facebookResult && window.__facebookResult(" + o.toString() + ")";
            activity.runOnUiThread(() -> web.evaluateJavascript(js, null));
        } catch (Exception ignored) { }
    }
}
