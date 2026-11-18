import crypto from 'crypto';
import PaymentSetting from '@/app/models/PaymentSetting';
import { connectDB } from '@/app/lib/config';

function cleanSaltKey(key) {
  if (!key) return '';
  let cleaned = String(key).trim();
  // Auto-decode if user copied the salt key as a base64 string
  if (/^[A-Za-z0-9+/=]{40,64}$/.test(cleaned) && !cleaned.includes('-')) {
    try {
      const decoded = Buffer.from(cleaned, 'base64').toString('utf8');
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded)) {
        return decoded;
      }
    } catch (_) {}
  }
  return cleaned;
}

/**
 * Get active PhonePe configuration (from Database settings or Environment variables)
 */
export async function getPhonePeConfig() {
  await connectDB();
  let dbSettings = null;
  try {
    dbSettings = await PaymentSetting.findOne().lean();
  } catch (err) {
    console.error('[PhonePe] Could not load PaymentSetting from DB:', err.message);
  }

  // 1. Determine active environment: TEST (Sandbox) vs LIVE (Production)
  const rawEnv = (
    dbSettings?.phonepeActiveEnv ||
    dbSettings?.phonepeEnv ||
    process.env.PHONEPE_ENV ||
    'TEST'
  ).toUpperCase().trim();

  const isProd = rawEnv === 'PRODUCTION' || rawEnv === 'LIVE' || rawEnv === 'PROD';
  const env = isProd ? 'LIVE' : 'TEST';

  // 2. Fallback sandbox credentials provided by PhonePe UAT
  const defaultTestMerchantId = 'PGTESTPAYUAT86';
  const defaultTestSaltKey = '96434309-7796-489d-8924-ab56988a6076';
  const defaultTestSaltIndex = '1';

  let merchantId = '';
  let saltKey = '';
  let saltIndex = '1';

  if (isProd) {
    merchantId = (
      dbSettings?.phonepeLiveMerchantId ||
      dbSettings?.phonepeMerchantId ||
      process.env.PHONEPE_LIVE_MERCHANT_ID ||
      process.env.PHONEPE_MERCHANT_ID ||
      ''
    ).trim();

    saltKey = cleanSaltKey(
      dbSettings?.phonepeLiveSaltKey ||
      dbSettings?.phonepeSaltKey ||
      process.env.PHONEPE_LIVE_SALT_KEY ||
      process.env.PHONEPE_SALT_KEY ||
      ''
    );

    saltIndex = String(
      dbSettings?.phonepeLiveSaltIndex ||
      dbSettings?.phonepeSaltIndex ||
      process.env.PHONEPE_LIVE_SALT_INDEX ||
      process.env.PHONEPE_SALT_INDEX ||
      '1'
    ).trim();
  } else {
    const rawTestMid = (
      dbSettings?.phonepeTestMerchantId ||
      process.env.PHONEPE_TEST_MERCHANT_ID ||
      ''
    ).trim();

    // If user mistakenly entered a live production MID (starts with 'M'), fall back to standard UAT test MID
    if (rawTestMid && !rawTestMid.startsWith('M')) {
      merchantId = rawTestMid;
    } else {
      merchantId = defaultTestMerchantId;
    }

    const rawTestKey = (
      dbSettings?.phonepeTestSaltKey ||
      process.env.PHONEPE_TEST_SALT_KEY ||
      ''
    ).trim();

    saltKey = (rawTestMid && !rawTestMid.startsWith('M') && rawTestKey)
      ? cleanSaltKey(rawTestKey)
      : defaultTestSaltKey;

    saltIndex = String(
      dbSettings?.phonepeTestSaltIndex ||
      process.env.PHONEPE_TEST_SALT_INDEX ||
      defaultTestSaltIndex
    ).trim();
  }

  const enabled = dbSettings?.phonepeEnabled !== undefined ? Boolean(dbSettings.phonepeEnabled) : true;

  // 3. PhonePe standard endpoints
  const baseUrl = isProd
    ? 'https://api.phonepe.com/apis/hermes'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox';

  return {
    enabled,
    isProd,
    env,
    merchantId,
    saltKey,
    saltIndex,
    baseUrl
  };
}

/**
 * Generate X-VERIFY checksum for standard Pay request
 * SHA256(base64Payload + "/pg/v1/pay" + saltKey) + "###" + saltIndex
 */
export function generatePayChecksum(base64Payload, saltKey, saltIndex) {
  const stringToHash = base64Payload + '/pg/v1/pay' + saltKey;
  const sha256 = crypto.createHash('sha256').update(stringToHash).digest('hex');
  return `${sha256}###${saltIndex}`;
}

/**
 * Generate X-VERIFY checksum for Transaction Status check
 * SHA256("/pg/v1/status/{merchantId}/{merchantTransactionId}" + saltKey) + "###" + saltIndex
 */
export function generateStatusChecksum(merchantId, merchantTransactionId, saltKey, saltIndex) {
  const endpoint = `/pg/v1/status/${merchantId}/${merchantTransactionId}`;
  const stringToHash = endpoint + saltKey;
  const sha256 = crypto.createHash('sha256').update(stringToHash).digest('hex');
  return {
    endpoint,
    checksum: `${sha256}###${saltIndex}`
  };
}

