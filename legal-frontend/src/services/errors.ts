export class NotFoundError extends Error {
  constructor() {
    super("That record could not be found.");
    this.name = "NotFoundError";
  }
}
