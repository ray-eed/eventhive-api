import type { Request, Response } from "express";
import type { ValidationErrorDetail } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import {
  assertJsonObject,
  parsePositiveIntId,
  throwIfValidationErrors,
} from "../../utils/validation";
import type { ICreateBookingPayload } from "./booking.interface";
import { bookingService } from "./booking.service";

const validateCreateBookingBody = (rawBody: unknown): ICreateBookingPayload => {
  const body = assertJsonObject(rawBody);
  const errors: ValidationErrorDetail[] = [];

  const { event_id, tickets_booked } = body;

  if (
    typeof event_id !== "number" ||
    !Number.isInteger(event_id) ||
    event_id <= 0
  ) {
    errors.push({
      field: "event_id",
      message: "event_id must be a positive integer",
    });
  }

  if (
    typeof tickets_booked !== "number" ||
    !Number.isInteger(tickets_booked) ||
    tickets_booked <= 0
  ) {
    errors.push({
      field: "tickets_booked",
      message: "Must be at least 1",
    });
  }

  throwIfValidationErrors(errors);

  return {
    event_id: event_id as number,
    tickets_booked: tickets_booked as number,
  };
};

/**
 * POST /api/v1/bookings
 */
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

/**
 * GET /api/v1/bookings
 */
const getUserBookings = async (req: Request, res: Response): Promise<void> => {
  const result = await bookingService.getUserBookingsFromDB(req.user!.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: result,
  });
};

/**
 * PATCH /api/v1/bookings/:id/cancel
 */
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
