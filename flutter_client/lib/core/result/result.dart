/// Unified Result & Failure hierarchy (Rule #3: no silent catch or ambiguous null).
sealed class Result<T, F extends AppFailure> {
  const Result();

  bool get isSuccess => this is Success<T, F>;
  bool get isFailure => this is FailureResult<T, F>;

  R fold<R>({
    required R Function(T value) onSuccess,
    required R Function(F failure) onFailure,
  }) {
    return switch (this) {
      Success<T, F>(value: final v) => onSuccess(v),
      FailureResult<T, F>(failure: final f) => onFailure(f),
    };
  }
}

final class Success<T, F extends AppFailure> extends Result<T, F> {
  const Success(this.value);
  final T value;
}

final class FailureResult<T, F extends AppFailure> extends Result<T, F> {
  const FailureResult(this.failure);
  final F failure;
}

/// Async UI state contract required by Rule #5 (all 5 explicit states).
enum AsyncFlowStatus {
  idle,
  loading,
  queuedOffline,
  success,
  error,
}

sealed class AppFailure {
  const AppFailure({required this.code, required this.messageKey});
  final String code;
  final String messageKey;
}

final class ValidationFailure extends AppFailure {
  const ValidationFailure({required super.code, required super.messageKey});
}

final class AuthFailure extends AppFailure {
  const AuthFailure({required super.code, required super.messageKey});
}

final class AudioQualityFailure extends AppFailure {
  const AudioQualityFailure({required super.code, required super.messageKey});
}

final class PrivacyViolationFailure extends AppFailure {
  const PrivacyViolationFailure({required super.code, required super.messageKey});
}

final class NetworkSyncFailure extends AppFailure {
  const NetworkSyncFailure({required super.code, required super.messageKey});
}

final class AiServiceFailure extends AppFailure {
  const AiServiceFailure({required super.code, required super.messageKey});
}
