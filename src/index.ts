import { NitroModules } from 'react-native-nitro-modules'
import type { NitroZlib } from './NitroZlib.nitro'
import { Buffer } from 'buffer'

export const NitroZlibModule = NitroModules.createHybridObject<NitroZlib>('NitroZlib')

export const constants = {
    Z_NO_COMPRESSION: 0,
    Z_BEST_SPEED: 1,
    Z_BEST_COMPRESSION: 9,
    Z_DEFAULT_COMPRESSION: -1,
    Z_FILTERED: 1,
    Z_HUFFMAN_ONLY: 2,
    Z_RLE: 3,
    Z_FIXED: 4,
    Z_DEFAULT_STRATEGY: 0,
    Z_BINARY: 0,
    Z_TEXT: 1,
    Z_ASCII: 1,
    Z_UNKNOWN: 2,
    Z_DEFLATED: 8,
    // Flush modes
    Z_NO_FLUSH: 0,
    Z_PARTIAL_FLUSH: 1,
    Z_SYNC_FLUSH: 2,
    Z_FULL_FLUSH: 3,
    Z_FINISH: 4,
    Z_BLOCK: 5,
    Z_TREES: 6,
    BROTLI_DECODE: 8,
    BROTLI_ENCODE: 7,
    // Brotli parameters
    BROTLI_PARAM_MODE: 0,
    BROTLI_PARAM_QUALITY: 1,
    BROTLI_PARAM_LGWIN: 2,
    BROTLI_PARAM_LGBLOCK: 3,
    BROTLI_PARAM_DISABLE_LITERAL_CONTEXT_MODELING: 4,
    BROTLI_PARAM_SIZE_HINT: 5,
    BROTLI_PARAM_LARGE_WINDOW: 6,
    BROTLI_PARAM_NPOSTFIX: 7,
    BROTLI_PARAM_NDIRECT: 8,
    // Brotli operations
    BROTLI_OPERATION_PROCESS: 0,
    BROTLI_OPERATION_FLUSH: 1,
    BROTLI_OPERATION_FINISH: 2,
    BROTLI_OPERATION_EMIT_METADATA: 3,
    // Brotli modes
    BROTLI_MODE_GENERIC: 0,
    BROTLI_MODE_TEXT: 1,
    BROTLI_MODE_FONT: 2,
    // Add default compression level for convenience
    Z_MIN_WINDOWBITS: 8,
    Z_MAX_WINDOWBITS: 15,
    Z_MIN_CHUNK: 64,
    Z_MAX_CHUNK: Infinity,
    Z_DEFAULT_CHUNK: 16384,
    Z_MIN_MEMLEVEL: 1,
    Z_MAX_MEMLEVEL: 9,
    Z_DEFAULT_MEMLEVEL: 8,
    Z_MIN_LEVEL: -1,
    Z_MAX_LEVEL: 9
}

export function createNodeError(
    ErrorCtor: ErrorConstructor | TypeErrorConstructor | RangeErrorConstructor,
    code: string,
    message: string
): Error {
    const err = new ErrorCtor(message) as Error & { code: string };
    err.code = code;
    return err;
}

