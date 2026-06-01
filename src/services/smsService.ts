let listeners: Array<(messages: string[]) => void> = [];

export const registerSmsListener = (callback: (messages: string[]) => void) => {
  listeners.push(callback);

  // Check for any pending messages that arrived before JS was ready
  const pending = (window as any).__pendingSmsMessages;
  if (pending && Array.isArray(pending) && pending.length > 0) {
    console.log('[smsService] Found pending SMS messages:', pending.length);
    try {
      callback(pending);
    } catch (e) {
      console.error('[smsService] Error processing pending messages', e);
    }
    // Clear pending messages after processing
    (window as any).__pendingSmsMessages = null;
  }
};

export const unregisterSmsListener = (callback: (messages: string[]) => void) => {
  listeners = listeners.filter(l => l !== callback);
};

// Called from Android WebView / evaluateJavascript
(window as any).onAndroidSmsBatchReceived = (messages: string[]) => {
  console.log('[smsService] Received SMS batch:', messages?.length ?? 0);
  if (!messages || !Array.isArray(messages)) {
    console.warn('[smsService] Invalid messages received');
    return;
  }
  
  if (listeners.length === 0) {
    // No listeners registered yet, store for later
    console.log('[smsService] No listeners, storing as pending');
    (window as any).__pendingSmsMessages = messages;
    return;
  }

  listeners.forEach(cb => {
    try { cb(messages); } catch (e) { console.error('[smsService] listener error', e); }
  });
};

export default {
  registerSmsListener,
  unregisterSmsListener,
};
