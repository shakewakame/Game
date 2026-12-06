package com.shakewakame.harinoana;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.games.PlayGamesSdk;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlayGamesPlugin.class);
        super.onCreate(savedInstanceState);
        // Play Games is initialised only when the build has a real Games project ID (GAMES_APP_ID)
        if (PlayGamesPlugin.configured(this)) PlayGamesSdk.initialize(this);
    }
}
