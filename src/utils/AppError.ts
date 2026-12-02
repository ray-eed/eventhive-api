export interface ValidationErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly errors?: ValidationErrorDetail[];

  constructor(
    statusCode: number,
    message: string,
    errors?: ValidationErrorDetail[]
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    if (errors !== undefined) {
      this.errors = errors;
    }
  }
}
