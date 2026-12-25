package com.stikkodrum.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;
import java.util.List;

/**
 * Google Play Billing Library 8.x Capacitor plugin for StikkoDrum's one-time Pro unlock.
 * Handles:
 *  - status({productId})  -> {pro, pending, price, title, ready}
 *  - buy({productId})     -> {pro, pending, cancelled}
 *  - restore({productId}) -> {pro, pending}
 *  - event "billingChange" -> {pro, pending}
 * Always acknowledges non-consumable purchases (required by Google Play within 3 days)
 * and caches verified ownership in SharedPreferences so Pro stays unlocked offline.
 */
@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {
    private static final String TAG = "PlayBilling";
    private static final String DEFAULT_PRODUCT_ID = "stikkodrum_pro";
    private static final String PREFS_NAME = "stikkodrum_billing";
    private static final String KEY_PRO_OWNED = "pro_owned";

    private BillingClient billingClient;
    private String activeProductId = DEFAULT_PRODUCT_ID;
    private ProductDetails cachedDetails;
    private PluginCall pendingBuyCall;

    private interface ReadyAction {
        void run(boolean connected, BillingResult result);
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private boolean isCachedPro() {
        return prefs().getBoolean(KEY_PRO_OWNED, false);
    }

    private void setCachedPro(boolean owned) {
        prefs().edit().putBoolean(KEY_PRO_OWNED, owned).apply();
    }

    @Override
    public void load() {
        super.load();
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
            )
            .enableAutoServiceReconnection()
            .build();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (billingClient != null && billingClient.isReady()) {
            queryActivePurchases(activeProductId, null);
        }
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        if (billingClient != null) {
            billingClient.endConnection();
        }
    }

    private void ensureConnected(ReadyAction action) {
        if (billingClient == null) {
            action.run(false, null);
            return;
        }
        if (billingClient.isReady()) {
            action.run(true, null);
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                boolean ok = billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK;
                action.run(ok, billingResult);
            }

            @Override
            public void onBillingServiceDisconnected() {
                Log.w(TAG, "Billing service disconnected");
            }
        });
    }

    private interface PurchaseCheckCallback {
        void onResult(boolean pro, boolean pending, boolean queriedOk);
    }

    private void queryActivePurchases(String productId, @Nullable PurchaseCheckCallback cb) {
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build();
        billingClient.queryPurchasesAsync(params, (billingResult, purchases) -> {
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                if (cb != null) cb.onResult(isCachedPro(), false, false);
                return;
            }
            boolean owned = false;
            boolean pending = false;
            for (Purchase p : purchases) {
                if (!p.getProducts().contains(productId)) continue;
                int state = p.getPurchaseState();
                if (state == Purchase.PurchaseState.PURCHASED) {
                    owned = true;
                    acknowledgeIfNeeded(p);
                } else if (state == Purchase.PurchaseState.PENDING) {
                    pending = true;
                }
            }
            boolean prev = isCachedPro();
            setCachedPro(owned);
            if (owned != prev) {
                emitBillingChange(owned, pending);
            }
            if (cb != null) cb.onResult(owned, pending, true);
        });
    }

    private void acknowledgeIfNeeded(Purchase purchase) {
        if (purchase.isAcknowledged()) return;
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.getPurchaseToken())
            .build();
        billingClient.acknowledgePurchase(params, billingResult -> {
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                Log.w(TAG, "Acknowledge failed: " + billingResult.getDebugMessage());
            } else {
                Log.i(TAG, "Purchase acknowledged");
            }
        });
    }

    private interface DetailsCallback {
        void onDetails(@Nullable ProductDetails details);
    }

    private void queryProductDetails(String productId, DetailsCallback cb) {
        QueryProductDetailsParams.Product product = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(productId)
            .setProductType(BillingClient.ProductType.INAPP)
            .build();
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(product))
            .build();
        billingClient.queryProductDetailsAsync(params, (billingResult, result) -> {
            ProductDetails found = null;
            if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && result != null) {
                List<ProductDetails> list = result.getProductDetailsList();
                if (list != null) {
                    for (ProductDetails d : list) {
                        if (productId.equals(d.getProductId())) {
                            found = d;
                            break;
                        }
                    }
                }
            }
            if (found != null) cachedDetails = found;
            cb.onDetails(found);
        });
    }

    private void emitBillingChange(boolean pro, boolean pending) {
        JSObject ev = new JSObject();
        ev.put("pro", pro);
        ev.put("pending", pending);
        notifyListeners("billingChange", ev);
    }

    private static String extractPrice(@Nullable ProductDetails details) {
        if (details == null) return "";
        ProductDetails.OneTimePurchaseOfferDetails offer = details.getOneTimePurchaseOfferDetails();
        return (offer != null && offer.getFormattedPrice() != null) ? offer.getFormattedPrice() : "";
    }

    @PluginMethod
    public void status(PluginCall call) {
        String productId = call.getString("productId", DEFAULT_PRODUCT_ID);
        activeProductId = productId;
        ensureConnected((connected, res) -> {
            if (!connected) {
                JSObject ret = new JSObject();
                ret.put("pro", isCachedPro());
                ret.put("pending", false);
                ret.put("price", "");
                ret.put("title", "");
                ret.put("ready", false);
                call.resolve(ret);
                return;
            }
            queryActivePurchases(productId, (pro, pending, ok) ->
                queryProductDetails(productId, details -> {
                    JSObject ret = new JSObject();
                    ret.put("pro", pro);
                    ret.put("pending", pending);
                    ret.put("price", extractPrice(details));
                    ret.put("title", details != null ? details.getName() : "");
                    ret.put("ready", details != null);
                    call.resolve(ret);
                })
            );
        });
    }

    @PluginMethod
    public void restore(PluginCall call) {
        String productId = call.getString("productId", DEFAULT_PRODUCT_ID);
        activeProductId = productId;
        ensureConnected((connected, res) -> {
            if (!connected) {
                call.reject("Google Play Billing is unavailable", "UNAVAILABLE");
                return;
            }
            queryActivePurchases(productId, (pro, pending, ok) -> {
                if (!ok) {
                    call.reject("Could not query purchases", "QUERY_FAILED");
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("pro", pro);
                ret.put("pending", pending);
                call.resolve(ret);
            });
        });
    }

    @PluginMethod
    public void buy(PluginCall call) {
        String productId = call.getString("productId", DEFAULT_PRODUCT_ID);
        activeProductId = productId;
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("No active activity", "NO_ACTIVITY");
            return;
        }
        ensureConnected((connected, res) -> {
            if (!connected) {
                call.reject("Google Play Billing is unavailable", "UNAVAILABLE");
                return;
            }
            DetailsCallback launch = details -> {
                if (details == null) {
                    call.reject("Product not found in Play Console: " + productId, "NOT_FOUND");
                    return;
                }
                BillingFlowParams.ProductDetailsParams.Builder pdBuilder =
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details);
                BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(pdBuilder.build()))
                    .build();
                activity.runOnUiThread(() -> {
                    if (pendingBuyCall != null) {
                        pendingBuyCall.reject("Another purchase started", "CANCELLED");
                    }
                    pendingBuyCall = call;
                    BillingResult launchResult = billingClient.launchBillingFlow(activity, flowParams);
                    if (launchResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        pendingBuyCall = null;
                        call.reject(launchResult.getDebugMessage(), "BILLING_" + launchResult.getResponseCode());
                    }
                });
            };
            if (cachedDetails != null && productId.equals(cachedDetails.getProductId())) {
                launch.onDetails(cachedDetails);
            } else {
                queryProductDetails(productId, launch);
            }
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, @Nullable List<Purchase> purchases) {
        int code = billingResult.getResponseCode();
        PluginCall call = pendingBuyCall;
        pendingBuyCall = null;

        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            boolean owned = false;
            boolean pending = false;
            for (Purchase p : purchases) {
                if (!p.getProducts().contains(activeProductId)) continue;
                int state = p.getPurchaseState();
                if (state == Purchase.PurchaseState.PURCHASED) {
                    owned = true;
                    acknowledgeIfNeeded(p);
                } else if (state == Purchase.PurchaseState.PENDING) {
                    pending = true;
                }
            }
            if (owned) setCachedPro(true);
            emitBillingChange(owned || isCachedPro(), pending);
            if (call != null) {
                JSObject ret = new JSObject();
                ret.put("pro", owned || isCachedPro());
                ret.put("pending", pending);
                ret.put("cancelled", false);
                call.resolve(ret);
            }
        } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            if (call != null) {
                JSObject ret = new JSObject();
                ret.put("pro", isCachedPro());
                ret.put("pending", false);
                ret.put("cancelled", true);
                call.resolve(ret);
            }
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            setCachedPro(true);
            emitBillingChange(true, false);
            if (call != null) {
                JSObject ret = new JSObject();
                ret.put("pro", true);
                ret.put("pending", false);
                ret.put("cancelled", false);
                call.resolve(ret);
            }
        } else {
            Log.w(TAG, "Purchase error " + code + ": " + billingResult.getDebugMessage());
            if (call != null) {
                call.reject(billingResult.getDebugMessage(), "BILLING_" + code);
            }
        }
    }
}
