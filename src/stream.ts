// Import using the core specifier `stream` so Node/host built-ins take precedence
// and React Native resolves `"stream": "npm:readable-stream@^4.7.0"` consistently.
// Keep this as `stream` rather than raw `readable-stream` so `instanceof` checks
// across packages (e.g. react-native-nitro-net) share the same Transform prototype.
import { Transform, TransformOptions } from 'stream';
import { NitroZlibModule, constants, createNodeError, formatReceived, validateZlibOptions } from './index';
import { HybridZlibStream } from './NitroZlib.nitro';
import { Buffer } from 'buffer';

export interface ZlibOptions extends Omit<TransformOptions, 'flush'> {
    flush?: number;
    finishFlush?: number;
    chunkSize?: number;
    windowBits?: number;
    level?: number;
    memLevel?: number;
    strategy?: number;
    dictionary?: Buffer | NodeJS.TypedArray | DataView | ArrayBuffer;
    params?: Record<number, number>; // Brotli params
}

export class Zlib extends Transform {
    private _handle?: HybridZlibStream;
    private _hadError: boolean = false;
    private _writeState: [number, number]; // [flush, finishFlush]
    private _mode: number;
    private _options: ZlibOptions;
    private _pendingChunks: Buffer[] = [];
    private _pendingLength: number = 0;
    private _hadData: boolean = false;

    constructor(options: ZlibOptions = {}, mode: number) {
        const isBrotli = mode === 7 || mode === 8;
        const validatedOpts = validateZlibOptions(options, isBrotli);
        super(validatedOpts as TransformOptions);
        this._mode = mode;
        this._options = validatedOpts;

        const defaultFlush = isBrotli ? constants.BROTLI_OPERATION_PROCESS : constants.Z_NO_FLUSH;
        const defaultFinishFlush = isBrotli ? constants.BROTLI_OPERATION_FINISH : constants.Z_FINISH;
        const flush = validatedOpts.flush ?? defaultFlush;
        const finishFlush = validatedOpts.finishFlush ?? defaultFinishFlush;
        this._writeState = [flush, finishFlush];

        // Mode 6 is Unzip (auto-detect gzip vs zlib/deflate header on first data chunk)
        if (mode !== 6) {
            const level = validatedOpts.level ?? constants.Z_DEFAULT_COMPRESSION;
            const windowBits = validatedOpts.windowBits ?? 15;
            this._handle = NitroZlibModule.createStream(mode, level, windowBits);
        }
    }

    private _initUnzipHandle(): void {
        const combined = Buffer.concat(this._pendingChunks);
        this._pendingChunks = [];
        this._pendingLength = 0;

        // Auto-detect format:
        // Gzip header starts with 0x1F, 0x8B (RFC 1952)
        // Otherwise treat as Deflate / Zlib format (RFC 1950)
        let targetMode = 1; // Mode 1 = Inflate
        if (combined.length >= 2 && combined[0] === 0x1f && combined[1] === 0x8b) {
            targetMode = 3; // Mode 3 = Gunzip
        }

        const level = this._options.level ?? constants.Z_DEFAULT_COMPRESSION;
        const windowBits = this._options.windowBits ?? 15;
        this._handle = NitroZlibModule.createStream(targetMode, level, windowBits);

        if (combined.length > 0) {
            const ab = combined.buffer.slice(combined.byteOffset, combined.byteOffset + combined.byteLength) as ArrayBuffer;
            const flushFlag = this._writeState[0];
            const result = this._handle.write(ab, flushFlag);

            if (result && result.byteLength > 0) {
                this.push(Buffer.from(result));
            }
        }
    }

