export const dynamic = 'force-dynamic';
import { getEcomOrder } from '@/app/models/EcomOrder';
import { verifyCustomerToken } from '@/app/lib/customerAuth';
import { initiatePhonePePayment } from '@/lib/phonepe';
import mongoose from 'mongoose';

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      customerName,
      email,
      phone,
      address,
      city,
      state,
      country = 'India',
      postalCode,
      items,
      total,
      deliverySlot,
      deliveryDate,
      couponCode,
      discountAmount,
      walletDeduction
    } = body;

    if (!customerName || !email || !address || !items?.length || total === undefined) {
      return Response.json(
        { success: false, message: 'Missing required order details.' },
        { status: 400 }
      );
    }

    if (Number(total) <= 0) {
      return Response.json(
        { success: false, message: 'Total amount must be greater than zero.' },
        { status: 400 }
      );
    }

    // Link customer if logged in
    const customer = verifyCustomerToken(request);

    const Order = await getEcomOrder();
    const order = await Order.create({
      customerId: customer ? new mongoose.Types.ObjectId(customer.id) : null,
      customerName,
      email,
      phone: phone || '',
      address,
      city: city || '',
      state: state || '',
      country,
      postalCode: postalCode || '',
      items,
      total: Number(total),
      couponCode: couponCode ? String(couponCode).toUpperCase().trim() : null,
      discountAmount: Number(discountAmount) || 0,
      paymentMethod: 'phonepe',
      status: 'pending',
      paymentStatus: 'pending',
      deliverySlot: deliverySlot || null,
      deliveryDate: deliveryDate || null,
      timeline: [
        {
          status: 'pending',
          title: 'Order Placed',
          description: 'Order created, awaiting PhonePe payment confirmation.',
          time: new Date()
        }
      ]
    });

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.API_URL || 'http://localhost:3000';
    const redirectUrl = `${baseUrl}/api/phonepe/callback?orderId=${order._id.toString()}`;
    const callbackUrl = `${baseUrl}/api/phonepe/webhook`;

    // Initiate PhonePe checkout session
    const paymentResult = await initiatePhonePePayment({
      orderId: order._id.toString(),
      amountInRupees: total,
      customerPhone: phone,
      customerId: customer?.id || null,
      redirectUrl,
      callbackUrl
    });

    // Save merchantTransactionId on order for lookup
    order.merchantTransactionId = paymentResult.merchantTransactionId;
    await order.save();

    return Response.json({
      success: true,
      url: paymentResult.redirectUrl,
      orderId: order._id.toString(),
      merchantTransactionId: paymentResult.merchantTransactionId
    });
  } catch (err) {
    console.error('[phonepe/initiate POST error]', err);
    return Response.json(
      { success: false, message: err.message || 'Error initiating PhonePe payment.' },
      { status: 500 }
    );
  }
}
