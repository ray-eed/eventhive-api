import { pool } from "../../config/db";
import { AppError } from "../../utils/AppError";
import type {
  BookingStatus,
  IBookingRecord,
  ICreateBookingPayload,
  IUserBookingItem,
} from "./booking.interface";

interface IEventLockRow {
  id: number;
  date: Date;
  available_seats: number;
  price: string;
  organizer_id: number;
}

interface IUserBookingRow {
  id: number;
  tickets_booked: number;
  total_price: string;
  status: BookingStatus;
  created_at: Date;
  event_id: number;
  event_title: string;
  event_date: Date;
  event_location: string;
}

interface ICancelBookingLockRow {
  id: number;
  event_id: number;
  attendee_id: number;
  tickets_booked: number;
  status: BookingStatus;
  event_date: Date;
}

/**
 * Books tickets for an event inside a transaction, validating ownership,
 * event schedule, and available seat inventory.
 */
const createBookingIntoDB = async (
  attendeeId: number,
  payload: ICreateBookingPayload
): Promise<IBookingRecord> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const eventResult = await client.query<IEventLockRow>(
      `
        SELECT id, date, available_seats, price, organizer_id
        FROM events
        WHERE id = $1
        FOR UPDATE
      `,
      [payload.event_id]
    );

    const event = eventResult.rows[0];
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    if (event.organizer_id === attendeeId) {
      throw new AppError(
        403,
        "Forbidden: Organizers cannot book tickets for their own events"
      );
    }

    if (new Date(event.date).getTime() <= Date.now()) {
      throw new AppError(
        400,
        "Cannot book tickets for an event that has already passed"
      );
    }

    if (event.available_seats < payload.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    // Compute exact 2-decimal total in integer cents to avoid float drift.
    const priceInCents = Math.round(Number(event.price) * 100);
    const totalPrice = (
      (priceInCents * payload.tickets_booked) /
      100
    ).toFixed(2);

    await client.query(
      `
        UPDATE events
        SET available_seats = available_seats - $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `,
      [payload.tickets_booked, event.id]
    );

    const bookingResult = await client.query<IBookingRecord>(
      `
        INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
        VALUES ($1, $2, $3, $4, 'confirmed')
        RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at
      `,
      [event.id, attendeeId, payload.tickets_booked, totalPrice]
    );

    const booking = bookingResult.rows[0];
    if (!booking) {
      throw new Error("Failed to create booking");
    }

    await client.query("COMMIT");
    return booking;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Retrieves all bookings belonging to the authenticated user, newest first.
 */
const getUserBookingsFromDB = async (
  userId: number
): Promise<IUserBookingItem[]> => {
  const result = await pool.query<IUserBookingRow>(
    `
      SELECT
        b.id,
        b.tickets_booked,
        b.total_price,
        b.status,
        b.created_at,
        e.id AS event_id,
        e.title AS event_title,
        e.date AS event_date,
        e.location AS event_location
      FROM bookings b
      JOIN events e ON e.id = b.event_id
      WHERE b.attendee_id = $1
      ORDER BY b.created_at DESC, b.id DESC
    `,
    [userId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

/**
 * Cancels a booking owned by the authenticated user and restores seats to the event.
 */
const cancelBookingFromDB = async (
  bookingId: number,
  userId: number
): Promise<IBookingRecord> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const bookingResult = await client.query<ICancelBookingLockRow>(
      `
        SELECT
          b.id,
          b.event_id,
          b.attendee_id,
          b.tickets_booked,
          b.status,
          e.date AS event_date
        FROM bookings b
        JOIN events e ON e.id = b.event_id
        WHERE b.id = $1
        FOR UPDATE OF b, e
      `,
      [bookingId]
    );

    const booking = bookingResult.rows[0];
    if (!booking) {
      throw new AppError(404, "Booking not found");
    }

    if (booking.attendee_id !== userId) {
      throw new AppError(
        403,
        "Forbidden: You are not allowed to cancel this booking"
      );
    }

    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    if (new Date(booking.event_date).getTime() <= Date.now()) {
      throw new AppError(
        400,
        "Cannot cancel booking after the event has already passed"
      );
    }

    const updatedBookingResult = await client.query<IBookingRecord>(
      `
        UPDATE bookings
        SET status = 'cancelled',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at
      `,
      [booking.id]
    );

    await client.query(
      `
        UPDATE events
        SET available_seats = available_seats + $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `,
      [booking.tickets_booked, booking.event_id]
    );

    const updatedBooking = updatedBookingResult.rows[0];
    if (!updatedBooking) {
      throw new Error("Failed to cancel booking");
    }

    await client.query("COMMIT");
    return updatedBooking;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const bookingService = {
  createBookingIntoDB,
  getUserBookingsFromDB,
  cancelBookingFromDB,
};
