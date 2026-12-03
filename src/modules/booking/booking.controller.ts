import type { Request, Response } from "express";
import type { ValidationErrorDetail } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import {
  assertJsonObject,
  parsePositiveIntId,
  throwIfValidationErrors,
  validatePositiveInt32,
} from "../../utils/validation";
import type { ICreateBookingPayload } from "./booking.interface";
import { bookingService } from "./booking.service";

const validateCreateBookingBody = (rawBody: unknown): ICreateBookingPayload => {
  const body = assertJsonObject(rawBody);
  const errors: ValidationErrorDetail[] = [];

  const eventId = validatePositiveInt32(
    body.event_id,
    "event_id",
    errors,
    "event_id must be a positive integer"
  );
  const ticketsBooked = validatePositiveInt32(
    body.tickets_booked,
    "tickets_booked",
    errors,
    "Must be at least 1"
  );

  throwIfValidationErrors(errors);

  return {
    event_id: eventId!,
    tickets_booked: ticketsBooked!,
  };
};

const createBooking = async (req: Request, res: Response): Promise<void> => {
  const input = validateCreateBookingBody(req.body);
  const result = await bookingService.createBookingIntoDB(req.user!.id, input);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Tickets booked successfully",
    data: result,
  });
};

const getUserBookings = async (req: Request, res: Response): Promise<void> => {
  const result = await bookingService.getUserBookingsFromDB(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: result,
  });
};

const cancelBooking = async (req: Request, res: Response): Promise<void> => {
  const bookingId = parsePositiveIntId(req.params.id);
  const result = await bookingService.cancelBookingFromDB(
    bookingId,
    req.user!.id
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking cancelled successfully",
    data: result,
  });
};

export const bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking,
};
