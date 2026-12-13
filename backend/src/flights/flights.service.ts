import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { DateTime } from 'luxon';

import { Airport, AirportDocument } from '../airports/schemas/airport.schema';
import { Flight, FlightDocument } from './schemas/flight.schema';
import { CreateFlightDto } from './dto/create-flight.dto';
import { CreateCabinDto } from './dto/create-cabin.dto';
import { UpdateCabinDto } from './dto/update-cabin.dto';
import { UpdateFlightDto } from './dto/update-flight.dto';
import { Airline, AirlineDocument } from '../airlines/schemas/airline.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import {
  FlightBooking,
  FlightBookingDocument,
} from '../flight-bookings/schemas/flight-booking.schema';
import { SearchFlightsDto } from './dto/search-flights.dto';

@Injectable()
export class FlightsService {
  private readonly logger = new Logger(FlightsService.name);

  constructor(
    @InjectModel(Flight.name)
    private readonly flightModel: Model<FlightDocument>,

    @InjectModel(Airline.name)
    private readonly airlineModel: Model<AirlineDocument>,

    @InjectModel(Airport.name)
    private readonly airportModel: Model<AirportDocument>,

    private readonly notificationsService: NotificationsService,
    private readonly paymentsService: PaymentsService,

    @InjectModel(FlightBooking.name)
    private readonly bookingModel: Model<FlightBookingDocument>,
  ) {}

