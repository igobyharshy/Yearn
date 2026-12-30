package app.yearn.couples;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/** Lets the web side show and steer an update: see src/lib/update.ts. */
@CapacitorPlugin(name = "Update")
public class UpdatePlugin extends Plugin {

    private AppUpdate update;

    @Override
    public void load() {
        update = AppUpdate.of(getContext());
        update.listen(() -> notifyListeners("change", view()));
        update.check(false);
    }

    @Override
    protected void handleOnResume() {
        update.resume();
        // Coming back from Android's settings may have changed what is allowed.
        notifyListeners("change", view());
    }

    @Override
    protected void handleOnDestroy() {
        update.listen(() -> {});
    }

    private JSObject view() {
        try {
            return JSObject.fromJSONObject(update.view());
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    @PluginMethod
    public void view(PluginCall call) {
        call.resolve(view());
    }

    @PluginMethod
    public void check(PluginCall call) {
        update.check(true);
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        update.install();
        call.resolve();
    }

    @PluginMethod
    public void allow(PluginCall call) {
        try {
            update.askToBeAllowed(getActivity());
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Android could not open its settings.");
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        update.cancel();
        call.resolve();
    }
}