export function validateZlibOptions(options: any, isBrotli: boolean = false): any {
    if (options === undefined || options === null) {
        return {};
    }
    if (typeof options !== 'object') {
        throw createNodeError(
            TypeError,
            'ERR_INVALID_ARG_TYPE',
            `The "options" argument must be of type object. Received type ${typeof options}`
        );
    }
    if (options.chunkSize !== undefined) {
        if (typeof options.chunkSize !== 'number' || Number.isNaN(options.chunkSize)) {
            throw createNodeError(
                TypeError,
                'ERR_INVALID_ARG_TYPE',
                `The "options.chunkSize" property must be of type number. Received type ${typeof options.chunkSize}`
            );
        }
        if (options.chunkSize < constants.Z_MIN_CHUNK || !Number.isFinite(options.chunkSize)) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.chunkSize" is out of range. It must be >= 64. Received ${options.chunkSize}`
            );
        }
    }
    if (isBrotli) {
        if (options.flush !== undefined && (typeof options.flush !== 'number' || options.flush < 0 || options.flush > 3)) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.flush" is out of range. It must be >= 0 and <= 3. Received ${options.flush}`
            );
        }
        if (options.finishFlush !== undefined && (typeof options.finishFlush !== 'number' || options.finishFlush < 0 || options.finishFlush > 3)) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.finishFlush" is out of range. It must be >= 0 and <= 3. Received ${options.finishFlush}`
            );
        }
        return options;
    }
    if (options.level !== undefined) {
        if (typeof options.level !== 'number' || Number.isNaN(options.level) || options.level < constants.Z_MIN_LEVEL || options.level > constants.Z_MAX_LEVEL) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.level" is out of range. It must be >= -1 and <= 9. Received ${options.level}`
            );
        }
    }
    if (options.windowBits !== undefined) {
        const wb = options.windowBits;
        if (typeof wb !== 'number' || Number.isNaN(wb) || wb < -15 || (wb > -8 && wb < 8) || wb > 31) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.windowBits" is out of range. Received ${wb}`
            );
        }
    }
    if (options.memLevel !== undefined) {
        if (typeof options.memLevel !== 'number' || Number.isNaN(options.memLevel) || options.memLevel < constants.Z_MIN_MEMLEVEL || options.memLevel > constants.Z_MAX_MEMLEVEL) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.memLevel" is out of range. It must be >= 1 and <= 9. Received ${options.memLevel}`
            );
        }
    }
    if (options.strategy !== undefined) {
        if (typeof options.strategy !== 'number' || Number.isNaN(options.strategy) || options.strategy < 0 || options.strategy > 4) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.strategy" is out of range. It must be >= 0 and <= 4. Received ${options.strategy}`
            );
        }
    }
    if (options.flush !== undefined) {
        if (typeof options.flush !== 'number' || Number.isNaN(options.flush) || options.flush < 0 || options.flush > 6) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.flush" is out of range. It must be >= 0 and <= 6. Received ${options.flush}`
            );
        }
    }
    if (options.finishFlush !== undefined) {
        if (typeof options.finishFlush !== 'number' || Number.isNaN(options.finishFlush) || options.finishFlush < 0 || options.finishFlush > 6) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "options.finishFlush" is out of range. It must be >= 0 and <= 6. Received ${options.finishFlush}`
            );
        }
    }
    return options;
}

export function formatReceived(val: any): string {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return `type string ('${val}')`;
    if (typeof val === 'number') return `type number (${val})`;
    if (typeof val === 'boolean') return `type boolean (${val})`;
    return `type ${typeof val}`;
}

// Helper to ensure input is ArrayBuffer
function toArrayBuffer(data: any, argName: string = 'buffer', allowArrayBuffer: boolean = true): ArrayBuffer {
    if (Buffer.isBuffer(data)) {
        return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    }
    if (ArrayBuffer.isView(data)) {
        return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    }
    if (allowArrayBuffer && data instanceof ArrayBuffer) {
        return data;
    }
    if (typeof data === 'string') {
        const buf = Buffer.from(data);
        return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    }
    const expected = allowArrayBuffer
        ? 'type string or an instance of Buffer, TypedArray, DataView, or ArrayBuffer'
        : 'type string or an instance of Buffer, TypedArray, or DataView';
    throw createNodeError(
        TypeError,
        'ERR_INVALID_ARG_TYPE',
        `The "${argName}" argument must be of ${expected}. Received ${formatReceived(data)}`
    );
}

// Sync APIs
export function deflateSync(buf: any, options?: any): Buffer {
    const opts = validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    const level = opts.level ?? -1;
    const windowBits = opts.windowBits ?? 15;
    const result = NitroZlibModule.deflateSync(buffer, level, windowBits);
    return Buffer.from(result);
}

export function deflateRawSync(buf: any, options?: any): Buffer {
    const opts = validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    const level = opts.level ?? -1;
    const result = NitroZlibModule.deflateRawSync(buffer, level);
    return Buffer.from(result);
}

export function gzipSync(buf: any, options?: any): Buffer {
    const opts = validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    const level = opts.level ?? -1;
    const result = NitroZlibModule.gzipSync(buffer, level);
    return Buffer.from(result);
}

function wrapNativeZlibError(err: any, mode: 'inflate' | 'inflateRaw' | 'gunzip' | 'brotli'): Error {
    if (err && typeof err === 'object' && 'code' in err && err.code) {
        return err as Error;
    }
    if (mode === 'brotli') {
        return createNodeError(Error, 'ERR__ERROR_FORMAT_PADDING_2', 'Decompression failed');
    }
    const msg = mode === 'inflateRaw' ? 'invalid block type' : 'incorrect header check';
    const wrapped = createNodeError(Error, 'Z_DATA_ERROR', msg) as Error & { errno: number };
    wrapped.errno = -3;
    return wrapped;
}

export function inflateSync(buf: any, options?: any): Buffer {
    const opts = validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    const windowBits = opts.windowBits ?? 15;
    try {
        const result = NitroZlibModule.inflateSync(buffer, windowBits);
        return Buffer.from(result);
    } catch (err) {
        throw wrapNativeZlibError(err, 'inflate');
    }
}

export function inflateRawSync(buf: any, options?: any): Buffer {
    validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    try {
        const result = NitroZlibModule.inflateRawSync(buffer);
        return Buffer.from(result);
    } catch (err) {
        throw wrapNativeZlibError(err, 'inflateRaw');
    }
}

export function gunzipSync(buf: any, options?: any): Buffer {
    validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    try {
        const result = NitroZlibModule.gunzipSync(buffer);
        return Buffer.from(result);
    } catch (err) {
        throw wrapNativeZlibError(err, 'gunzip');
    }
}

export function unzipSync(buf: any, options?: any): Buffer {
    validateZlibOptions(options);
    const buffer = toArrayBuffer(buf);
    const view = new Uint8Array(buffer);
    // Gzip magic number: 0x1F, 0x8B
    if (view.length >= 2 && view[0] === 0x1f && view[1] === 0x8b) {
        return gunzipSync(buf, options);
    }
    // Default to inflate (zlib/deflate)
    return inflateSync(buf, options);
}

// Async APIs (Mocked with Sync for now)
function asyncWrapper(fn: Function, args: any[], cbIndex: number, isBrotli: boolean = false) {
    const callback = args[cbIndex];
    if (typeof callback !== 'function') {
        throw createNodeError(
            TypeError,
            'ERR_INVALID_ARG_TYPE',
            `The "callback" argument must be of type function. Received ${formatReceived(callback)}`
        );
    }

    const buf = args[0];
    const options = cbIndex === 2 ? args[1] : {};
    validateZlibOptions(options, isBrotli);
    toArrayBuffer(buf, 'chunk', false);

    // Use setImmediate or setTimeout to simulate async
    setTimeout(() => {
        try {
            const res = fn(buf, options);
            callback(null, res);
        } catch (e) {
            callback(e);
        }
    }, 0);
}

export function deflate(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(deflateSync, [buf, options], 1);
    } else {
        asyncWrapper(deflateSync, [buf, options, callback], 2);
    }
}

export function deflateRaw(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(deflateRawSync, [buf, options], 1);
    } else {
        asyncWrapper(deflateRawSync, [buf, options, callback], 2);
    }
}

export function gzip(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(gzipSync, [buf, options], 1);
    } else {
        asyncWrapper(gzipSync, [buf, options, callback], 2);
    }
}

export function inflate(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(inflateSync, [buf, options], 1);
    } else {
        asyncWrapper(inflateSync, [buf, options, callback], 2);
    }
}

export function inflateRaw(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(inflateRawSync, [buf, options], 1);
    } else {
        asyncWrapper(inflateRawSync, [buf, options, callback], 2);
    }
}

export function gunzip(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(gunzipSync, [buf, options], 1);
    } else {
        asyncWrapper(gunzipSync, [buf, options, callback], 2);
    }
}

export function unzip(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(unzipSync, [buf, options], 1);
    } else {
        asyncWrapper(unzipSync, [buf, options, callback], 2);
    }
}

// Brotli Sync APIs
export function brotliCompressSync(buf: any, options?: any): Buffer {
    const opts = validateZlibOptions(options, true);
    const buffer = toArrayBuffer(buf);
    const quality = opts.params?.[constants.BROTLI_PARAM_QUALITY] ?? 11;
    const windowBits = opts.params?.[constants.BROTLI_PARAM_LGWIN] ?? 22;
    const result = NitroZlibModule.brotliCompressSync(buffer, quality, windowBits);
    return Buffer.from(result);
}

export function brotliDecompressSync(buf: any, options?: any): Buffer {
    validateZlibOptions(options, true);
    const buffer = toArrayBuffer(buf);
    try {
        const result = NitroZlibModule.brotliDecompressSync(buffer);
        return Buffer.from(result);
    } catch (err) {
        throw wrapNativeZlibError(err, 'brotli');
    }
}

export function lzoCompressSync(buf: any): Buffer {
    const buffer = toArrayBuffer(buf);
    const result = NitroZlibModule.lzoCompressSync(buffer);
    return Buffer.from(result);
}

export function lzoDecompressSync(buf: any, outputLength?: number): Buffer {
    const buffer = toArrayBuffer(buf);
    const result = NitroZlibModule.lzoDecompressSync(buffer, outputLength);
    return Buffer.from(result);
}

export function brotliCompress(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(brotliCompressSync, [buf, options], 1, true);
    } else {
        asyncWrapper(brotliCompressSync, [buf, options, callback], 2, true);
    }
}

export function brotliDecompress(buf: any, options: any, callback?: any) {
    if (typeof options === 'function') {
        asyncWrapper(brotliDecompressSync, [buf, options], 1, true);
    } else {
        asyncWrapper(brotliDecompressSync, [buf, options, callback], 2, true);
    }
}

export function lzoCompress(buf: any, callback: any) {
    asyncWrapper(lzoCompressSync, [buf, callback], 1);
}

export function lzoDecompress(buf: any, outputLength: any, callback?: any) {
    if (typeof outputLength === 'function') {
        asyncWrapper(lzoDecompressSync, [buf, outputLength], 1);
    } else {
        asyncWrapper(lzoDecompressSync, [buf, outputLength, callback], 2);
    }
}

export function crc32(buf: any, startCrc: number = 0): number {
    const buffer = toArrayBuffer(buf, 'data', false);
    if (startCrc !== undefined) {
        if (typeof startCrc !== 'number' || Number.isNaN(startCrc)) {
            throw createNodeError(
                TypeError,
                'ERR_INVALID_ARG_TYPE',
                `The "value" argument must be of type number. Received ${startCrc === null ? 'null' : typeof startCrc}`
            );
        }
        if (!Number.isInteger(startCrc) || startCrc < 0 || startCrc > 0xffffffff) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "value" is out of range. It must be >= 0 && <= 4294967295. Received ${startCrc}`
            );
        }
    }
    return NitroZlibModule.crc32(buffer, startCrc);
}

