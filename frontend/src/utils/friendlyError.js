// Maps raw Axios, HTTP, and network errors into calm, plain English or Urdu
// messages suitable for non-technical users.

const MESSAGES = {
  en: {
    offline:
      'You appear to be offline. Please check your Wi-Fi or mobile data and try again.',
    network:
      'Could not reach HomeCafe right now. Check your internet connection and try again in a moment.',
    timeout:
      'This is taking longer than usual. Please check your connection and try again.',
    unauthorized:
      'Your session ended. Please sign in again to continue.',
    forbidden:
      'You do not have permission for this action.',
    notFound:
      'We could not find what you were looking for. It may have been removed.',
    rateLimited:
      'Too many requests in a short time. Please wait a few seconds and try again.',
    serverError:
      'Something went wrong on our side. Please try again in a moment.',
    fallback:
      'Something did not work. Please check your details and try again.',
  },
  ur: {
    offline:
      'آپ کا انٹرنیٹ بند لگتا ہے۔ اپنا وائی فائی یا موبائل ڈیٹا چیک کر کے دوبارہ کوشش کریں۔',
    network:
      'اس وقت ہوم کیفے سے رابطہ نہیں ہو سکا۔ انٹرنیٹ چیک کریں اور تھوڑی دیر بعد کوشش کریں۔',
    timeout:
      'جواب آنے میں زیادہ وقت لگ رہا ہے۔ اپنا انٹرنیٹ چیک کریں اور دوبارہ کوشش کریں۔',
    unauthorized:
      'آپ کا سیشن ختم ہو گیا ہے۔ جاری رکھنے کے لیے دوبارہ سائن ان کریں۔',
    forbidden:
      'آپ کو اس عمل کی اجازت نہیں ہے۔',
    notFound:
      'جو چیز آپ ڈھونڈ رہے ہیں وہ نہیں ملی۔ ممکن ہے اسے ہٹا دیا گیا ہو۔',
    rateLimited:
      'آپ نے بہت جلدی کئی درخواستیں بھیجی ہیں۔ چند سیکنڈ انتظار کر کے دوبارہ کوشش کریں۔',
    serverError:
      'ہماری طرف سے کچھ خرابی آ گئی ہے۔ براہ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    fallback:
      'یہ عمل مکمل نہیں ہو سکا۔ اپنی معلومات چیک کر کے دوبارہ کوشش کریں۔',
  },
};

/**
 * Extract a plain, non-technical error message in English or Urdu.
 * Prefers specific validation/business messages from the backend when available,
 * and replaces generic network/status errors with friendly copy.
 */
export function getFriendlyError(err, lang = 'en', fallbackOverride = '') {
  const dict = MESSAGES[lang] || MESSAGES.en;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return dict.offline;
  }

  if (!err) {
    return fallbackOverride || dict.fallback;
  }

  if (err.code === 'ECONNABORTED') {
    return dict.timeout;
  }

  if (!err.response) {
    return dict.network;
  }

  const status = err.response.status;
  const data = err.response.data;
  const detailMsg = Array.isArray(data?.details) ? data.details[0]?.message : '';
  const serverMsg = typeof data?.message === 'string' ? data.message.trim() : '';

  if (status === 429) return dict.rateLimited;
  if (status >= 500) return dict.serverError;

  // Prefer clear backend validation/domain errors (e.g. stock left, cutoff passed, wrong password)
  if (detailMsg) return detailMsg;
  if (serverMsg && !/^request failed with status code/i.test(serverMsg)) {
    return serverMsg;
  }

  if (status === 401) return dict.unauthorized;
  if (status === 403) return dict.forbidden;
  if (status === 404) return dict.notFound;

  return fallbackOverride || dict.fallback;
}
