export const dynamic = 'force-dynamic';
import { getEcomOrder } from '@/app/models/EcomOrder';
import mongoose from 'mongoose';

export async function POST(request) {
  try {
    const { orderId } = await request.json().catch(() => ({}));

    if (!orderId || !mongoose.Types.ObjectId.isValid(orderId)) {
      return Response.json({ success: false, message: 'Invalid orderId' }, { status: 400 });
    }

    const Order = await getEcomOrder();
    const order = await Order.findById(orderId);

    if (order && order.paymentMethod === 'phonepe' && order.paymentStatus === 'pending') {
      order.paymentStatus = 'failed';
      order.status = 'cancelled';
      if (!order.timeline) order.timeline = [];
      order.timeline.push({
        status: 'cancelled',
        title: 'Checkout Abandoned',
        description: 'Customer returned to cart without completing payment on PhonePe.',
        time: new Date()
      });
      await order.save();
      return Response.json({ success: true, message: 'Abandoned session marked cancelled' });
    }

    return Response.json({ success: true, message: 'No action needed' });
  } catch (err) {
    console.error('[phonepe/cancel-session error]', err);
    return Response.json({ success: false, message: err.message }, { status: 500 });
  }
}
