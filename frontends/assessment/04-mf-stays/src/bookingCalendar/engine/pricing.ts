/** Stay pricing from night occupancy — independent of calendar UI. */

import { eachNightIso, nightsBetween } from '../../utils/dates';
import { applyStayDiscounts } from './discounts';
import type { StayPricing, StayPricingInput } from './types';

export function calcStayPricing(input: StayPricingInput): StayPricing {
  const nights = nightsBetween(input.checkIn, input.checkOut);
  const overrides = input.priceOverrides ?? {};
  let grossSubtotal = 0;
  for (const night of eachNightIso(input.checkIn, input.checkOut)) {
    grossSubtotal += overrides[night] ?? input.pricePerNight;
  }
  const discounted = applyStayDiscounts({
    nights,
    checkIn: input.checkIn,
    grossSubtotal,
    discounts: input.discounts,
  });
  const cleaningFee = input.cleaningFee ?? 0;
  const rate = input.serviceFeeRate ?? 0.14;
  const serviceFee = Math.round(discounted.subtotal * rate);
  const occupancyTax = 0;
  return {
    nights,
    grossSubtotal,
    discountAmount: discounted.discountAmount,
    subtotal: discounted.subtotal,
    cleaningFee,
    serviceFee,
    occupancyTax,
    total: discounted.subtotal + cleaningFee + serviceFee + occupancyTax,
    appliedDiscounts: discounted.applied,
  };
}