  async create(dto: CreateFlightDto, assignedAirlineId: string | undefined) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException(
        'No valid airline is assigned to this moderator',
      );
    }

    const departureAirport = await this.airportModel.findById(
      dto.departureAirportId,
    );

    const arrivalAirport = await this.airportModel.findById(
      dto.arrivalAirportId,
    );

    const airline = await this.airlineModel.findById(assignedAirlineId);

    if (!airline) {
      throw new NotFoundException('Airline not found');
    }

    if (
      airline.pricePerExtraBag === undefined ||
      airline.maxExtraBagsPerPassenger === undefined
    ) {
      throw new BadRequestException(
        'Please configure the airline baggage policy before creating flights',
      );
    }

    if (!departureAirport || !arrivalAirport) {
      throw new NotFoundException('One or both airports were not found');
    }

    if (departureAirport._id.equals(arrivalAirport._id)) {
      throw new BadRequestException(
        'Departure and arrival airports must be different',
      );
    }

    const departure = DateTime.fromISO(dto.departureTime, {
      zone: departureAirport.timeZone,
    });

    const arrival = DateTime.fromISO(dto.arrivalTime, {
      zone: arrivalAirport.timeZone,
    });

    if (!departure.isValid || !arrival.isValid) {
      throw new BadRequestException('Invalid date or airport time zone');
    }

    if (departure.toUTC() <= DateTime.utc()) {
      throw new BadRequestException('Departure time must be in the future');
    }

    if (arrival.toUTC() <= departure.toUTC()) {
      throw new BadRequestException(
        'Arrival time must be after departure time',
      );
    }

    const departureDateStart = departure.startOf('day').toUTC().toJSDate();
    const departureDateEnd = departure
      .plus({ days: 1 })
      .startOf('day')
      .toUTC()
      .toJSDate();

    const existingFlight = await this.flightModel.findOne({
      airlineId: new Types.ObjectId(assignedAirlineId),
      flightNumber: dto.flightNumber.trim(),
      departureTime: {
        $gte: departureDateStart,
        $lt: departureDateEnd,
      },
    });

    if (existingFlight) {
      throw new BadRequestException(
        'A flight with this number already exists for this airline on this departure date',
      );
    }

    return this.flightModel.create({
      flightNumber: dto.flightNumber.trim(),
      airlineId: new Types.ObjectId(assignedAirlineId),
      departureAirportId: departureAirport._id,
      arrivalAirportId: arrivalAirport._id,

      departureTime: departure.toUTC().toJSDate(),
      arrivalTime: arrival.toUTC().toJSDate(),

      // Booking module compatibility
      departureAt: departure.toUTC().toJSDate(),
      extraBagPrice: airline.pricePerExtraBag,
      maxExtraBagsPerPassenger: airline.maxExtraBagsPerPassenger,

      cancellationTiers: airline.cancellationTiers.map((tier) => ({
        daysBeforeDeparture: tier.daysBeforeDeparture,
        refundPercent: tier.refundPercentage,
      })),

      status: 'Scheduled',
      cabins: [],
    });
  }

  async addCabin(
    flightId: string,
    dto: CreateCabinDto,
    assignedAirlineId: string | undefined,
  ) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException(
        'No valid airline is assigned to this moderator',
      );
    }

    if (!Types.ObjectId.isValid(flightId)) {
      throw new BadRequestException('Invalid flight ID');
    }

    const flight = await this.flightModel.findById(flightId);

    if (!flight) {
      throw new NotFoundException('Flight not found');
    }

    if (!flight.airlineId.equals(new Types.ObjectId(assignedAirlineId))) {
      throw new ForbiddenException('You do not own this flight');
    }

    if (flight.status !== 'Scheduled') {
      throw new BadRequestException(
        'Cabins can only be added to scheduled flights',
      );
    }

    const cabinAlreadyExists = flight.cabins.some(
      (cabin) => cabin.cabinClass === dto.cabinClass,
    );

    if (cabinAlreadyExists) {
      throw new BadRequestException(
        'This cabin category already exists for this flight',
      );
    }

    flight.cabins.push({
      cabinClass: dto.cabinClass,
      available: dto.capacity,
      capacity: dto.capacity,
      price: dto.price,
      freeBaggageAllowance: dto.freeBaggageAllowance,
      maxBaggageWeightKg: dto.maxBaggageWeightKg,
      freeBags: dto.freeBaggageAllowance,
      maxBagWeightKg: dto.maxBaggageWeightKg,
    });

    return flight.save();
  }

  // Cabins have no _id, so they are identified by their class (e.g. "Economy").
  // Each flight has at most one cabin per class (see addCabin).
  async updateCabin(
    flightId: string,
    cabinClass: string,
    dto: UpdateCabinDto,
    assignedAirlineId: string | undefined,
  ) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException(
        'No valid airline is assigned to this moderator',
      );
    }

    if (!Types.ObjectId.isValid(flightId)) {
      throw new BadRequestException('Invalid flight ID');
    }

    const flight = await this.flightModel.findById(flightId);

    if (!flight) {
      throw new NotFoundException('Flight not found');
    }

    if (!flight.airlineId.equals(new Types.ObjectId(assignedAirlineId))) {
      throw new ForbiddenException('You do not own this flight');
    }

    if (flight.status !== 'Scheduled') {
      throw new BadRequestException('Only scheduled flights can be edited');
    }

    const cabin = flight.cabins.find(
      (item) => item.cabinClass === cabinClass,
    );

    if (!cabin) {
      throw new NotFoundException('Cabin not found');
    }

    const bookedOrHeldSeats = cabin.capacity - cabin.available;

    if (dto.capacity !== undefined && dto.capacity < bookedOrHeldSeats) {
      throw new BadRequestException(
        'Capacity cannot be lower than seats already booked or held',
      );
    }

    if (dto.capacity !== undefined) {
      cabin.available = dto.capacity - bookedOrHeldSeats;
      cabin.capacity = dto.capacity;
    }

    if (dto.price !== undefined) {
      cabin.price = dto.price;
    }

    return flight.save();
  }

  async updateFlight(
    flightId: string,
    dto: UpdateFlightDto,
    assignedAirlineId: string | undefined,
  ) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException(
        'No valid airline is assigned to this moderator',
      );
    }

    if (!Types.ObjectId.isValid(flightId)) {
      throw new BadRequestException('Invalid flight ID');
    }

    const flight = await this.flightModel.findById(flightId);

    if (!flight) {
      throw new NotFoundException('Flight not found');
    }

    if (!flight.airlineId.equals(new Types.ObjectId(assignedAirlineId))) {
      throw new ForbiddenException('You do not own this flight');
    }

    if (flight.status !== 'Scheduled') {
      throw new BadRequestException('Only scheduled flights can be edited');
    }

    const departureAirport = await this.airportModel.findById(
      flight.departureAirportId,
    );
    const arrivalAirport = await this.airportModel.findById(
      flight.arrivalAirportId,
    );

    if (!departureAirport || !arrivalAirport) {
      throw new NotFoundException('Flight airports not found');
    }

    const previousDeparture = new Date(flight.departureTime);
    const previousArrival = new Date(flight.arrivalTime);

    const departure = DateTime.fromJSDate(flight.departureTime, {
      zone: departureAirport.timeZone,
    });

    const arrival = DateTime.fromJSDate(flight.arrivalTime, {
      zone: arrivalAirport.timeZone,
    });

    const updatedDeparture = dto.departureTime
      ? DateTime.fromISO(dto.departureTime, {
          zone: departureAirport.timeZone,
        })
      : departure;

    const updatedArrival = dto.arrivalTime
      ? DateTime.fromISO(dto.arrivalTime, {
          zone: arrivalAirport.timeZone,
        })
      : arrival;

    if (!updatedDeparture.isValid || !updatedArrival.isValid) {
      throw new BadRequestException('Invalid date or airport time zone');
    }

    if (updatedDeparture.toUTC() <= DateTime.utc()) {
      throw new BadRequestException('Departure time must be in the future');
    }

    if (updatedArrival.toUTC() <= updatedDeparture.toUTC()) {
      throw new BadRequestException(
        'Arrival time must be after departure time',
      );
    }

    flight.departureTime = updatedDeparture.toUTC().toJSDate();
    flight.departureAt = updatedDeparture.toUTC().toJSDate();
    flight.arrivalTime = updatedArrival.toUTC().toJSDate();

    const savedFlight = await flight.save();

    const scheduleChanged =
      previousDeparture.getTime() !== savedFlight.departureTime.getTime() ||
      previousArrival.getTime() !== savedFlight.arrivalTime.getTime();

    if (scheduleChanged) {
      await this.notifyScheduleChange(
        savedFlight,
        previousDeparture,
        savedFlight.departureTime,
      );
    }

    return savedFlight;
  }

  // Tells every passenger with an active booking that the flight moved.
  private async notifyScheduleChange(
    flight: FlightDocument,
    oldDeparture: Date,
    newDeparture: Date,
  ) {
    const bookings = await this.bookingModel
      .find({
        flightId: flight._id,
        status: { $in: ['CONFIRMED', 'PENDING_PAYMENT'] },
      })
      .lean();

    const userIds = [
      ...new Set(bookings.map((booking) => booking.userId.toString())),
    ];

    for (const userId of userIds) {
      try {
        await this.notificationsService.notifyFlightScheduleChange(
          userId,
          flight.flightNumber,
          oldDeparture,
          newDeparture,
        );
      } catch (error) {
        // The schedule change is already saved; a failed notification should not undo it.
        this.logger.warn(
          `Could not notify user ${userId} about flight ${flight.flightNumber}: ${String(error)}`,
        );
      }
    }
  }

  async cancelFlight(
    flightId: string,
    assignedAirlineId: string | undefined,
  ) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException('No valid airline is assigned');
    }

    if (!Types.ObjectId.isValid(flightId)) {
      throw new BadRequestException('Invalid flight ID');
    }

    const flight = await this.flightModel.findById(flightId);

    if (!flight) {
      throw new NotFoundException('Flight not found');
    }

    if (!flight.airlineId.equals(new Types.ObjectId(assignedAirlineId))) {
      throw new ForbiddenException('You do not own this flight');
    }

    if (flight.status !== 'Scheduled') {
      throw new BadRequestException('Only scheduled flights can be cancelled');
    }

    const cancelledFlight = await this.flightModel.findOneAndUpdate(
      { _id: flightId, status: 'Scheduled' },
      { $set: { status: 'Cancelled' } },
      { new: true },
    );

    if (!cancelledFlight) {
      throw new BadRequestException(
        'Flight is already cancelled or unavailable',
      );
    }

    const bookings = await this.bookingModel.find({
      flightId: new Types.ObjectId(flightId),
      status: { $in: ['CONFIRMED', 'PENDING_PAYMENT'] },
    });

    let cancelledBookings = 0;
    let refundedBookings = 0;

    for (const booking of bookings) {
      const wasConfirmed = booking.status === 'CONFIRMED';

      const cancelledBooking = await this.bookingModel.findOneAndUpdate(
        { _id: booking._id, status: booking.status },
        {
          $set: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
            ...(wasConfirmed
              ? {
                  refundPercent: 100,
                  refundAmount: booking.totalPrice,
                  refundStatus: 'PENDING',
                }
              : {}),
          },
        },
        { new: true },
      );

      if (!cancelledBooking) continue;

      cancelledBookings++;

      if (wasConfirmed) {
        if (booking.paymentIntentId) {
          await this.paymentsService.refundBooking(
            booking._id,
            booking.paymentIntentId,
            booking.totalPrice,
          );
          refundedBookings++;
        } else {
          await this.bookingModel.updateOne(
            { _id: booking._id },
            { $set: { refundStatus: 'FAILED' } },
          );
        }
      } else if (booking.paymentIntentId) {
        await this.paymentsService.cancelIntent(booking.paymentIntentId);
      }

      await this.notificationsService.notifyBookingCancelled(
        booking.userId.toString(),
        booking.reference ?? booking._id.toString(),
        'flight',
        wasConfirmed ? booking.totalPrice : undefined,
      );
    }

    return {
      message: 'Flight cancelled successfully',
      flightId,
      status: cancelledFlight.status,
      cancelledBookings,
      refundedBookings,
    };
  }

  async getAirlineFlights(assignedAirlineId: string | undefined) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException('Invalid airline assignment');
    }

    return this.flightModel
      .find({
        airlineId: new Types.ObjectId(assignedAirlineId),
      })
      .populate('airlineId')
      .populate('departureAirportId')
      .populate('arrivalAirportId')
      .sort({ departureTime: 1 })
      .lean();
  }

  async getFlightBookings(
    flightId: string,
    assignedAirlineId: string | undefined,
  ) {
    if (!assignedAirlineId || !Types.ObjectId.isValid(assignedAirlineId)) {
      throw new ForbiddenException('Invalid airline assignment');
    }

    if (!Types.ObjectId.isValid(flightId)) {
      throw new BadRequestException('Invalid flight ID');
    }

    const flight = await this.flightModel.findById(flightId);

    if (!flight) throw new NotFoundException('Flight not found');

    if (!flight.airlineId.equals(new Types.ObjectId(assignedAirlineId))) {
      throw new ForbiddenException('You do not own this flight');
    }

    return this.bookingModel
      .find({
        flightId: new Types.ObjectId(flightId),
        status: { $in: ['CONFIRMED', 'COMPLETED', 'CANCELLED'] },
      })
      .lean();
  }

  async exportPassengers(
    flightId: string,
    assignedAirlineId: string | undefined,
  ) {
    const bookings = await this.getFlightBookings(
      flightId,
      assignedAirlineId,
    );

    return bookings.flatMap((booking) =>
      booking.passengers.map((passenger) => ({
        bookingReference: booking.reference ?? booking._id.toString(),
        fullName: passenger.fullName,
        dateOfBirth: passenger.dateOfBirth,
        passportNumber: passenger.passportNumber,
        cabinClass: booking.cabinClass,
      })),
    );
  }

  async searchFlights(dto: SearchFlightsDto) {
    if (dto.from.toUpperCase() === dto.to.toUpperCase()) {
      throw new BadRequestException(
        'Departure and arrival airports must differ',
      );
    }

    if (dto.returnDate && dto.returnDate < dto.departureDate) {
      throw new BadRequestException(
        'Return date must be after departure date',
      );
    }

    if (
      dto.minPrice !== undefined &&
      dto.maxPrice !== undefined &&
      dto.minPrice > dto.maxPrice
    ) {
      throw new BadRequestException(
        'Minimum price cannot exceed maximum price',
      );
    }

    const passengers = dto.adults + dto.children + dto.infants;

    const departureAirport = await this.airportModel.findOne({
      iataCode: dto.from.toUpperCase(),
    });

    const arrivalAirport = await this.airportModel.findOne({
      iataCode: dto.to.toUpperCase(),
    });

    if (!departureAirport || !arrivalAirport) {
      throw new NotFoundException('Airport not found');
    }

    const start = DateTime.fromISO(dto.departureDate, {
      zone: departureAirport.timeZone,
    }).startOf('day');

    if (!start.isValid) {
      throw new BadRequestException('Invalid departure date');
    }

    const end = start.plus({ days: 1 });

    const flights = await this.flightModel
      .find({
        departureAirportId: departureAirport._id,
        arrivalAirportId: arrivalAirport._id,
        status: 'Scheduled',
        departureTime: {
          $gte: start.toUTC().toJSDate(),
          $lt: end.toUTC().toJSDate(),
        },
      })
      .populate('airlineId')
      .populate('departureAirportId')
      .populate('arrivalAirportId')
      .lean();

    // ACC-15: flights of an airline an admin deactivated are hidden from search.
    const results = flights
      .filter((flight) => (flight.airlineId as any)?.isActive !== false)
      .map((flight) => {
        const cabins = flight.cabins.filter(
          (cabin) =>
            cabin.available >= passengers &&
            (!dto.cabinClass || cabin.cabinClass === dto.cabinClass) &&
            (dto.minPrice === undefined || cabin.price >= dto.minPrice) &&
            (dto.maxPrice === undefined || cabin.price <= dto.maxPrice),
        );

        return cabins.length ? { ...flight, cabins } : null;
      })
      .filter((flight) => flight !== null);

    const direction = dto.sortOrder === 'desc' ? -1 : 1;

    results.sort((a, b) => {
      if (dto.sortBy === 'price') {
        return (
          (Math.min(...a.cabins.map((c) => c.price)) -
            Math.min(...b.cabins.map((c) => c.price))) *
          direction
        );
      }
      return (
        (new Date(a.departureTime).getTime() -
          new Date(b.departureTime).getTime()) *
        direction
      );
    });

    let returnFlights: typeof results = [];

    if (dto.returnDate) {
      const returnStart = DateTime.fromISO(dto.returnDate, {
        zone: arrivalAirport.timeZone,
      }).startOf('day');

      if (!returnStart.isValid) {
        throw new BadRequestException('Invalid return date');
      }

      const returnEnd = returnStart.plus({ days: 1 });

      const found = await this.flightModel
        .find({
          departureAirportId: arrivalAirport._id,
          arrivalAirportId: departureAirport._id,
          status: 'Scheduled',
          departureTime: {
            $gte: returnStart.toUTC().toJSDate(),
            $lt: returnEnd.toUTC().toJSDate(),
          },
        })
        .populate('airlineId')
        .populate('departureAirportId')
        .populate('arrivalAirportId')
        .lean();

      returnFlights = found
        .map((flight) => {
          const cabins = flight.cabins.filter(
            (cabin) =>
              cabin.available >= passengers &&
              (!dto.cabinClass || cabin.cabinClass === dto.cabinClass) &&
              (dto.minPrice === undefined || cabin.price >= dto.minPrice) &&
              (dto.maxPrice === undefined || cabin.price <= dto.maxPrice),
          );
          return cabins.length ? { ...flight, cabins } : null;
        })
        .filter((flight) => flight !== null);
    }

    return {
      tripType: dto.returnDate ? 'ROUND_TRIP' : 'ONE_WAY',
      outboundFlights: results,
      ...(dto.returnDate ? { returnFlights } : {}),
    };
  }

  async getFlightDetails(flightId: string) {
    if (!Types.ObjectId.isValid(flightId)) {
      throw new BadRequestException('Invalid flight ID');
    }

    const flight = await this.flightModel
      .findOne({ _id: flightId, status: 'Scheduled' })
      .populate('airlineId')
      .populate('departureAirportId')
      .populate('arrivalAirportId')
      .lean();

    if (!flight) {
      throw new NotFoundException('Flight not found');
    }

    return flight;
  }
}