package app.yearn.couples;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationCompat;

/**
 * Hears from Android about an update: its answer while it installs, and that the app has been replaced. Android closes
 * the app to replace it and does not let it open itself again, so a notification offers the way back.
 */
public class UpdateReceiver extends BroadcastReceiver {

    private static final String CHANNEL = "updates";

    @Override
    public void onReceive(Context context, Intent intent) {
        AppUpdate update = AppUpdate.of(context);
        if (!Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction())) {
            update.answer(intent);
            return;
        }
        if (!update.wasStartedHere()) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, context.getString(R.string.updates_channel), NotificationManager.IMPORTANCE_HIGH));
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        // Android drops this quietly when notifications are not allowed.
        manager.notify(1, new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_nudge)
            .setColor(context.getColor(R.color.nudge))
            .setContentTitle(context.getString(R.string.updated_title, BuildConfig.VERSION_NAME))
            .setContentText(context.getString(R.string.updated_text))
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build());
    }
}
