import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ExchangeRate,
  ExchangeRateDocument,
} from './schemas/exchange-rate.schema';

@Injectable()
export class ExchangeRateService {
  constructor(
    private readonly configService: ConfigService,
    @InjectModel(ExchangeRate.name)
    private readonly exchangeRateModel: Model<ExchangeRateDocument>,
  ) {}

  async getRates(baseCurrency: string) {
    const base = baseCurrency.trim().toUpperCase();

    if (!/^[A-Z]{3}$/.test(base)) {
      throw new BadRequestException('Invalid currency code');
    }

    const cached = await this.exchangeRateModel.findOne({ base });

    const isCacheFresh =
      cached &&
      Date.now() - new Date(cached.fetchedAt).getTime() <
        24 * 60 * 60 * 1000;

    if (isCacheFresh) {
      return cached;
    }

    try {
      const apiUrl = (
        this.configService.get<string>('FXRATES_API_URL') ||
        'https://api.fxratesapi.com'
      ).replace(/\/+$/, '');
      const apiKey = this.configService.get<string>('FXRATES_API_KEY');

      const params = new URLSearchParams({ base });

      if (apiKey) {
        params.append('api_key', apiKey);
      }

      const response = await fetch(
        `${apiUrl}/latest?${params.toString()}`,
        { signal: AbortSignal.timeout(10000) },
      );

      if (!response.ok) {
        throw new Error('Exchange-rate API request failed');
      }

      const data = await response.json();

      if (
        data?.success === false ||
        typeof data?.base !== 'string' ||
        data.base.toUpperCase() !== base ||
        !data?.rates ||
        typeof data.rates !== 'object'
      ) {
        throw new Error('Invalid exchange-rate API response');
      }

      const rates: Record<string, number> = {};

      for (const [currency, rate] of Object.entries(data.rates)) {
        const code = currency.toUpperCase();

        if (
          /^[A-Z]{3}$/.test(code) &&
          typeof rate === 'number' &&
          Number.isFinite(rate) &&
          rate > 0
        ) {
          rates[code] = rate;
        }
      }

      if (!rates[base]) {
        rates[base] = 1;
      }

      const fetchedAt = new Date();

      return await this.exchangeRateModel.findOneAndUpdate(
        { base },
        { base, rates, fetchedAt },
        { new: true, upsert: true, runValidators: true },
      );
    } catch (error) {
      if (cached) {
        return cached;
      }

      throw new ServiceUnavailableException(
        'Exchange rates are currently unavailable and no cached rates exist',
      );
    }
  }

  async convertAmount(
    amount: number,
    fromCurrency: string,
    toCurrency: string,
  ) {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new BadRequestException('Invalid amount');
    }

    const from = fromCurrency.trim().toUpperCase();
    const to = toCurrency.trim().toUpperCase();

    if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
      throw new BadRequestException('Invalid currency code');
    }

    if (from === to) {
      return amount;
    }

    const exchangeData = await this.getRates(from);
    const rate = exchangeData.rates[to];

    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) {
      throw new BadRequestException(
        `Exchange rate for ${to} is unavailable`,
      );
    }

    return Number((amount * rate).toFixed(2));
  }
}