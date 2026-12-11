import { BadRequestException } from '@nestjs/common';
import { PassengerDto } from './dto/passenger.dto';

export interface PricingRules {
  cabinPrice: number;
  maxBagWeightKg: number;
  extraBagPrice: number;
  maxExtraBags: number;
}

export function priceBooking(rules: PricingRules, passengers: PassengerDto[], seats: number) {
  if (passengers.length !== seats) {
    throw new BadRequestException('Enter one passenger for each seat');
  }

  let baggageFee = 0;
  for (const p of passengers) {
    if (p.extraBags > rules.maxExtraBags) {
      throw new BadRequestException(`${p.fullName}: at most ${rules.maxExtraBags} extra bags allowed`);
    }
    if (p.extraBags > 0 && p.extraBagWeightKg > rules.maxBagWeightKg) {
      throw new BadRequestException(`${p.fullName}: each bag can weigh at most ${rules.maxBagWeightKg} kg`);
    }
    baggageFee += p.extraBags * rules.extraBagPrice;
  }

  const cabinTotal = rules.cabinPrice * seats;
  return { cabinTotal, baggageFee, total: cabinTotal + baggageFee };
}
