export class StoreError extends Error {
  constructor(code, status, message) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
    this.status = status;
  }
}
