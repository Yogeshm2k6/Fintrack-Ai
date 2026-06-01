package com.example.reactexample;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.telephony.SmsMessage;
import android.util.Log;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Pattern;

public class MainActivity extends BridgeActivity {

	private static final String TAG = "FinTrackSMS";
	private final int SMS_PERMISSION_REQ = 1245;

	// Keywords that indicate a financial/transactional SMS
	private static final List<String> FINANCE_KEYWORDS = Arrays.asList(
		"debited", "credited", "withdrawn", "deposited",
		"spent", "received", "transferred", "payment",
		"transaction", "txn", "upi", "neft", "imps",
		"rtgs", "a/c", "acct", "account", "bal",
		"balance", "amt", "amount", "bank",
		"inr", "rs.", "rs ", "rupees"
	);

	// Regex to match amounts like ₹1,234.56 or Rs. 500 or INR 200
	private static final Pattern AMOUNT_PATTERN =
		Pattern.compile("(₹|rs\\.?|inr)\\s?[0-9,]+\\.?[0-9]*", Pattern.CASE_INSENSITIVE);

	private boolean isWebViewReady = false;
	private boolean pendingInboxRead = false;

	private BroadcastReceiver smsReceiver = new BroadcastReceiver() {
		@Override
		public void onReceive(Context context, Intent intent) {
			if (intent == null || intent.getAction() == null) return;
			if (!intent.getAction().equals("android.provider.Telephony.SMS_RECEIVED")) return;

			Bundle bundle = intent.getExtras();
			if (bundle == null) return;

			Object[] pdus = (Object[]) bundle.get("pdus");
			if (pdus == null) return;

			String format = bundle.getString("format");

			ArrayList<String> messages = new ArrayList<>();
			for (Object pdu : pdus) {
				SmsMessage sms;
				if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
					sms = SmsMessage.createFromPdu((byte[]) pdu, format);
				} else {
					sms = SmsMessage.createFromPdu((byte[]) pdu);
				}
				if (sms != null) {
					String body = sms.getMessageBody();
					if (body != null && isFinanceSms(body)) {
						messages.add(body);
					}
				}
			}

			if (!messages.isEmpty()) {
				sendToWebView(messages);
			}
		}
	};

	/**
	 * Check if an SMS body is finance-related by looking for monetary amounts
	 * and financial keywords.
	 */
	private boolean isFinanceSms(String body) {
		if (body == null) return false;
		String lower = body.toLowerCase();

		// Must contain a money amount pattern
		if (!AMOUNT_PATTERN.matcher(lower).find()) {
			// Also check for ₹ symbol directly (not lowercase-affected)
			if (!body.contains("₹")) return false;
		}

		// Must also contain at least one finance keyword
		for (String keyword : FINANCE_KEYWORDS) {
			if (lower.contains(keyword)) {
				return true;
			}
		}
		return false;
	}

	@Override
	protected void onCreate(Bundle savedInstanceState) {
		super.onCreate(savedInstanceState);

		// Request SMS permissions at runtime
		ArrayList<String> permissionsNeeded = new ArrayList<>();
		if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECEIVE_SMS) != PackageManager.PERMISSION_GRANTED) {
			permissionsNeeded.add(Manifest.permission.RECEIVE_SMS);
		}
		if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
			permissionsNeeded.add(Manifest.permission.READ_SMS);
		}
		if (!permissionsNeeded.isEmpty()) {
			ActivityCompat.requestPermissions(this, permissionsNeeded.toArray(new String[0]), SMS_PERMISSION_REQ);
		}
	}

	@Override
	public void onResume() {
		super.onResume();

		// Register broadcast receiver for incoming SMS
		try {
			IntentFilter filter = new IntentFilter("android.provider.Telephony.SMS_RECEIVED");
			if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
				registerReceiver(smsReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
			} else {
				registerReceiver(smsReceiver, filter);
			}
		} catch (Exception e) {
			Log.e(TAG, "Failed to register SMS receiver", e);
		}

		// Schedule inbox read with a delay so the WebView has time to load
		// The JS bridge may not be ready immediately
		pendingInboxRead = true;
		scheduleInboxRead();
	}

	/**
	 * Try to read inbox messages. If the WebView bridge isn't ready,
	 * retry with increasing delays.
	 */
	private void scheduleInboxRead() {
		new Handler(Looper.getMainLooper()).postDelayed(() -> {
			if (!pendingInboxRead) return;

			if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_SMS) == PackageManager.PERMISSION_GRANTED) {
				readInboxAndSend(50);
			} else {
				Log.w(TAG, "READ_SMS permission not granted, skipping inbox read");
			}
		}, 1500); // 1.5 second delay to let WebView load
	}

	@Override
	public void onPause() {
		super.onPause();
		pendingInboxRead = false;
		try {
			unregisterReceiver(smsReceiver);
		} catch (Exception e) { /* ignore */ }
	}

	@Override
	public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
		super.onRequestPermissionsResult(requestCode, permissions, grantResults);

		if (requestCode == SMS_PERMISSION_REQ) {
			boolean allGranted = true;
			for (int result : grantResults) {
				if (result != PackageManager.PERMISSION_GRANTED) {
					allGranted = false;
					break;
				}
			}
			if (allGranted) {
				Log.i(TAG, "SMS permissions granted, reading inbox");
				// Read inbox after permission grant with a small delay
				new Handler(Looper.getMainLooper()).postDelayed(() -> {
					readInboxAndSend(50);
				}, 1000);
			} else {
				Log.w(TAG, "SMS permissions denied by user");
			}
		}
	}

	private void readInboxAndSend(int limit) {
		try {
			if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
				Log.w(TAG, "READ_SMS permission not granted");
				return;
			}

			Cursor cursor = getContentResolver().query(
				Uri.parse("content://sms/inbox"),
				new String[]{"body", "address", "date"},
				null, null, "date DESC"
			);

			if (cursor == null) {
				Log.w(TAG, "SMS cursor is null");
				return;
			}

			ArrayList<String> messages = new ArrayList<>();
			int count = 0;
			int bodyIndex = cursor.getColumnIndex("body");

			while (cursor.moveToNext() && count < limit) {
				String body = cursor.getString(bodyIndex);
				if (body != null && isFinanceSms(body)) {
					messages.add(body);
					count++;
				}
			}
			cursor.close();

			Log.i(TAG, "Found " + messages.size() + " finance-related SMS messages");

			if (messages.isEmpty()) {
				Log.i(TAG, "No finance SMS found in inbox");
				return;
			}

			sendToWebView(messages);

		} catch (Exception e) {
			Log.e(TAG, "Error reading SMS inbox", e);
		}
	}

	/**
	 * Send messages to the WebView via JavaScript bridge.
	 * Includes retry logic in case the JS bridge isn't ready yet.
	 */
	private void sendToWebView(ArrayList<String> messages) {
		try {
			JSONArray arr = new JSONArray();
			for (String m : messages) arr.put(m);
			final String js = "javascript:void((function(){" +
				"if(typeof window.onAndroidSmsBatchReceived==='function'){" +
				"window.onAndroidSmsBatchReceived(" + arr.toString() + ");" +
				"}else{" +
				"console.warn('onAndroidSmsBatchReceived not ready, storing for later');" +
				"window.__pendingSmsMessages=" + arr.toString() + ";" +
				"}" +
				"})())";

			runOnUiThread(() -> {
				try {
					WebView webView = getBridge().getWebView();
					if (webView != null) {
						webView.evaluateJavascript(js, null);
						Log.i(TAG, "Sent " + messages.size() + " messages to WebView");
					} else {
						Log.w(TAG, "WebView is null, cannot send messages");
					}
				} catch (Exception e) {
					Log.e(TAG, "Error sending to WebView", e);
					// Retry after a delay
					new Handler(Looper.getMainLooper()).postDelayed(() -> {
						try {
							WebView wv = getBridge().getWebView();
							if (wv != null) {
								wv.evaluateJavascript(js, null);
							}
						} catch (Exception ex) {
							Log.e(TAG, "Retry also failed", ex);
						}
					}, 2000);
				}
			});
		} catch (Exception e) {
			Log.e(TAG, "Error building JS call", e);
		}
	}
}