/**
 * Verify incoming webhook / callback X-VERIFY header
 * SHA256(base64Response + saltKey) + "###" + saltIndex
 */
export function verifyPhonePeChecksum(base64Response, receivedXVerify, saltKey, saltIndex) {
  if (!receivedXVerify || !base64Response || !saltKey) return false;
  const expectedHash = crypto.createHash('sha256').update(base64Response + saltKey).digest('hex');
  const expectedXVerify = `${expectedHash}###${saltIndex}`;
  return expectedXVerify === receivedXVerify;
}

/**
 * Initiate a PhonePe Standard Checkout payment session
 */
export async function initiatePhonePePayment({
  orderId,
  amountInRupees,
  customerPhone,
  customerId,
  redirectUrl,
  callbackUrl
}) {
  const config = await getPhonePeConfig();

  if (!config.enabled) {
    throw new Error('PhonePe Payment Gateway is currently disabled in settings.');
  }

  if (!config.merchantId || !config.saltKey) {
    throw new Error('PhonePe configuration missing Merchant ID or Salt Key.');
  }

  // Amount must be an integer in paise (1 INR = 100 paise)
  const amountInPaise = Math.round(Number(amountInRupees) * 100);
  if (amountInPaise <= 0) {
    throw new Error('Invalid order amount for payment initiation.');
  }

  // Generate unique merchantTransactionId (max 35 chars, alphanumeric with underscores)
  const cleanId = String(orderId).replace(/[^a-zA-Z0-9]/g, '').slice(-16);
  const timeSuffix = Date.now().toString(36);
  const merchantTransactionId = `MT_${cleanId}_${timeSuffix}`.slice(0, 35);

  const cleanUserId = String(customerId || 'guest').replace(/[^a-zA-Z0-9]/g, '').slice(-12);
  const merchantUserId = `MUID_${cleanUserId}_${timeSuffix}`.slice(0, 35);

  const cleanPhone = customerPhone ? String(customerPhone).replace(/[^0-9]/g, '').slice(-10) : '9999999999';

  const payload = {
    merchantId: config.merchantId,
    merchantTransactionId,
    merchantUserId,
    amount: amountInPaise,
    redirectUrl,
    redirectMode: 'POST',
    callbackUrl: callbackUrl || redirectUrl,
    mobileNumber: cleanPhone.length === 10 ? cleanPhone : '9999999999',
    paymentInstrument: {
      type: 'PAY_PAGE'
    }
  };

  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
  const xVerify = generatePayChecksum(base64Payload, config.saltKey, config.saltIndex);

  const endpointUrl = `${config.baseUrl}/pg/v1/pay`;

  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-VERIFY': xVerify,
      'Accept': 'application/json'
    },
    body: JSON.stringify({ request: base64Payload })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.success) {
    const exceptionCode = response.headers.get('x-api-exception-code');
    console.error('[PhonePe Initiate Error]', {
      status: response.status,
      code: data.code,
      message: data.message,
      exceptionCode,
      merchantId: config.merchantId,
      endpointUrl
    });

    let errMsg = data.message;
    if (!errMsg) {
      if (response.status === 404 || data.code === '404') {
        errMsg = `PhonePe live gateway rejected Merchant ID "${config.merchantId}" (Code 404 / ${exceptionCode || 'CK015'}). This occurs when your PhonePe Payment Gateway service is pending activation, domain is not whitelisted, or the Online PG Merchant ID differs.`;
      } else if (data.code === 'KEY_NOT_CONFIGURED') {
        errMsg = `PhonePe reported "Key not found for merchant ${config.merchantId}". Please verify your Merchant ID and Salt Key in settings.`;
      } else {
        errMsg = `PhonePe gateway returned error ${response.status} (${data.code || 'API_ERROR'}).`;
      }
    }
    throw new Error(errMsg);
  }

  const redirectUrlReceived = data?.data?.instrumentResponse?.redirectInfo?.url;
  if (!redirectUrlReceived) {
    throw new Error('PhonePe response missing payment redirect URL.');
  }

  return {
    success: true,
    merchantTransactionId,
    redirectUrl: redirectUrlReceived,
    raw: data
  };
}

/**
 * Query PhonePe Check Status API to verify payment state
 */
export async function checkPhonePeStatus(merchantTransactionId) {
  const config = await getPhonePeConfig();

  if (!config.merchantId || !config.saltKey) {
    throw new Error('PhonePe configuration missing Merchant ID or Salt Key.');
  }

  const { endpoint, checksum } = generateStatusChecksum(
    config.merchantId,
    merchantTransactionId,
    config.saltKey,
    config.saltIndex
  );

  const url = `${config.baseUrl}${endpoint}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-VERIFY': checksum,
      'X-MERCHANT-ID': config.merchantId,
      'Accept': 'application/json'
    },
    cache: 'no-store'
  });

  const data = await response.json();

  return {
    httpStatus: response.status,
    success: data.success === true,
    code: data.code, // e.g. PAYMENT_SUCCESS, PAYMENT_PENDING, PAYMENT_ERROR, PAYMENT_DECLINED
    message: data.message,
    data: data.data || null
  };
}
