import { pool } from "../../config/db";
import { USER_ROLE } from "../../types";
import type { JwtUserPayload } from "../../types/express";
import { AppError } from "../../utils/AppError";
import type {
  ICreateEventPayload,
  IEventRecord,
  IEventWithOrganizer,
  IUpdateEventPayload,
} from "./event.interface";

interface IEventWithOrganizerRow extends IEventRecord {
  organizer_user_id: number;
  organizer_name: string;
  organizer_email: string;
}

const EVENT_COLUMNS = `
  id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id,
  created_at, updated_at
`;

/**
 * Creates a new event owned by the authenticated organizer.
 */
const createEventIntoDB = async (
  organizerId: number,
  payload: ICreateEventPayload
): Promise<IEventRecord> => {
  const result = await pool.query<IEventRecord>(
    `
      INSERT INTO events (
        title, description, category, date, location,
        total_seats, available_seats, price, organizer_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
      RETURNING ${EVENT_COLUMNS}
    `,
    [
      payload.title,
      payload.description,
      payload.category,
      payload.date,
      payload.location,
      payload.total_seats,
      payload.price,
      organizerId,
    ]
  );

  const event = result.rows[0];
  if (!event) {
    throw new Error("Failed to create event");
  }
  return event;
};

/**
 * Lists all events, optionally filtering by case-insensitive title/description match.
 */
const getAllEventsFromDB = async (
  search?: string
): Promise<IEventRecord[]> => {
  if (search && search.trim().length > 0) {
    const pattern = `%${search.trim()}%`;
    const result = await pool.query<IEventRecord>(
      `
        SELECT ${EVENT_COLUMNS}
        FROM events
        WHERE title ILIKE $1 OR description ILIKE $1
        ORDER BY created_at DESC, id DESC
      `,
      [pattern]
    );
    return result.rows;
  }

  const result = await pool.query<IEventRecord>(
    `
      SELECT ${EVENT_COLUMNS}
      FROM events
      ORDER BY created_at DESC, id DESC
    `
  );
  return result.rows;
};

/**
 * Retrieves a single event by ID along with its organizer's public details.
 */
const getSingleEventFromDB = async (
  eventId: number
): Promise<IEventWithOrganizer> => {
  const result = await pool.query<IEventWithOrganizerRow>(
    `
      SELECT
        e.id, e.title, e.description, e.category, e.date, e.location,
        e.total_seats, e.available_seats, e.price, e.organizer_id,
        e.created_at, e.updated_at,
        u.id AS organizer_user_id,
        u.name AS organizer_name,
        u.email AS organizer_email
      FROM events e
      JOIN users u ON u.id = e.organizer_id
      WHERE e.id = $1
      LIMIT 1
    `,
    [eventId]
  );

  const row = result.rows[0];
  if (!row) {
    throw new AppError(404, "Event not found");
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    date: row.date,
    location: row.location,
    total_seats: row.total_seats,
    available_seats: row.available_seats,
    price: row.price,
    organizer_id: row.organizer_id,
    organizer: {
      id: row.organizer_user_id,
      name: row.organizer_name,
      email: row.organizer_email,
    },
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
};

/**
 * Updates an event owned by the authenticated organizer, recalculating available_seats
 * when total_seats changes.
 */
const updateEventIntoDB = async (
  eventId: number,
  user: JwtUserPayload,
  getValidatedPayload: () => IUpdateEventPayload
): Promise<IEventRecord> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query<IEventRecord>(
      `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`,
      [eventId]
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new AppError(404, "Event not found");
    }

    if (
      user.role !== USER_ROLE.organizer ||
      existing.organizer_id !== user.id
    ) {
      throw new AppError(
        403,
        "Forbidden: You are not allowed to update this event"
      );
    }

    const payload = getValidatedPayload();
    const setClauses: string[] = [];
    const values: unknown[] = [];

    const addField = (column: string, value: unknown): void => {
      values.push(value);
      setClauses.push(`${column} = $${values.length}`);
    };

    if (payload.title !== undefined) addField("title", payload.title);
    if (payload.description !== undefined) {
      addField("description", payload.description);
    }
    if (payload.category !== undefined) addField("category", payload.category);
    if (payload.date !== undefined) addField("date", payload.date);
    if (payload.location !== undefined) addField("location", payload.location);
    if (payload.price !== undefined) addField("price", payload.price);

    if (payload.total_seats !== undefined) {
      const soldResult = await client.query<{ sold: number }>(
        `
          SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold
          FROM bookings
          WHERE event_id = $1 AND status = 'confirmed'
        `,
        [eventId]
      );
      const sold = soldResult.rows[0]?.sold ?? 0;
      const newAvailableSeats = payload.total_seats - sold;

      if (newAvailableSeats < 0) {
        throw new AppError(
          400,
          `total_seats cannot be lower than the ${sold} confirmed tickets already sold`
        );
      }

      addField("total_seats", payload.total_seats);
      addField("available_seats", newAvailableSeats);
    }

    setClauses.push("updated_at = CURRENT_TIMESTAMP");
    values.push(eventId);

    const updatedResult = await client.query<IEventRecord>(
      `
        UPDATE events
        SET ${setClauses.join(", ")}
        WHERE id = $${values.length}
        RETURNING ${EVENT_COLUMNS}
      `,
      values
    );

    const updated = updatedResult.rows[0];
    if (!updated) {
      throw new Error("Failed to update event");
    }

    await client.query("COMMIT");
    return updated;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Deletes an event owned by the authenticated organizer when no confirmed bookings exist.
 */
const deleteEventFromDB = async (
  eventId: number,
  user: JwtUserPayload
): Promise<void> => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query<{
      id: number;
      organizer_id: number;
    }>("SELECT id, organizer_id FROM events WHERE id = $1 FOR UPDATE", [
      eventId,
    ]);

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new AppError(404, "Event not found");
    }

    if (
      user.role !== USER_ROLE.organizer ||
      existing.organizer_id !== user.id
    ) {
      throw new AppError(
        403,
        "Forbidden: You are not allowed to delete this event"
      );
    }

    const confirmedResult = await client.query<{ id: number }>(
      `
        SELECT id
        FROM bookings
        WHERE event_id = $1 AND status = 'confirmed'
        LIMIT 1
      `,
      [eventId]
    );

    if (confirmedResult.rows.length > 0) {
      throw new AppError(
        400,
        "Cannot delete event with active confirmed bookings"
      );
    }

    await client.query("DELETE FROM events WHERE id = $1", [eventId]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventIntoDB,
  deleteEventFromDB,
};
