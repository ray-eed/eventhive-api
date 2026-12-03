import type { Request, Response } from "express";
import { AppError, type ValidationErrorDetail } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import {
  MAX_NUMERIC_10_2_CENTS,
  assertJsonObject,
  parsePositiveIntId,
  throwIfValidationErrors,
  validatePositiveInt32,
} from "../../utils/validation";
import type {
  ICreateEventPayload,
  IUpdateEventPayload,
} from "./event.interface";
import { eventService } from "./event.service";

const validateNonEmptyString = (
  value: unknown,
  field: string,
  errors: ValidationErrorDetail[],
  maxLength?: number
): string | undefined => {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push({ field, message: `${field} is required` });
    return undefined;
  }
  const trimmed = value.trim();
  if (maxLength !== undefined && trimmed.length > maxLength) {
    errors.push({
      field,
      message: `${field} must be at most ${maxLength} characters`,
    });
    return undefined;
  }
  return trimmed;
};

const ISO_DATE_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:[Zz]|[+-]\d{2}:\d{2})?)?$/;

const validateDateField = (
  value: unknown,
  errors: ValidationErrorDetail[]
): Date | undefined => {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push({ field: "date", message: "date is required" });
    return undefined;
  }

  const trimmed = value.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) {
    errors.push({ field: "date", message: "date must be a valid ISO date" });
    return undefined;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    errors.push({ field: "date", message: "date must be a valid ISO date" });
    return undefined;
  }

  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = match[6] !== undefined ? Number(match[6]) : 0;
    if (hour > 23 || minute > 59 || second > 59) {
      errors.push({ field: "date", message: "date must be a valid ISO date" });
      return undefined;
    }
  }

  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    errors.push({ field: "date", message: "date must be a valid ISO date" });
    return undefined;
  }
  return new Date(timestamp);
};

const validateTotalSeats = (
  value: unknown,
  errors: ValidationErrorDetail[]
): number | undefined => {
  return validatePositiveInt32(
    value,
    "total_seats",
    errors,
    "total_seats must be a positive integer"
  );
};

const validatePrice = (
  value: unknown,
  errors: ValidationErrorDetail[]
): number | undefined => {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    Math.round(value * 100) > MAX_NUMERIC_10_2_CENTS
  ) {
    errors.push({
      field: "price",
      message: "price must be a non-negative number up to 99999999.99",
    });
    return undefined;
  }
  return value;
};

const validateCreateEventBody = (rawBody: unknown): ICreateEventPayload => {
  const body = assertJsonObject(rawBody);
  const errors: ValidationErrorDetail[] = [];

  const title = validateNonEmptyString(body.title, "title", errors, 255);
  const description = validateNonEmptyString(
    body.description,
    "description",
    errors
  );
  const category = validateNonEmptyString(
    body.category,
    "category",
    errors,
    100
  );
  const date = validateDateField(body.date, errors);
  const location = validateNonEmptyString(body.location, "location", errors);
  const totalSeats = validateTotalSeats(body.total_seats, errors);
  const price = validatePrice(body.price, errors);

  throwIfValidationErrors(errors);

  return {
    title: title!,
    description: description!,
    category: category!,
    date: date!,
    location: location!,
    total_seats: totalSeats!,
    price: price!,
  };
};

const validateUpdateEventBody = (rawBody: unknown): IUpdateEventPayload => {
  const body = assertJsonObject(rawBody);
  const errors: ValidationErrorDetail[] = [];
  const updateData: IUpdateEventPayload = {};

  if (body.title !== undefined) {
    const title = validateNonEmptyString(body.title, "title", errors, 255);
    if (title !== undefined) updateData.title = title;
  }
  if (body.description !== undefined) {
    const description = validateNonEmptyString(
      body.description,
      "description",
      errors
    );
    if (description !== undefined) updateData.description = description;
  }
  if (body.category !== undefined) {
    const category = validateNonEmptyString(
      body.category,
      "category",
      errors,
      100
    );
    if (category !== undefined) updateData.category = category;
  }
  if (body.date !== undefined) {
    const date = validateDateField(body.date, errors);
    if (date !== undefined) updateData.date = date;
  }
  if (body.location !== undefined) {
    const location = validateNonEmptyString(body.location, "location", errors);
    if (location !== undefined) updateData.location = location;
  }
  if (body.total_seats !== undefined) {
    const totalSeats = validateTotalSeats(body.total_seats, errors);
    if (totalSeats !== undefined) updateData.total_seats = totalSeats;
  }
  if (body.price !== undefined) {
    const price = validatePrice(body.price, errors);
    if (price !== undefined) updateData.price = price;
  }

  throwIfValidationErrors(errors);

  if (Object.keys(updateData).length === 0) {
    throw new AppError(400, "Validation Error", [
      { field: "body", message: "At least one updatable field is required" },
    ]);
  }

  return updateData;
};

const createEvent = async (req: Request, res: Response): Promise<void> => {
  const input = validateCreateEventBody(req.body);
  const result = await eventService.createEventIntoDB(req.user!.id, input);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Event created successfully",
    data: result,
  });
};

const getAllEvents = async (req: Request, res: Response): Promise<void> => {
  const search =
    typeof req.query.search === "string" ? req.query.search : undefined;
  const result = await eventService.getAllEventsFromDB(search);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Events retrieved successfully",
    data: result,
  });
};

const getSingleEvent = async (req: Request, res: Response): Promise<void> => {
  const eventId = parsePositiveIntId(req.params.id);
  const result = await eventService.getSingleEventFromDB(eventId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event retrieved successfully",
    data: result,
  });
};

const updateEvent = async (req: Request, res: Response): Promise<void> => {
  const eventId = parsePositiveIntId(req.params.id);
  const result = await eventService.updateEventIntoDB(eventId, req.user!, () =>
    validateUpdateEventBody(req.body)
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event updated successfully",
    data: result,
  });
};

const deleteEvent = async (req: Request, res: Response): Promise<void> => {
  const eventId = parsePositiveIntId(req.params.id);
  await eventService.deleteEventFromDB(eventId, req.user!);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event deleted successfully",
    data: null,
  });
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
