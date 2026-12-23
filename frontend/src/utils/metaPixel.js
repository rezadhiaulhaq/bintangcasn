const trackedPurchaseIds = new Set();
let skippedInitialPageView = false;

export function trackMetaEvent(eventName, params) {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return;
  try {
    if (params && Object.keys(params).length > 0) {
      window.fbq('track', eventName, params);
    } else {
      window.fbq('track', eventName);
    }
  } catch {
    // Ignore ad-blocker or third-party script errors
  }
}

export function trackMetaPageView() {
  if (!skippedInitialPageView) {
    skippedInitialPageView = true;
    return;
  }
  trackMetaEvent('PageView');
}

export function getPlanDefaultValue(plan) {
  return plan === 'MODUL_SERTIFIKAT' ? 30000 : 25000;
}

export function trackMetaViewContent({ contentName, value } = {}) {
  trackMetaEvent('ViewContent', {
    content_name: contentName || 'Tryout CAT SKD CPNS',
    content_type: 'product',
    currency: 'IDR',
    value: Number(value || 25000),
  });
}

export function trackMetaInitiateCheckout({ plan, batchName, value } = {}) {
  trackMetaEvent('InitiateCheckout', {
    content_name: batchName ? `${plan || 'REGULER'} - ${batchName}` : (plan || 'REGULER'),
    content_type: 'product',
    currency: 'IDR',
    value: Number(value || getPlanDefaultValue(plan)),
  });
}

export function trackMetaPurchase({ plan, batchName, value, paymentId } = {}) {
  if (paymentId) {
    if (trackedPurchaseIds.has(paymentId)) return;
    trackedPurchaseIds.add(paymentId);
  }
  trackMetaEvent('Purchase', {
    content_name: batchName ? `${plan || 'REGULER'} - ${batchName}` : (plan || 'REGULER'),
    content_type: 'product',
    currency: 'IDR',
    value: Number(value || getPlanDefaultValue(plan)),
  });
}
