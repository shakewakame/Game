package com.shakewakame.harinoana;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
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
}
