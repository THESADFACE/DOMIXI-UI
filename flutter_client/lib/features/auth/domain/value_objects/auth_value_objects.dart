import '../../../../core/result/result.dart';

/// Immutable email Value Object enforcing format invariant.
final class EmailAddress {
  EmailAddress._(this.value);
  final String value;

  static final RegExp _pattern =
      RegExp(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

  static Result<EmailAddress, ValidationFailure> create(String raw) {
    final trimmed = raw.trim().toLowerCase();
    if (!_pattern.hasMatch(trimmed)) {
      return const FailureResult(
        ValidationFailure(
          code: 'INVALID_EMAIL',
          messageKey: 'auth.errorInvalidEmail',
        ),
      );
    }
    return Success(EmailAddress._(trimmed));
  }
}

/// Immutable password Value Object enforcing minimum length invariant.
final class PasswordValue {
  PasswordValue._(this.value);
  final String value;

  static Result<PasswordValue, ValidationFailure> create(String raw) {
    if (raw.length < 8) {
      return const FailureResult(
        ValidationFailure(
          code: 'WEAK_PASSWORD',
          messageKey: 'auth.errorWeakPassword',
        ),
      );
    }
    return Success(PasswordValue._(raw));
  }
}

/// Pseudonymous identifier strictly matching `voice_feature_payload.schema.json`.
final class PseudonymousSubjectId {
  PseudonymousSubjectId._(this.value);
  final String value;

  static final RegExp _pattern = RegExp(r'^[a-zA-Z0-9_-]{16,128}$');

  static Result<PseudonymousSubjectId, ValidationFailure> create(String raw) {
    if (!_pattern.hasMatch(raw)) {
      return const FailureResult(
        ValidationFailure(
          code: 'INVALID_SUBJECT_ID',
          messageKey: 'auth.errorInvalidSubjectId',
        ),
      );
    }
    return Success(PseudonymousSubjectId._(raw));
  }
}
