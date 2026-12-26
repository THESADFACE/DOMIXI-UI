import { AsyncFlowStatus, Result } from '../core/result.mjs';

export class EmailAddress {
  constructor(value) {
    this.value = value;
    Object.freeze(this);
  }

  static create(raw) {
    const clean = String(raw || '').trim().toLowerCase();
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(clean)) {
      return Result.fail('INVALID_EMAIL', 'auth.errorInvalidEmail');
    }
    return Result.success(new EmailAddress(clean));
  }
}

export class PasswordValue {
  constructor(value) {
    this.value = value;
    Object.freeze(this);
  }

  static create(raw) {
    const val = String(raw || '');
    if (val.length < 8) {
      return Result.fail('WEAK_PASSWORD', 'auth.errorWeakPassword');
    }
    return Result.success(new PasswordValue(val));
  }
}

function deterministicHex(input) {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const p1 = ((h1 >>> 0).toString(16)).padStart(8, '0');
  const p2 = ((h2 >>> 0).toString(16)).padStart(8, '0');
  return `${p1}${p2}${p1.split('').reverse().join('')}`;
}

export class LocalFirebaseReadyAuthRepository {
  async signIn(email, _password) {
    const subjectId = `dmx_${deterministicHex(email.value)}`;
    return Result.success(
      Object.freeze({
        uid: `uid_${subjectId.slice(4, 20)}`,
        displayName: email.value.split('@')[0],
        email: email.value,
        pseudonymousSubjectId: subjectId,
        bearerToken: `dev-token:${subjectId}`,
      }),
    );
  }

  async signUp(displayName, email, _password) {
    const cleanName = String(displayName || '').trim();
    if (!cleanName) {
      return Result.fail('EMPTY_DISPLAY_NAME', 'auth.errorEmptyName');
    }
    const subjectId = `dmx_${deterministicHex(email.value)}`;
    return Result.success(
      Object.freeze({
        uid: `uid_${subjectId.slice(4, 20)}`,
        displayName: cleanName,
        email: email.value,
        pseudonymousSubjectId: subjectId,
        bearerToken: `dev-token:${subjectId}`,
      }),
    );
  }

  async signOut() {}
}

export class AuthController {
  constructor(repository = new LocalFirebaseReadyAuthRepository()) {
    this._repository = repository;
    this.mode = 'signin';
    this.status = AsyncFlowStatus.IDLE;
    this.session = null;
    this.errorKey = null;
    this.invalidField = null;
  }

  setMode(mode) {
    this.mode = mode === 'signup' ? 'signup' : 'signin';
    this.errorKey = null;
    this.invalidField = null;
  }

  toggleMode() {
    this.setMode(this.mode === 'signin' ? 'signup' : 'signin');
  }

  clearError(field = null) {
    if (!field || this.invalidField === field) {
      this.errorKey = null;
      this.invalidField = null;
    }
  }

  async submit({ displayName = '', email = '', password = '' }) {
    this.status = AsyncFlowStatus.LOADING;
    this.errorKey = null;
    this.invalidField = null;

    if (this.mode === 'signup' && !String(displayName || '').trim()) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = 'auth.errorEmptyName';
      this.invalidField = 'displayName';
      return Result.fail('EMPTY_DISPLAY_NAME', 'auth.errorEmptyName');
    }

    const emailRes = EmailAddress.create(email);
    if (!emailRes.ok) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = emailRes.failure.messageKey;
      this.invalidField = 'email';
      return emailRes;
    }
    const passRes = PasswordValue.create(password);
    if (!passRes.ok) {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = passRes.failure.messageKey;
      this.invalidField = 'password';
      return passRes;
    }

    const res =
      this.mode === 'signin'
        ? await this._repository.signIn(emailRes.value, passRes.value)
        : await this._repository.signUp(displayName, emailRes.value, passRes.value);

    if (res.ok) {
      this.session = res.value;
      this.status = AsyncFlowStatus.SUCCESS;
    } else {
      this.status = AsyncFlowStatus.ERROR;
      this.errorKey = res.failure.messageKey;
      this.invalidField = res.failure.code === 'EMPTY_DISPLAY_NAME' ? 'displayName' : null;
    }
    return res;
  }

  async signOut() {
    await this._repository.signOut();
    this.session = null;
    this.status = AsyncFlowStatus.IDLE;
    this.errorKey = null;
    this.invalidField = null;
  }
}
