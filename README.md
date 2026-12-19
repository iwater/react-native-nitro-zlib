# react-native-nitro-zlib

High-performance, 100% Node.js compatible Zlib module for React Native, powered by [Nitro Modules](https://nitro.margelo.com) and Rust.

[![license](https://img.shields.io/badge/license-ISC-blue.svg)]()
[![platform](https://img.shields.io/badge/platform-ios%20%7C%20android%20%7C%20macCatalyst-lightgrey.svg)]()
[![compatibility](https://img.shields.io/badge/Node.js-100%25%20zlib-green.svg)]()
[中文文档](./README_zh.md)

## 🌟 Features

-   🚀 **Blazing Fast**: Core logic written in Rust (`flate2`, `brotli`, `zstd`, and `crc32fast` crates), bridging directly to C++ via Nitro Modules with zero JSI serialization overhead.
-   **Node.js Zlib API**: Designed to provide a consistent API experience with the Node.js environment.
-   📦 **Full Algorithm Support**: Supports Deflate, Inflate, Gzip, Gunzip, Unzip (auto-detect), Brotli, **LZO (miniLZO)**, and **Zstandard (zstd)**.
-   ♻️ **Streaming Support**: Full support for `Readable`, `Writable`, and `.pipe()` operations.
-   💠 **Sync & Async**: Provides both synchronous (`Sync`) and callback-based asynchronous APIs.
-   🛠️ **Utilities**: Built-in high-performance `crc32` calculation and Node.js-compatible constants.

## 📦 Installation

Requires `react-native-nitro-modules` `>=0.35.0 <0.38`.

```bash
yarn add react-native-nitro-zlib
# or
npm install react-native-nitro-zlib react-native-nitro-modules
```

### iOS

Minimum deployment target is **iOS 15.1**. The bundled XCFramework includes device, simulator, and Mac Catalyst slices.

```bash
cd ios && pod install
```

### Android

Autolinked via Gradle. Prebuilt native libraries are included for `arm64-v8a`, `armeabi-v7a`, `x86`, and `x86_64`.

## 🚀 Usage Guide

### 1. Synchronous API (Buffer Operations)

Ideal for small files or latency-critical scenarios.

```typescript
import zlib from 'react-native-nitro-zlib';
import { Buffer } from 'buffer';

const input = Buffer.from('hello world');

// Gzip Compression
const compressed = zlib.gzipSync(input);

// Gzip Decompression
const decompressed = zlib.gunzipSync(compressed);
console.log(decompressed.toString()); // 'hello world'

// Unzip: auto-detects Gzip vs Zlib (Deflate)
const unzipped = zlib.unzipSync(compressed);

// Raw Deflate / Inflate
const rawDeflated = zlib.deflateRawSync(input);
const rawInflated = zlib.inflateRawSync(rawDeflated);

// Brotli Compression (Sync)
const brotliOut = zlib.brotliCompressSync(input);
const brotliIn = zlib.brotliDecompressSync(brotliOut);

// LZO Compression (Sync)
const lzoCompressed = zlib.lzoCompressSync(input);

// LZO Decompression (Sync)
// - Path A: Automatic size detection (Convenience)
const lzoDecompressedA = zlib.lzoDecompressSync(lzoCompressed);
// - Path B: Explicit size (Highly optimized for MDict/known size cases)
const lzoDecompressedB = zlib.lzoDecompressSync(lzoCompressed, input.length);

// Zstandard Compression / Decompression (Sync)
const zstdCompressed = zlib.zstdCompressSync(input, { level: 3 });
// Or pass the level directly
const zstdCompressedAlt = zlib.zstdCompressSync(input, 3);
const zstdDecompressed = zlib.zstdDecompressSync(zstdCompressed);
```

### 2. Asynchronous API (Callbacks)

Provides the same asynchronous callback interface as Node.js. All async APIs validate their arguments synchronously and invoke the callback asynchronously.

```typescript
import zlib from 'react-native-nitro-zlib';

zlib.deflate('some data', (err, buffer) => {
  if (!err) {
    console.log('Compressed buffer:', buffer);
  }
});

zlib.zstdCompress('some data', { level: 3 }, (err, buffer) => {
  if (!err) {
    console.log('Compressed zstd buffer:', buffer);
  }
});

zlib.brotliCompress('some data', { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }, (err, buffer) => {
  if (!err) {
    console.log('Compressed brotli buffer:', buffer);
  }
});
```

### 3. Streaming API (Streams)

Ideal for handling large files, supporting pipe operations.

```typescript
import zlib from 'react-native-nitro-zlib';
// Can be used with other Transform streams or Nitro streams

const gzip = zlib.createGzip();
const gunzip = zlib.createGunzip();

gzip.pipe(gunzip).on('data', (chunk) => {
  console.log('Decompressed chunk:', chunk);
});

gzip.write('This is data for streaming compression');
gzip.end();

// Other stream factories:
// createDeflate, createInflate, createDeflateRaw, createInflateRaw,
// createUnzip, createBrotliCompress, createBrotliDecompress,
// createZstdCompress, createZstdDecompress
const zstd = zlib.createZstdCompress({ level: 3 });
const unzstd = zlib.createZstdDecompress();
zstd.pipe(unzstd).on('data', (chunk) => {
  console.log('Decompressed zstd chunk:', chunk);
});
```

Stream instances also provide Node.js-compatible control methods: `flush(kind?, callback?)`, `params(level, strategy, callback)`, `reset()`, and `close(callback?)`.

### 4. Utility Methods

```typescript
import zlib from 'react-native-nitro-zlib';
import { Buffer } from 'buffer';

// Calculate CRC32 (optional startCrc in range 0..4294967295)
const crc = zlib.crc32(Buffer.from('Hello World'));
console.log('CRC32:', crc.toString(16)); // 4a17b156

// Access Constants
console.log(zlib.constants.Z_BEST_COMPRESSION); // 9
console.log(zlib.constants.BROTLI_PARAM_QUALITY); // 1
console.log(zlib.constants.BROTLI_OPERATION_FINISH); // 2
```

## 📊 API Support Status

| API | Status | Notes |
| :--- | :--- | :--- |
| `deflate` / `deflateSync` | ✅ Supported | Optional `windowBits` selects Zlib, Raw Deflate, or Gzip |
| `deflateRaw` / `deflateRawSync` | ✅ Supported | Raw Deflate |
| `inflate` / `inflateSync` | ✅ Supported | Optional `windowBits` selects Zlib, Raw Deflate, or Gzip |
| `inflateRaw` / `inflateRawSync` | ✅ Supported | Raw Inflate |
| `gzip` / `gzipSync` | ✅ Supported | |
| `gunzip` / `gunzipSync` | ✅ Supported | |
| `unzip` / `unzipSync` | ✅ Supported | Auto-detects Gzip vs Zlib (Deflate) |
| `brotliCompress` / `brotliCompressSync` | ✅ Supported | Uses `params[BROTLI_PARAM_QUALITY]` (default 11) and `params[BROTLI_PARAM_LGWIN]` (default 22) |
| `brotliDecompress` / `brotliDecompressSync` | ✅ Supported | |
| `lzoCompress` / `lzoCompressSync` | ✅ Supported | Raw LZO1X-1; async form `lzoCompress(buf, callback)` |
| `lzoDecompress` / `lzoDecompressSync` | ✅ Supported | Supports optional `outputLength` |
| `zstdCompress` / `zstdCompressSync` | ✅ Supported | Optional `level` (default 3); sync accepts `number` or `{ level }` |
| `zstdDecompress` / `zstdDecompressSync` | ✅ Supported | |
| `crc32` | ✅ Supported | Optional `startCrc` integer in `0..4294967295` |
| `constants` | ✅ Supported | Zlib & Brotli constants |
| `createDeflate` / `createInflate` / `createDeflateRaw` / `createInflateRaw` | ✅ Supported | Stream Factory |
| `createGzip` / `createGunzip` / `createUnzip` | ✅ Supported | Stream Factory; `createUnzip` auto-detects Gzip vs Zlib |
| `createBrotliCompress` / `createBrotliDecompress` | ✅ Supported | Stream Factory |
| `createZstdCompress` / `createZstdDecompress` | ✅ Supported | Stream Factory |
| `Deflate`, `Inflate`, `DeflateRaw`, `InflateRaw`, `Gzip`, `Gunzip`, `Unzip`, `BrotliCompress`, `BrotliDecompress`, `ZstdCompress`, `ZstdDecompress` | ✅ Supported | Stream classes exported by the module |
| `Zlib` stream methods: `flush`, `params`, `reset`, `close` | ✅ Supported | Node.js-compatible stream control |

## 🛠️ Technical Details

The project consists of four main components:

1.  **Rust Core (`rust-bundle/`, crate `rust_c_zlib`)**: Wraps `flate2` (Zlib, Gzip, Raw Deflate), `brotli`, `zstd`, and `crc32fast`.
2.  **C++ Core (`cpp/`, `3rd/minilzo-2.10/`)**: Integrates `miniLZO` (source included) for high-speed LZO compression and decompression, exposed through the C++ bridge (`HybridZlib`, `HybridZlibStream`).
3.  **Nitro Bridge (`nitrogen/generated/`)**: C++/Swift/Kotlin interfaces generated automatically by Nitro Modules.
4.  **TypeScript Layer (`src/`)**: Node.js-compatible JavaScript API, using `readable-stream` (mapped through the `stream` package alias) for stream support.

Native Rust artifacts are built with `rust-bundle/build_all.sh` and copied into the package with `npm run copy-clib` (iOS XCFramework, Android `.so` files, and macOS `.a`).

## 📄 License

ISC
