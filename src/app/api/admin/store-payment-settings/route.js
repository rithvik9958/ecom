import { NextResponse } from 'next/server';
import PaymentSetting from '@/app/models/PaymentSetting';
import { requirePermission } from '@/app/lib/auth';
import { connectDB } from '@/app/lib/config';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { error } = await requirePermission(request, 'settings');
  if (error) return error;

  await connectDB();

  try {
    let settings = await PaymentSetting.findOne();
    if (!settings) {
      settings = await PaymentSetting.create({
        phonepeEnabled: true,
        phonepeEnv: process.env.PHONEPE_ENV || 'SANDBOX',
        phonepeMerchantId: process.env.PHONEPE_MERCHANT_ID || 'PGTESTPAYUAT86',
        phonepeSaltKey: process.env.PHONEPE_SALT_KEY || '96434309-7796-489d-8924-ab56988a6076',
        phonepeSaltIndex: process.env.PHONEPE_SALT_INDEX || '1',
        upiId: process.env.MERCHANT_UPI_ID || 'dummyupi@ybl',
        merchantName: process.env.MERCHANT_NAME || 'City Shop Demo',
        merchantCode: process.env.MERCHANT_CODE || '0000',
      });
    }
    return NextResponse.json({ success: true, settings });
  } catch (error) {
    console.error('Error fetching payment settings:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PUT(request) {
  const { error } = await requirePermission(request, 'settings');
  if (error) return error;

  await connectDB();

  try {
    const data = await request.json();
    
    const updateFields = {};
    if (data.phonepeEnabled !== undefined) updateFields.phonepeEnabled = Boolean(data.phonepeEnabled);
    if (data.phonepeActiveEnv !== undefined) {
      updateFields.phonepeActiveEnv = (data.phonepeActiveEnv === 'LIVE' || data.phonepeActiveEnv === 'PRODUCTION') ? 'LIVE' : 'TEST';
      updateFields.phonepeEnv = updateFields.phonepeActiveEnv === 'LIVE' ? 'PRODUCTION' : 'SANDBOX';
    } else if (data.phonepeEnv !== undefined) {
      updateFields.phonepeEnv = data.phonepeEnv === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';
      updateFields.phonepeActiveEnv = updateFields.phonepeEnv === 'PRODUCTION' ? 'LIVE' : 'TEST';
    }

    // Dedicated Test Mode credentials
    if (data.phonepeTestMerchantId !== undefined) updateFields.phonepeTestMerchantId = String(data.phonepeTestMerchantId).trim();
    if (data.phonepeTestSaltKey !== undefined) updateFields.phonepeTestSaltKey = String(data.phonepeTestSaltKey).trim();
    if (data.phonepeTestSaltIndex !== undefined) updateFields.phonepeTestSaltIndex = String(data.phonepeTestSaltIndex).trim();

    // Dedicated Live / Production Mode credentials
    if (data.phonepeLiveMerchantId !== undefined) updateFields.phonepeLiveMerchantId = String(data.phonepeLiveMerchantId).trim();
    if (data.phonepeLiveSaltKey !== undefined) updateFields.phonepeLiveSaltKey = String(data.phonepeLiveSaltKey).trim();
    if (data.phonepeLiveSaltIndex !== undefined) updateFields.phonepeLiveSaltIndex = String(data.phonepeLiveSaltIndex).trim();

    // Fallbacks & legacy sync
    if (data.phonepeMerchantId !== undefined && !updateFields.phonepeLiveMerchantId && !updateFields.phonepeTestMerchantId) {
      updateFields.phonepeMerchantId = String(data.phonepeMerchantId).trim();
    }
    if (data.phonepeSaltKey !== undefined && !updateFields.phonepeLiveSaltKey && !updateFields.phonepeTestSaltKey) {
      updateFields.phonepeSaltKey = String(data.phonepeSaltKey).trim();
    }
    if (data.phonepeSaltIndex !== undefined && !updateFields.phonepeLiveSaltIndex && !updateFields.phonepeTestSaltIndex) {
      updateFields.phonepeSaltIndex = String(data.phonepeSaltIndex).trim();
    }

    if (data.upiId !== undefined) updateFields.upiId = data.upiId;
    if (data.merchantName !== undefined) updateFields.merchantName = data.merchantName;
    if (data.merchantCode !== undefined) updateFields.merchantCode = data.merchantCode;
    if (data.showDeliveryTagline !== undefined) updateFields.showDeliveryTagline = Boolean(data.showDeliveryTagline);
    if (data.deliveryTaglineText !== undefined) updateFields.deliveryTaglineText = data.deliveryTaglineText;
    if (data.deliveryTaglineIcon !== undefined) updateFields.deliveryTaglineIcon = data.deliveryTaglineIcon;
    if (data.deliveryTaglineColor !== undefined) updateFields.deliveryTaglineColor = data.deliveryTaglineColor;
    if (data.infoSectionHeading !== undefined) updateFields.infoSectionHeading = data.infoSectionHeading;
    if (data.infoSectionIcon !== undefined) updateFields.infoSectionIcon = data.infoSectionIcon;
    if (data.infoSectionColor !== undefined) updateFields.infoSectionColor = data.infoSectionColor;
    if (data.showTrustBadges !== undefined) updateFields.showTrustBadges = Boolean(data.showTrustBadges);
    if (Array.isArray(data.trustBadges)) {
      updateFields.trustBadges = data.trustBadges.map(b => ({
        iconType: b.iconType === 'image' ? 'image' : 'icon',
        icon: b.icon || 'ShieldCheck',
        image: b.image || '',
        title: b.title || '',
        subtitle: b.subtitle || '',
        color: b.color || '#16a34a',
        isActive: b.isActive !== false
      }));
    }
    if (data.catalogFilterSettings !== undefined) {
      updateFields.catalogFilterSettings = data.catalogFilterSettings;
    }
    if (data.recentlyViewedSettings !== undefined) {
      updateFields.recentlyViewedSettings = {
        badgeText: data.recentlyViewedSettings?.badgeText || 'Pick Up Where You Left Off',
        title: data.recentlyViewedSettings?.title || 'Recently Viewed by You',
        subtitle: data.recentlyViewedSettings?.subtitle || 'Products you browsed during your recent visits'
      };
    }
    if (data.supportPhone !== undefined) updateFields.supportPhone = data.supportPhone;
    if (data.whatsappNumber !== undefined) updateFields.whatsappNumber = data.whatsappNumber;
    if (data.supportEmail !== undefined) updateFields.supportEmail = data.supportEmail;
    if (data.enableAiHelp !== undefined) updateFields.enableAiHelp = Boolean(data.enableAiHelp);

    if (data.relatedProductsSettings !== undefined) {
      updateFields.relatedProductsSettings = {
        badgeText: data.relatedProductsSettings?.badgeText || 'Handpicked Recommendations',
        title: data.relatedProductsSettings?.title || 'You Might Also Like',
        subtitle: data.relatedProductsSettings?.subtitle || 'Curated choices and similar gifts loved by customers'
      };
    }

    const settings = await PaymentSetting.findOneAndUpdate(
      {},
      { $set: updateFields },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    return NextResponse.json({ success: true, settings, message: 'Settings updated successfully' });
  } catch (error) {
    console.error('Error updating payment settings:', error);
    return NextResponse.json({ success: false, message: 'Failed to update settings' }, { status: 500 });
  }
}
