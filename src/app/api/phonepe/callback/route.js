export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getEcomOrder } from '@/app/models/EcomOrder';
import { getEcomCoupon } from '@/app/models/EcomCoupon';
import { checkPhonePeStatus } from '@/lib/phonepe';
import { decrementStockForItems } from '@/lib/stockManager';
import { createStoreNotification } from '@/lib/sendNotification';

async function handleCallback(request) {
  const url = new URL(request.url);
  const searchParams = url.searchParams;
  let orderId = searchParams.get('orderId');
  let txnId = searchParams.get('txnId');

  // If request has a body (PhonePe POST redirect), parse it
  if (request.method === 'POST') {
    try {
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        if (!txnId && formData.get('transactionId')) {
          txnId = formData.get('transactionId');
        }
        if (!orderId && formData.get('orderId')) {
          orderId = formData.get('orderId');
        }
      } else if (contentType.includes('application/json')) {
        const jsonBody = await request.json();
        if (!txnId && jsonBody.transactionId) txnId = jsonBody.transactionId;
        if (!orderId && jsonBody.orderId) orderId = jsonBody.orderId;
      }
    } catch (parseErr) {
      console.warn('[PhonePe Callback body parse warning]', parseErr.message);
    }
  }

  const Order = await getEcomOrder();
  let order = null;

  if (orderId) {
    try {
      order = await Order.findById(orderId);
    } catch {
      // not a valid ObjectId
    }
  }

  if (!order && txnId) {
    order = await Order.findOne({ merchantTransactionId: txnId });
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.API_URL || 'http://localhost:3000';

  if (!order) {
    console.error('[PhonePe Callback] Order not found for orderId:', orderId, 'txnId:', txnId);
    return NextResponse.redirect(`${baseUrl}/cart?payment_error=Order+not+found`, 303);
  }

  // If already marked paid (e.g. by Webhook)
  if (order.paymentStatus === 'paid') {
    return NextResponse.redirect(`${baseUrl}/checkout/success?orderId=${order._id.toString()}`, 303);
  }

  const lookupTxnId = order.merchantTransactionId || txnId;
  if (!lookupTxnId) {
    return NextResponse.redirect(`${baseUrl}/cart?payment_error=Transaction+reference+missing`, 303);
  }

  // Verify status directly with PhonePe Server API
  try {
    const statusResult = await checkPhonePeStatus(lookupTxnId);

    if (statusResult.code === 'PAYMENT_SUCCESS' || statusResult.data?.state === 'COMPLETED') {
      order.paymentStatus = 'paid';
      order.status = 'processing';
      order.phonepeTransactionId = statusResult.data?.transactionId || null;
      order.paymentDetails = statusResult.data || null;

      if (!order.timeline) order.timeline = [];
      order.timeline.push({
        status: 'paid',
        title: 'Payment Confirmed',
        description: `₹${order.total.toLocaleString('en-IN')} paid successfully via PhonePe (Txn ID: ${statusResult.data?.transactionId || 'Confirmed'}).`,
        time: new Date()
      });

      await order.save();

      // Decrement product stock safely
      try {
        if (order.items?.length) {
          await decrementStockForItems(order.items);
        }
      } catch (stockErr) {
        console.error('[PhonePe Callback Stock Decrement Error]', stockErr);
      }

      // Record coupon usage
      if (order.couponCode) {
        try {
          const Coupon = getEcomCoupon();
          await Coupon.updateOne(
            { code: String(order.couponCode).toUpperCase().trim() },
            { $inc: { usedCount: 1 } }
          );
        } catch (couponErr) {
          console.error('[PhonePe Callback Coupon usedCount error]', couponErr);
        }
      }

      // Send store order notification
      try {
        await createStoreNotification({
          type: 'order_created',
          title: 'New Paid Order via PhonePe',
          message: `Order #${order._id.toString().slice(-6).toUpperCase()} of ₹${order.total} received via PhonePe.`,
          link: `/dashboard/ecommerce/orders`
        });
      } catch (notifErr) {
        console.error('[PhonePe Callback Notification Error]', notifErr);
      }

      return NextResponse.redirect(`${baseUrl}/checkout/success?orderId=${order._id.toString()}`, 303);
    } else if (statusResult.code === 'PAYMENT_PENDING' || statusResult.data?.state === 'PENDING') {
      // Pending state
      order.paymentStatus = 'pending';
      await order.save();
      return NextResponse.redirect(`${baseUrl}/checkout/success?orderId=${order._id.toString()}&pending=1`, 303);
    } else {
      // Payment Failed or Cancelled
      order.paymentStatus = 'failed';
      order.status = 'cancelled';
      order.paymentDetails = statusResult.data || null;
      if (!order.timeline) order.timeline = [];
      order.timeline.push({
        status: 'failed',
        title: 'Payment Cancelled / Incomplete',
        description: statusResult.message || 'Customer left PhonePe checkout without completing payment.',
        time: new Date()
      });
      await order.save();
      const errorMsg = statusResult.message || 'Payment was cancelled or not completed. No money was deducted.';
      return NextResponse.redirect(`${baseUrl}/cart?payment_error=${encodeURIComponent(errorMsg)}`, 303);
    }
  } catch (err) {
    console.error('[PhonePe Callback Status Check Error]', err);
    return NextResponse.redirect(`${baseUrl}/cart?payment_error=${encodeURIComponent('Could not verify payment status. Please contact support.')}`, 303);
  }
}

export async function POST(request) {
  return handleCallback(request);
}

export async function GET(request) {
  return handleCallback(request);
}