// Zstandard (zstd) APIs
export interface ZstdOptions {
    level?: number;
}

export function zstdCompressSync(buf: any, optionsOrLevel?: number | ZstdOptions): Buffer {
    const buffer = toArrayBuffer(buf);
    let level: number | undefined;
    if (typeof optionsOrLevel === 'number') {
        level = optionsOrLevel;
    } else if (typeof optionsOrLevel === 'object' && optionsOrLevel !== null) {
        level = optionsOrLevel.level;
    }
    const result = NitroZlibModule.zstdCompressSync(buffer, level);
    return Buffer.from(result);
}

export function zstdDecompressSync(buf: any): Buffer {
    const buffer = toArrayBuffer(buf);
    const result = NitroZlibModule.zstdDecompressSync(buffer);
    return Buffer.from(result);
}

export function zstdCompress(buf: any, optionsOrCb: any, callback?: any) {
    if (typeof optionsOrCb === 'function') {
        asyncWrapper(zstdCompressSync, [buf, optionsOrCb], 1);
    } else {
        asyncWrapper(zstdCompressSync, [buf, optionsOrCb, callback], 2);
    }
}

export function zstdDecompress(buf: any, optionsOrCb: any, callback?: any) {
    if (typeof optionsOrCb === 'function') {
        asyncWrapper(zstdDecompressSync, [buf, optionsOrCb], 1);
    } else {
        asyncWrapper(zstdDecompressSync, [buf, optionsOrCb, callback], 2);
    }
}

