# react-native-nitro-zlib

高性能、100% Node.js 兼容的 React Native Zlib 模块，基于 [Nitro Modules](https://nitro.margelo.com) 和 Rust 实现。

[![license](https://img.shields.io/badge/license-ISC-blue.svg)]()
[![platform](https://img.shields.io/badge/platform-ios%20%7C%20android%20%7C%20macCatalyst-lightgrey.svg)]()
[![compatibility](https://img.shields.io/badge/Node.js-100%25%20zlib-green.svg)]()

## 🌟 特性

-   🚀 **极高性能**: 核心逻辑使用 Rust (`flate2`、`brotli`、`zstd`、`crc32fast` crates) 编写，通过 Nitro Modules 直接桥接 C++，无 JSI 序列化开销。
-   适配 **Node.js Zlib API**: 旨在提供与 Node.js 环境一致的 API 体验。
-   📦 **全算法支持**: 支持 Deflate, Inflate, Gzip, Gunzip, Unzip (自动识别), Brotli, **LZO (miniLZO)** 以及 **Zstandard (zstd)**。
-   ♻️ **流式支持 (Streams)**: 完全支持 `Readable`, `Writable` 及 `.pipe()` 操作。
-   💠 **同步 & 异步**: 提供同步 (`Sync`) 和基于回调的异步 API。
-   🛠️ **工具函数**: 内置高性能 `crc32` 计算及 Node.js 兼容常量。

## 📦 安装

依赖 `react-native-nitro-modules` `>=0.35.0 <0.38`。

```bash
yarn add react-native-nitro-zlib
# 或
npm install react-native-nitro-zlib react-native-nitro-modules
```

### iOS

最低部署目标为 **iOS 15.1**。内置 XCFramework 包含真机、模拟器以及 Mac Catalyst 切片。

```bash
cd ios && pod install
```

### Android

通过 Gradle 自动链接，已内置 `arm64-v8a`、`armeabi-v7a`、`x86`、`x86_64` 架构的预编译原生库。

## 🚀 使用指南

### 1. 同步 API (Buffer 操作)

适用于处理小文件或对延迟极其敏感的场景。

```typescript
import zlib from 'react-native-nitro-zlib';
import { Buffer } from 'buffer';

const input = Buffer.from('hello world');

// Gzip 压缩
const compressed = zlib.gzipSync(input);

// Gzip 解压
const decompressed = zlib.gunzipSync(compressed);
console.log(decompressed.toString()); // 'hello world'

// Unzip：自动识别 Gzip 或 Zlib (Deflate) 格式
const unzipped = zlib.unzipSync(compressed);

// Raw Deflate / Inflate
const rawDeflated = zlib.deflateRawSync(input);
const rawInflated = zlib.inflateRawSync(rawDeflated);

// Brotli 压缩 (Sync)
const brotliOut = zlib.brotliCompressSync(input);
const brotliIn = zlib.brotliDecompressSync(brotliOut);

// LZO 压缩 (Sync)
const lzoCompressed = zlib.lzoCompressSync(input);

// LZO 解压 (Sync)
// - 方式 A：自动探测长度 (便捷，适合未知数据)
const lzoDecompressedA = zlib.lzoDecompressSync(lzoCompressed);
// - 方式 B：指定长度 (极致优化，推荐用于 MDict 等已知长度场景)
const lzoDecompressedB = zlib.lzoDecompressSync(lzoCompressed, input.length);

// Zstandard 压缩 / 解压 (Sync)
const zstdCompressed = zlib.zstdCompressSync(input, { level: 3 });
// 也可以直接传入压缩等级
const zstdCompressedAlt = zlib.zstdCompressSync(input, 3);
const zstdDecompressed = zlib.zstdDecompressSync(zstdCompressed);
```

### 2. 异步 API (回调)

提供与 Node.js 相同的异步回调接口。所有异步 API 都会同步校验参数，并异步触发回调。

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

### 3. 流式 API (Streams)

适用于处理大文件，支持管道操作。

```typescript
import zlib from 'react-native-nitro-zlib';
// 或者配合其他 Transform 流使用

const gzip = zlib.createGzip();
const gunzip = zlib.createGunzip();

gzip.pipe(gunzip).on('data', (chunk) => {
  console.log('解压数据块:', chunk);
});

gzip.write('这是流式压缩的数据');
gzip.end();

// 其他流工厂方法：
// createDeflate, createInflate, createDeflateRaw, createInflateRaw,
// createUnzip, createBrotliCompress, createBrotliDecompress,
// createZstdCompress, createZstdDecompress
const zstd = zlib.createZstdCompress({ level: 3 });
const unzstd = zlib.createZstdDecompress();
zstd.pipe(unzstd).on('data', (chunk) => {
  console.log('解压 zstd 数据块:', chunk);
});
```

流实例同样支持 Node.js 兼容的控制方法：`flush(kind?, callback?)`、`params(level, strategy, callback)`、`reset()` 和 `close(callback?)`。

### 4. 工具方法

```typescript
import zlib from 'react-native-nitro-zlib';
import { Buffer } from 'buffer';

// 计算 CRC32（可选的 startCrc 取值范围为 0..4294967295）
const crc = zlib.crc32(Buffer.from('Hello World'));
console.log('CRC32:', crc.toString(16)); // 4a17b156

// 访问常量
console.log(zlib.constants.Z_BEST_COMPRESSION); // 9
console.log(zlib.constants.BROTLI_PARAM_QUALITY); // 1
console.log(zlib.constants.BROTLI_OPERATION_FINISH); // 2
```

## 📊 API 支持情况

| API | 状态 | 说明 |
| :--- | :--- | :--- |
| `deflate` / `deflateSync` | ✅ 支持 | 可通过 `windowBits` 选择 Zlib、Raw Deflate 或 Gzip |
| `deflateRaw` / `deflateRawSync` | ✅ 支持 | Raw Deflate |
| `inflate` / `inflateSync` | ✅ 支持 | 可通过 `windowBits` 选择 Zlib、Raw Deflate 或 Gzip |
| `inflateRaw` / `inflateRawSync` | ✅ 支持 | Raw Inflate |
| `gzip` / `gzipSync` | ✅ 支持 | |
| `gunzip` / `gunzipSync` | ✅ 支持 | |
| `unzip` / `unzipSync` | ✅ 支持 | 自动识别 Gzip 与 Zlib (Deflate) |
| `brotliCompress` / `brotliCompressSync` | ✅ 支持 | 使用 `params[BROTLI_PARAM_QUALITY]`（默认 11）与 `params[BROTLI_PARAM_LGWIN]`（默认 22） |
| `brotliDecompress` / `brotliDecompressSync` | ✅ 支持 | |
| `lzoCompress` / `lzoCompressSync` | ✅ 支持 | Raw LZO1X-1；异步形式为 `lzoCompress(buf, callback)` |
| `lzoDecompress` / `lzoDecompressSync` | ✅ 支持 | 支持可选的 `outputLength` |
| `zstdCompress` / `zstdCompressSync` | ✅ 支持 | 可选 `level`（默认 3）；同步方法接受 `number` 或 `{ level }` |
| `zstdDecompress` / `zstdDecompressSync` | ✅ 支持 | |
| `crc32` | ✅ 支持 | 可选 `startCrc`，取值为 `0..4294967295` 的整数 |
| `constants` | ✅ 支持 | Zlib 与 Brotli 常量 |
| `createDeflate` / `createInflate` / `createDeflateRaw` / `createInflateRaw` | ✅ 支持 | Stream Factory |
| `createGzip` / `createGunzip` / `createUnzip` | ✅ 支持 | Stream Factory；`createUnzip` 自动识别 Gzip 与 Zlib |
| `createBrotliCompress` / `createBrotliDecompress` | ✅ 支持 | Stream Factory |
| `createZstdCompress` / `createZstdDecompress` | ✅ 支持 | Stream Factory |
| `Deflate`, `Inflate`, `DeflateRaw`, `InflateRaw`, `Gzip`, `Gunzip`, `Unzip`, `BrotliCompress`, `BrotliDecompress`, `ZstdCompress`, `ZstdDecompress` | ✅ 支持 | 模块导出的流类 |
| `Zlib` 流方法：`flush`、`params`、`reset`、`close` | ✅ 支持 | Node.js 兼容的流控制方法 |

## 🛠️ 技术细节

该项目包含四个主要部分：

1.  **Rust 核心 (`rust-bundle/`，crate `rust_c_zlib`)**: 封装了 `flate2`（Zlib、Gzip、Raw Deflate）、`brotli`、`zstd` 以及 `crc32fast`。
2.  **C++ 核心 (`cpp/`、`3rd/minilzo-2.10/`)**: 集成了 `miniLZO`（源码内置），提供高速 LZO 压缩/解压，并通过 C++ 桥接层（`HybridZlib`、`HybridZlibStream`）暴露接口。
3.  **Nitro 桥接 (`nitrogen/generated/`)**: 由 Nitro Modules 自动生成的 C++/Swift/Kotlin 接口。
4.  **TypeScript 层 (`src/`)**: 符合 Node.js 规范的 JavaScript 接口，通过 `stream` 包别名使用 `readable-stream` 提供流支持。

Rust 原生产物通过 `rust-bundle/build_all.sh` 构建，并使用 `npm run copy-clib` 复制到包内（iOS XCFramework、Android `.so` 文件以及 macOS `.a` 静态库）。

## 📄 开源协议

ISC
