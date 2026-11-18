export const dynamic = 'force-dynamic';
import { getEcomOrder } from '@/app/models/EcomOrder';
import { getEcomCoupon } from '@/app/models/EcomCoupon';
import { getPhonePeConfig, verifyPhonePeChecksum } from '@/lib/phonepe';
import { decrementStockForItems } from '@/lib/stockManager';
import { createStoreNotification } from '@/lib/sendNotification';

export async function POST(request) {
  try {
    const body = await request.json();
    const xVerify = request.headers.get('x-verify') || request.headers.get('X-VERIFY');

    if (!body?.response) {
      return Response.json({ success: false, message: 'Missing response body.' }, { status: 400 });
    }

    const config = await getPhonePeConfig();

    // Verify signature
    if (xVerify && !verifyPhonePeChecksum(body.response, xVerify, config.saltKey, config.saltIndex)) {
      console.warn('[PhonePe Webhook] Invalid X-VERIFY signature rejected.');
      return Response.json({ success: false, message: 'Invalid signature.' }, { status: 401 });
    }

    // Decode base64 payload
    const decodedString = Buffer.from(body.response, 'base64').toString('utf-8');
    const payload = JSON.parse(decodedString);

    const { success, code, data } = payload;
    const merchantTransactionId = data?.merchantTransactionId;

    if (!merchantTransactionId) {
      return Response.json({ success: false, message: 'No transaction ID in webhook.' }, { status: 400 });
    }

    const Order = await getEcomOrder();
    const order = await Order.findOne({ merchantTransactionId });

    if (!order) {
      console.warn('[PhonePe Webhook] Order not found for txn:', merchantTransactionId);
      return Response.json({ success: true, message: 'Order not found, acknowledged.' });
    }

    if (code === 'PAYMENT_SUCCESS' || data?.state === 'COMPLETED') {
      if (order.paymentStatus !== 'paid') {
        order.paymentStatus = 'paid';
        order.status = 'processing';
        order.phonepeTransactionId = data.transactionId || null;
        order.paymentDetails = data;

        if (!order.timeline) order.timeline = [];
        order.timeline.push({
          status: 'paid',
          title: 'Payment Confirmed (Webhook)',
          description: `₹${order.total.toLocaleString('en-IN')} confirmed via PhonePe Webhook.`,
          time: new Date()
        });

        await order.save();

        // Decrement stock
        try {
          if (order.items?.length) {
            await decrementStockForItems(order.items);
          }
        } catch (stockErr) {
          console.error('[PhonePe Webhook Stock Error]', stockErr);
        }

        // Increment coupon count
        if (order.couponCode) {
          try {
            const Coupon = getEcomCoupon();
            await Coupon.updateOne(
              { code: String(order.couponCode).toUpperCase().trim() },
              { $inc: { usedCount: 1 } }
            );
          } catch (couponErr) {
            console.error('[PhonePe Webhook Coupon Error]', couponErr);
          }
        }

        try {
          await createStoreNotification({
            type: 'order_created',
            title: 'New Paid Order via PhonePe (Webhook)',
            message: `Order #${order._id.toString().slice(-6).toUpperCase()} of ₹${order.total} confirmed.`,
            link: `/dashboard/ecommerce/orders`
          });
        } catch (notifErr) {
          console.error('[PhonePe Webhook Notification Error]', notifErr);
        }
      }
    } else if (code === 'PAYMENT_ERROR' || code === 'PAYMENT_DECLINED' || data?.state === 'FAILED') {
      if (order.paymentStatus !== 'paid') {
        order.paymentStatus = 'failed';
        order.paymentDetails = data;
        await order.save();
      }
    }

    return Response.json({ success: true });
  } catch (err) {
    console.error('[PhonePe Webhook Error]', err);
    return Response.json({ success: false, message: err.message }, { status: 500 });
  }
}