// Stream APIs
export * from './stream';
import * as streams from './stream';

export default {
    deflate,
    deflateSync,
    deflateRaw,
    deflateRawSync,
    gzip,
    gzipSync,
    inflate,
    inflateSync,
    inflateRaw,
    inflateRawSync,
    gunzip,
    gunzipSync,
    unzip,
    unzipSync,
    brotliCompress,
    brotliCompressSync,
    brotliDecompress,
    brotliDecompressSync,
    lzoCompress,
    lzoCompressSync,
    lzoDecompress,
    lzoDecompressSync,
    zstdCompress,
    zstdCompressSync,
    zstdDecompress,
    zstdDecompressSync,
    crc32,
    constants,
    // Stream exports
    createDeflate: streams.createDeflate,
    createInflate: streams.createInflate,
    createDeflateRaw: streams.createDeflateRaw,
    createInflateRaw: streams.createInflateRaw,
    createGzip: streams.createGzip,
    createGunzip: streams.createGunzip,
    createUnzip: streams.createUnzip,
    createBrotliCompress: streams.createBrotliCompress,
    createBrotliDecompress: streams.createBrotliDecompress,
    createZstdCompress: streams.createZstdCompress,
    createZstdDecompress: streams.createZstdDecompress,
    Zlib: streams.Zlib,
    // ...
    BrotliCompress: streams.BrotliCompress,
    BrotliDecompress: streams.BrotliDecompress,
    ZstdCompress: streams.ZstdCompress,
    ZstdDecompress: streams.ZstdDecompress,
    Deflate: streams.Deflate,
    Inflate: streams.Inflate,
    Gzip: streams.Gzip,
    Gunzip: streams.Gunzip,
    DeflateRaw: streams.DeflateRaw,
    InflateRaw: streams.InflateRaw,
    Unzip: streams.Unzip
}
