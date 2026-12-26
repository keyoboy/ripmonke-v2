// Portions (c) Meta Platforms, Inc. and affiliates.
package io.github.keyoboy.ripmonke;

import com.meta.androidbrowserhelper.horizonpermissions.PermissionRequestExtraCommandHandler;


public class DelegationService extends
        com.meta.androidbrowserhelper.trusted.DelegationService {
    @Override
    public void onCreate() {
        super.onCreate();
        registerExtraCommandHandler(new PermissionRequestExtraCommandHandler()); // the microphone
    }
}

