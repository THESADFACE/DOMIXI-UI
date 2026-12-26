import 'dart:js_interop';
import 'package:flutter/foundation.dart';
import '../../../../core/result/result.dart';
import '../../domain/codecs/wav_codec.dart';
import '../../domain/entities/raw_pcm_buffer.dart';
import '../../domain/interfaces/live_audio_platform_bridge.dart';

@JS('DomixiWebAudio')
external _DomixiWebAudioJs? get _webAudio;

extension type _DomixiWebAudioJs._(JSObject _) implements JSObject {
  external JSBoolean isSupported();
  external JSPromise<JSString> startMic();
  external JSNumber getLiveLevel();
  external JSPromise<JSUint8Array?> stopMic();
  external void cancelMic();
  external JSPromise<JSUint8Array?> pickWavFile();
  external JSPromise<JSBoolean> playWavBytes(
    JSUint8Array bytes,
    JSFunction onProgress,
    JSFunction onEnded,
  );
  external void stopPlayback();
  external JSBoolean downloadJson(JSString filename, JSString jsonText);
}

final class WebLiveAudioPlatformBridge implements LiveAudioPlatformBridge {
  bool _recording = false;

  @override
  bool get isLiveMicSupported => _webAudio?.isSupported().toDart ?? false;

  @override
  bool get isRecording => _recording;

  @override
  double get liveInputLevel {
    if (!_recording) return 0.0;
    final bridge = _webAudio;
    if (bridge == null) return 0.0;
    return bridge.getLiveLevel().toDartDouble.clamp(0.0, 1.0);
  }

  @override
  Future<Result<bool, AppFailure>> startRecording() async {
    final bridge = _webAudio;
    if (bridge == null) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'MIC_UNAVAILABLE',
          messageKey: 'recorder.micUnsupported',
        ),
      );
    }
    try {
      final status = (await bridge.startMic().toDart).toDart;
      if (status == 'OK') {
        _recording = true;
        return const Success(true);
      }
      _recording = false;
      return FailureResult(
        AudioQualityFailure(
          code: status,
          messageKey: 'recorder.micError',
        ),
      );
    } catch (_) {
      _recording = false;
      return const FailureResult(
        AudioQualityFailure(
          code: 'MIC_ERROR',
          messageKey: 'recorder.micError',
        ),
      );
    }
  }

  @override
  Future<Result<RawPcmBuffer, AppFailure>> stopRecording() async {
    _recording = false;
    final bridge = _webAudio;
    if (bridge == null) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'MIC_UNAVAILABLE',
          messageKey: 'recorder.micUnsupported',
        ),
      );
    }
    try {
      final jsBytes = await bridge.stopMic().toDart;
      if (jsBytes == null) {
        return const FailureResult(
          AudioQualityFailure(
            code: 'EMPTY_CAPTURE',
            messageKey: 'guard.summaryBlocked',
          ),
        );
      }
      final wavBytes = jsBytes.toDart;
      return WavCodec.decodeWavBytes(wavBytes);
    } catch (_) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'EMPTY_CAPTURE',
          messageKey: 'guard.summaryBlocked',
        ),
      );
    }
  }

  @override
  Future<void> cancelRecording() async {
    _recording = false;
    _webAudio?.cancelMic();
  }

  @override
  Future<Result<Uint8List, AppFailure>> pickWavFile() async {
    final bridge = _webAudio;
    if (bridge == null) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'UNSUPPORTED',
          messageKey: 'recorder.wavUnsupported',
        ),
      );
    }
    try {
      final jsPicked = await bridge.pickWavFile().toDart;
      if (jsPicked == null) {
        return const FailureResult(
          AudioQualityFailure(
            code: 'CANCELLED',
            messageKey: 'recorder.wavCancelled',
          ),
        );
      }
      return Success(jsPicked.toDart);
    } catch (_) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'INVALID_WAV_FORMAT',
          messageKey: 'guard.summaryBlocked',
        ),
      );
    }
  }

  @override
  Future<bool> playWavBytes(
    Uint8List wavBytes, {
    required void Function(double progress) onProgress,
    required VoidCallback onCompleted,
  }) async {
    final bridge = _webAudio;
    if (bridge == null || wavBytes.isEmpty) return false;
    try {
      // Copy into a standalone Uint8List to avoid ByteBuffer sub-view offset drift.
      final standalone = Uint8List.fromList(wavBytes);
      final jsProgress = ((JSNumber p) {
        onProgress(p.toDartDouble.clamp(0.0, 1.0));
      }).toJS;
      final jsEnded = (() {
        onCompleted();
      }).toJS;
      final started =
          (await bridge.playWavBytes(standalone.toJS, jsProgress, jsEnded).toDart)
              .toDart;
      return started;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> stopPlayback() async {
    _webAudio?.stopPlayback();
  }

  @override
  bool triggerJsonDownload({
    required String filename,
    required String jsonText,
  }) {
    final bridge = _webAudio;
    if (bridge == null) return false;
    return bridge.downloadJson(filename.toJS, jsonText.toJS).toDart;
  }

  @override
  void dispose() {
    _recording = false;
    _webAudio?.cancelMic();
    _webAudio?.stopPlayback();
  }
}

LiveAudioPlatformBridge createPlatformAudioBridgeImpl() =>
    WebLiveAudioPlatformBridge();
