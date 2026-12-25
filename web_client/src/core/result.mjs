export class AppFailure {
  constructor(code, messageKey) {
    this.code = code;
    this.messageKey = messageKey;
    Object.freeze(this);
  }
}

export class Result {
  constructor(ok, value, failure) {
    this.ok = ok;
    this.value = value;
    this.failure = failure;
    Object.freeze(this);
  }

  static success(value) {
    return new Result(true, value, null);
  }

  static fail(code, messageKey) {
    return new Result(false, null, new AppFailure(code, messageKey));
  }
}

export const AsyncFlowStatus = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  QUEUED_OFFLINE: 'queuedOffline',
  SUCCESS: 'success',
  ERROR: 'error',
});
