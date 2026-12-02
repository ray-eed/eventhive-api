import type { Response } from "express";

type TResponse<T> = {
  statusCode: number;
  success: boolean;
  message: string;
  data?: T;
};

/**
 * Sends a standardized JSON API response matching the EventHive response contract.
 */
const sendResponse = <T>(res: Response, payload: TResponse<T>): void => {
  const body: {
    success: boolean;
    message: string;
    data?: T;
  } = {
    success: payload.success,
    message: payload.message,
  };

  if (payload.data !== undefined) {
    body.data = payload.data;
  }

  res.status(payload.statusCode).json(body);
};

export default sendResponse;
