package com.shakewakame.harinoana;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import java.security.MessageDigest;
import com.google.android.gms.common.GoogleApiAvailability;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.games.AuthenticationResult;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.tasks.Task;

/** Minimal bridge to Google Play Games Services v2: sign-in state, submit a score, open a leaderboard. */
@CapacitorPlugin(name = "PlayGames")
public class PlayGamesPlugin extends Plugin {
    private static final int RC_LEADERBOARD = 9004;

    static boolean configured(Context ctx) {
        return !ctx.getString(R.string.game_services_project_id).isEmpty();
    }

    private boolean ready(PluginCall call) {
        if (configured(getContext())) return true;
        call.reject("Play Games is not configured in this build");
        return false;
    }

    private void answer(PluginCall call, Task<AuthenticationResult> task) {
        task.addOnCompleteListener(t -> {
            JSObject r = new JSObject();
            r.put("authenticated", t.isSuccessful() && t.getResult() != null && t.getResult().isAuthenticated());
            Exception e = t.getException();
            if (e != null) {
                r.put("signInCode", e instanceof ApiException ? ((ApiException) e).getStatusCode() : -1);
                r.put("signInError", e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
            }
            call.resolve(r);
        });
    }

    @PluginMethod
    public void isAvailable(PluginCall call) {
        JSObject r = new JSObject();
        r.put("available", configured(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void isAuthenticated(PluginCall call) {
        if (!ready(call)) return;
        answer(call, PlayGames.getGamesSignInClient(getActivity()).isAuthenticated());
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        if (!ready(call)) return;
        answer(call, PlayGames.getGamesSignInClient(getActivity()).signIn());
    }

    /** After a failed sign-in, ask for the current player to get Google's status code (e.g. 10 = config mismatch). */
    @PluginMethod
    public void diagnose(PluginCall call) {
        if (!ready(call)) return;
        PlayGames.getPlayersClient(getActivity()).getCurrentPlayer().addOnCompleteListener(t -> {
            JSObject r = new JSObject();
            if (t.isSuccessful()) { r.put("ok", true); call.resolve(r); return; }
            Exception e = t.getException();
            r.put("ok", false);
            r.put("code", e instanceof ApiException ? ((ApiException) e).getStatusCode() : -1);
            r.put("message", e != null && e.getMessage() != null ? e.getMessage() : "");
            addAppInfo(r);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void submitScore(PluginCall call) {
        if (!ready(call)) return;
        String id = call.getString("leaderboardId");
        Integer score = call.getInt("score");
        if (id == null || score == null) { call.reject("leaderboardId and score are required"); return; }
        PlayGames.getLeaderboardsClient(getActivity()).submitScore(id, score.longValue());
        call.resolve();
    }

    @PluginMethod
    public void showLeaderboard(PluginCall call) {
        if (!ready(call)) return;
        String id = call.getString("leaderboardId");
        if (id == null) { call.reject("leaderboardId is required"); return; }
        PlayGames.getLeaderboardsClient(getActivity()).getLeaderboardIntent(id)
            .addOnSuccessListener(intent -> { getActivity().startActivityForResult(intent, RC_LEADERBOARD); call.resolve(); })
            .addOnFailureListener(e -> call.reject(e.getMessage() != null ? e.getMessage() : "could not open leaderboard"));
    }

    /** What Google sees from this install: package, signing SHA-1, Games app ID, installer, Play services state. */
    private void addAppInfo(JSObject r) {
        Context ctx = getContext();
        String pkg = ctx.getPackageName();
        r.put("pkg", pkg);
        r.put("appId", ctx.getString(R.string.game_services_project_id));
        try {
            PackageManager pm = ctx.getPackageManager();
            Signature[] sigs;
            if (Build.VERSION.SDK_INT >= 28) {
                PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                sigs = pi.signingInfo.hasMultipleSigners() ? pi.signingInfo.getApkContentsSigners() : pi.signingInfo.getSigningCertificateHistory();
            } else {
                sigs = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures;
            }
            StringBuilder all = new StringBuilder();
            for (Signature sg : sigs) {
                byte[] d = MessageDigest.getInstance("SHA-1").digest(sg.toByteArray());
                StringBuilder h = new StringBuilder();
                for (byte b : d) { if (h.length() > 0) h.append(':'); h.append(String.format("%02X", b)); }
                if (all.length() > 0) all.append(" / ");
                all.append(h);
            }
            r.put("sha1", all.toString());
            String inst = Build.VERSION.SDK_INT >= 30 ? pm.getInstallSourceInfo(pkg).getInstallingPackageName() : pm.getInstallerPackageName(pkg);
            r.put("installer", inst == null ? "unknown" : inst);
        } catch (Exception ex) {
            r.put("sha1", "error: " + ex.getMessage());
        }
        GoogleApiAvailability ga = GoogleApiAvailability.getInstance();
        r.put("gms", ga.isGooglePlayServicesAvailable(ctx));
        try { r.put("gmsVer", ctx.getPackageManager().getPackageInfo("com.google.android.gms", 0).versionName); } catch (Exception ex) { r.put("gmsVer", "?"); }
        try { r.put("gamesApp", ctx.getPackageManager().getPackageInfo("com.google.android.play.games", 0).versionName); } catch (Exception ex) { r.put("gamesApp", "none"); }
    }
}
