import 'dart:typed_data';
import '../../../../core/result/result.dart';
import '../entities/raw_pcm_buffer.dart';

/// Pure-Dart 16-bit mono RIFF/WAVE encoder & strict validator/decoder.
/// Used strictly on-device for local Instant Replay, .wav upload, and A/B Replay
/// (Rule #4: 0 bytes of raw audio ever leave the device).
abstract final class WavCodec {
  static const int maxWavBytes = 15 * 1024 * 1024;
  static const Set<int> supportedSampleRates = {16000, 22050, 44100, 48000};

  /// Encodes normalized [-1.0, 1.0] mono PCM samples into a 16-bit RIFF/WAVE byte array.
  static Uint8List encodePcmToWav(
    Float64List samples, {
    int sampleRateHz = 16000,
  }) {
    final len = samples.length;
    final byteData = ByteData(44 + len * 2);

    void writeAscii(int offset, String value) {
      for (var i = 0; i < value.length; i++) {
        byteData.setUint8(offset + i, value.codeUnitAt(i));
      }
    }

    writeAscii(0, 'RIFF');
    byteData.setUint32(4, 36 + len * 2, Endian.little);
    writeAscii(8, 'WAVE');
    writeAscii(12, 'fmt ');
    byteData.setUint32(16, 16, Endian.little); // PCM fmt chunk size
    byteData.setUint16(20, 1, Endian.little); // AudioFormat = 1 (PCM)
    byteData.setUint16(22, 1, Endian.little); // NumChannels = 1 (mono)
    byteData.setUint32(24, sampleRateHz, Endian.little);
    byteData.setUint32(28, sampleRateHz * 2, Endian.little); // ByteRate
    byteData.setUint16(32, 2, Endian.little); // BlockAlign
    byteData.setUint16(34, 16, Endian.little); // BitsPerSample
    writeAscii(36, 'data');
    byteData.setUint32(40, len * 2, Endian.little);

    for (var i = 0; i < len; i++) {
      final raw = samples[i];
      final clamped = raw.isFinite ? raw.clamp(-1.0, 1.0) : 0.0;
      final scaled =
          clamped < 0 ? (clamped * 0x8000).round() : (clamped * 0x7fff).round();
      byteData.setInt16(
        44 + i * 2,
        scaled.clamp(-32768, 32767),
        Endian.little,
      );
    }

    return byteData.buffer.asUint8List();
  }

  /// Linearly resamples mono PCM so duration is preserved when normalizing
  /// sample rates to schema-compliant values (16000 / 22050 / 44100 / 48000 Hz).
  static Float64List resampleLinear(
    Float64List input, {
    required int fromRate,
    required int toRate,
  }) {
    if (input.isEmpty || fromRate <= 0 || toRate <= 0 || fromRate == toRate) {
      return Float64List.fromList(input);
    }
    final outLength = ((input.length * toRate) / fromRate).round();
    if (outLength <= 0) return Float64List(0);

    final output = Float64List(outLength);
    final ratio = fromRate / toRate;
    for (var i = 0; i < outLength; i++) {
      final srcPos = i * ratio;
      final idx0 = srcPos.floor();
      final idx1 = idx0 + 1 < input.length ? idx0 + 1 : input.length - 1;
      final frac = srcPos - idx0;
      output[i] = input[idx0] * (1.0 - frac) + input[idx1] * frac;
    }
    return output;
  }

  /// Strictly validates and decodes a 16-bit mono/stereo RIFF/WAVE file into [RawPcmBuffer].
  static Result<RawPcmBuffer, AppFailure> decodeWavBytes(Uint8List bytes) {
    if (bytes.length < 44 || bytes.length > maxWavBytes) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'INVALID_WAV_SIZE',
          messageKey: 'guard.summaryBlocked',
        ),
      );
    }

    final view = ByteData.sublistView(bytes);
    String readFourCc(int offset) => String.fromCharCodes([
          view.getUint8(offset),
          view.getUint8(offset + 1),
          view.getUint8(offset + 2),
          view.getUint8(offset + 3),
        ]);

    if (readFourCc(0) != 'RIFF' || readFourCc(8) != 'WAVE') {
      return const FailureResult(
        AudioQualityFailure(
          code: 'INVALID_WAV_HEADER',
          messageKey: 'guard.summaryBlocked',
        ),
      );
    }

    int? audioFormat;
    int? numChannels;
    int? sampleRateHz;
    int? bitsPerSample;
    var dataOffset = -1;
    var dataSize = 0;

    var offset = 12;
    while (offset + 8 <= bytes.length) {
      final chunkId = readFourCc(offset);
      final chunkSize = view.getUint32(offset + 4, Endian.little);
      final chunkDataStart = offset + 8;

      if (chunkId == 'fmt ' && chunkSize >= 16 && chunkDataStart + 16 <= bytes.length) {
        audioFormat = view.getUint16(chunkDataStart, Endian.little);
        numChannels = view.getUint16(chunkDataStart + 2, Endian.little);
        sampleRateHz = view.getUint32(chunkDataStart + 4, Endian.little);
        bitsPerSample = view.getUint16(chunkDataStart + 14, Endian.little);
      } else if (chunkId == 'data') {
        dataOffset = chunkDataStart;
        final remaining = bytes.length - dataOffset;
        dataSize = chunkSize < remaining ? chunkSize : remaining;
      }

      if (audioFormat != null && dataOffset >= 0) break;
      offset = chunkDataStart + chunkSize + (chunkSize.isOdd ? 1 : 0);
    }

    if (audioFormat != 1 ||
        bitsPerSample != 16 ||
        numChannels == null ||
        numChannels < 1 ||
        numChannels > 2 ||
        sampleRateHz == null ||
        sampleRateHz < 8000) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'UNSUPPORTED_WAV_FORMAT',
          messageKey: 'guard.summaryBlocked',
        ),
      );
    }

    if (dataOffset < 0 || dataSize < 2 * numChannels) {
      return const FailureResult(
        AudioQualityFailure(
          code: 'MISSING_WAV_DATA',
          messageKey: 'guard.summaryBlocked',
        ),
      );
    }

    final frameCount = dataSize ~/ (2 * numChannels);
    final rawSamples = Float64List(frameCount);
    for (var i = 0; i < frameCount; i++) {
      var mono = 0.0;
      for (var ch = 0; ch < numChannels; ch++) {
        final sampleOffset = dataOffset + (i * numChannels + ch) * 2;
        mono += view.getInt16(sampleOffset, Endian.little) / 0x8000;
      }
      rawSamples[i] = mono / numChannels;
    }

    final normalizedRate =
        supportedSampleRates.contains(sampleRateHz) ? sampleRateHz : 16000;
    final normalizedSamples = normalizedRate == sampleRateHz
        ? rawSamples
        : resampleLinear(
            rawSamples,
            fromRate: sampleRateHz,
            toRate: normalizedRate,
          );

    return Success(
      RawPcmBuffer(samples: normalizedSamples, sampleRateHz: normalizedRate),
    );
  }
}