    _transform(chunk: any, encoding: string, callback: (error?: Error | null, data?: any) => void): void {
        try {
            // Ensure Buffer
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding as any);
            if (buffer.length > 0) {
                this._hadData = true;
            }

            if (!this._handle) {
                this._pendingChunks.push(buffer);
                this._pendingLength += buffer.length;

                if (this._mode === 6) {
                    if (this._pendingLength >= 2) {
                        this._initUnzipHandle();
                    } else {
                        // Wait for more data to detect header
                        callback();
                        return;
                    }
                }
            } else {
                const ab = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
                const flushFlag = this._writeState[0];
                const result = this._handle.write(ab, flushFlag);

                if (result && result.byteLength > 0) {
                    this.push(Buffer.from(result));
                }
            }
            callback();
        } catch (err: any) {
            callback(err);
        }
    }

    _flush(callback: (error?: Error | null, data?: any) => void): void {
        try {
            if (!this._handle) {
                if (this._pendingLength > 0) {
                    this._initUnzipHandle();
                } else {
                    callback();
                    return;
                }
            }

            const isBrotli = this._mode === 7 || this._mode === 8;
            if (this._mode === 8 && !this._hadData) {
                const err = createNodeError(Error, 'Z_BUF_ERROR', 'unexpected end of file') as Error & { errno: number };
                err.errno = -5;
                callback(err);
                return;
            }
            const finishFlushFlag = isBrotli ? constants.Z_FINISH : this._writeState[1];
            // Write empty buffer with finish flag (rust_c_zlib uses flush == 4 for finish across all modes)
            const result = this._handle?.write(new ArrayBuffer(0), finishFlushFlag);

            if (result && result.byteLength > 0) {
                this.push(Buffer.from(result));
            }
            callback();
        } catch (err: any) {
            callback(err);
        }
    }

    public flush(kind?: number | Function, callback?: Function) {
        if (typeof kind === 'function') {
            callback = kind;
            kind = undefined;
        }
        const isBrotli = this._mode === 7 || this._mode === 8;
        if (kind === undefined) {
            kind = isBrotli ? constants.BROTLI_OPERATION_FLUSH : constants.Z_FULL_FLUSH;
        } else if (
            typeof kind !== 'number' ||
            !Number.isInteger(kind) ||
            (isBrotli ? (kind < 0 || kind > 3) : (kind < 0 || kind > 6))
        ) {
            (this as any).write(undefined, '', callback);
            return;
        }

        const ws = (this as any)._writableState as any;
        if (ws?.ended || this.destroyed) {
            if (typeof callback === 'function') {
                process.nextTick(callback);
            }
            return;
        }

        try {
            if (this._handle) {
                const nativeFlush = isBrotli && kind === constants.BROTLI_OPERATION_FLUSH
                    ? constants.Z_SYNC_FLUSH
                    : kind;
                const result = this._handle.write(new ArrayBuffer(0), nativeFlush);
                if (result && result.byteLength > 0) {
                    this.push(Buffer.from(result));
                }
            }
            if (typeof callback === 'function') {
                process.nextTick(callback);
            }
        } catch (err) {
            if (typeof callback === 'function') {
                process.nextTick(callback, err);
            } else {
                this.destroy(err as Error);
            }
        }
    }

    public params(level: number, strategy: number, callback: Function) {
        if (typeof level !== 'number' || Number.isNaN(level)) {
            throw createNodeError(
                TypeError,
                'ERR_INVALID_ARG_TYPE',
                `The "level" argument must be of type number. Received ${formatReceived(level)}`
            );
        }
        if (level < constants.Z_MIN_LEVEL || level > constants.Z_MAX_LEVEL) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "level" is out of range. It must be >= -1 and <= 9. Received ${level}`
            );
        }
        if (typeof strategy !== 'number' || Number.isNaN(strategy)) {
            throw createNodeError(
                TypeError,
                'ERR_INVALID_ARG_TYPE',
                `The "strategy" argument must be of type number. Received ${formatReceived(strategy)}`
            );
        }
        if (strategy < 0 || strategy > 4) {
            throw createNodeError(
                RangeError,
                'ERR_OUT_OF_RANGE',
                `The value of "strategy" is out of range. It must be >= 0 and <= 4. Received ${strategy}`
            );
        }
        if (typeof callback !== 'function') {
            throw createNodeError(
                TypeError,
                'ERR_INVALID_ARG_TYPE',
                `The "callback" argument must be of type function. Received ${formatReceived(callback)}`
            );
        }

        this._options.level = level;
        this._options.strategy = strategy;
        process.nextTick(callback);
    }

    public reset() {
        if (this.destroyed || (this._mode !== 6 && !this._handle)) {
            throw createNodeError(
                Error,
                'ERR_INTERNAL_ASSERTION',
                'zlib binding closed\nThis is caused by either a bug in Node.js or incorrect usage of Node.js internals.\nPlease open an issue with this stack trace at https://github.com/nodejs/node/issues\n'
            );
        }
        if (this._mode === 6) {
            this._handle = undefined;
            this._pendingChunks = [];
            this._pendingLength = 0;
        } else {
            const level = this._options.level ?? constants.Z_DEFAULT_COMPRESSION;
            const windowBits = this._options.windowBits ?? 15;
            this._handle = NitroZlibModule.createStream(this._mode, level, windowBits);
        }
    }

    public close(callback?: (err?: Error | null) => void) {
        if (typeof callback === 'function') {
            const onClose = () => {
                if (!this.writableFinished || !this.readableEnded) {
                    callback(createNodeError(Error, 'ERR_STREAM_PREMATURE_CLOSE', 'Premature close'));
                } else {
                    callback(null);
                }
            };
            if (this.destroyed) {
                process.nextTick(onClose);
            } else {
                this.once('close', onClose);
            }
        }
        this._handle = undefined;
        this.destroy();
    }
}

export class Deflate extends Zlib {
    constructor(options?: ZlibOptions) {
        super(options, 0);
    }
}

export class Inflate extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 1 = Inflate
        super(options, 1);
    }
}

export class Gzip extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 2 = Gzip
        super(options, 2);
    }
}

export class Gunzip extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 3 = Gunzip
        super(options, 3);
    }
}

export class DeflateRaw extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 4 = DeflateRaw
        super(options, 4);
    }
}

export class InflateRaw extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 5 = InflateRaw
        super(options, 5);
    }
}

export class Unzip extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 6 = Unzip
        super(options, 6);
    }
}

export class BrotliCompress extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 7 = BrotliCompress
        const opts = validateZlibOptions(options, true);
        // Map brotli params to level/windowBits if needed, or pass params via custom way?
        // Current createStream takes mode, level, windowBits.
        // Brotli uses quality (level) and windowBits (lgwin).
        // We can pass them as level/windowBits.
        // Params object in options is standard for Brotli.
        // We might need to extract them.

        // Extract standard params if present
        let quality = opts.params?.[constants.BROTLI_PARAM_QUALITY] ?? 11;
        let lgwin = opts.params?.[constants.BROTLI_PARAM_LGWIN] ?? 22;

        // Also support level/windowBits aliases if params not provided
        if (opts.level !== undefined) quality = opts.level;
        if (opts.windowBits !== undefined) lgwin = opts.windowBits;

        // Overlay modified options
        const newOptions = { ...opts, level: quality, windowBits: lgwin };

        super(newOptions, 7);
    }
}

export class BrotliDecompress extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 8 = BrotliDecompress
        super(options, 8);
    }
}

export class ZstdCompress extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 9 = ZstdCompress
        super(options, 9);
    }
}

export class ZstdDecompress extends Zlib {
    constructor(options?: ZlibOptions) {
        // Mode 10 = ZstdDecompress
        super(options, 10);
    }
}

export function createDeflate(options?: ZlibOptions) { return new Deflate(options); }
export function createInflate(options?: ZlibOptions) { return new Inflate(options); }
export function createDeflateRaw(options?: ZlibOptions) { return new DeflateRaw(options); }
export function createInflateRaw(options?: ZlibOptions) { return new InflateRaw(options); }
export function createGzip(options?: ZlibOptions) { return new Gzip(options); }
export function createGunzip(options?: ZlibOptions) { return new Gunzip(options); }
export function createUnzip(options?: ZlibOptions) { return new Unzip(options); }
export function createBrotliCompress(options?: ZlibOptions) { return new BrotliCompress(options); }
export function createBrotliDecompress(options?: ZlibOptions) { return new BrotliDecompress(options); }
export function createZstdCompress(options?: ZlibOptions) { return new ZstdCompress(options); }
export function createZstdDecompress(options?: ZlibOptions) { return new ZstdDecompress(options); }
