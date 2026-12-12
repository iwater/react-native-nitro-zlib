use libc::{c_int, c_char, size_t};
use std::slice;
use std::ptr;
use std::ffi::CString;
use flate2::Compression;
// use flate2::write::{DeflateEncoder, GzEncoder};
// use flate2::read::{DeflateDecoder, GzDecoder};
use std::io::prelude::*;

#[repr(C)]
pub struct ZlibResult {
    data: *mut u8,
    len: size_t,
    error: *mut c_char,
}

fn create_success_result(buffer: Vec<u8>) -> ZlibResult {
    let mut buf = buffer.into_boxed_slice();
    let data = buf.as_mut_ptr();
    let len = buf.len();
    std::mem::forget(buf);
    ZlibResult {
        data,
        len: len as size_t,
        error: ptr::null_mut(),
    }
}

fn create_error_result(err: std::io::Error) -> ZlibResult {
    let c_str = CString::new(err.to_string()).unwrap_or_default();
    ZlibResult {
        data: ptr::null_mut(),
        len: 0,
        error: c_str.into_raw(),
    }
}

#[no_mangle]
pub extern "C" fn zlib_free_result(res: ZlibResult) {
    if !res.data.is_null() {
        unsafe {
            let _ = Box::from_raw(std::slice::from_raw_parts_mut(res.data, res.len as usize));
        }
    }
    if !res.error.is_null() {
        unsafe {
            let _ = CString::from_raw(res.error);
        }
    }
}

#[inline]
fn new_gz_encoder(compression: Compression) -> flate2::write::GzEncoder<Vec<u8>> {
    #[cfg(target_os = "macos")]
    let os = 19u8;
    #[cfg(not(target_os = "macos"))]
    let os = 3u8;
    flate2::GzBuilder::new()
        .operating_system(os)
        .write(Vec::new(), compression)
}

#[no_mangle]
pub extern "C" fn zlib_deflate_sync(data: *const u8, len: size_t, level: c_int, window_bits: c_int) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let compression = if level < 0 { Compression::default() } else { Compression::new(level as u32) };
    
    // Node.js windowBits behavior for deflate:
    // -8 to -15: Raw Deflate
    // 8 to 15: Zlib (Default)
    // 24 to 31 (16 + 8..15): Gzip
    if window_bits < 0 {
        let mut encoder = flate2::write::DeflateEncoder::new(Vec::new(), compression);
        match encoder.write_all(input) {
            Ok(_) => match encoder.finish() {
                Ok(buf) => create_success_result(buf),
                Err(e) => create_error_result(e),
            },
            Err(e) => create_error_result(e),
        }
    } else if window_bits > 15 {
        let mut encoder = new_gz_encoder(compression);
        match encoder.write_all(input) {
            Ok(_) => match encoder.finish() {
                Ok(buf) => create_success_result(buf),
                Err(e) => create_error_result(e),
            },
            Err(e) => create_error_result(e),
        }
    } else {
        let mut encoder = flate2::write::ZlibEncoder::new(Vec::new(), compression);
        match encoder.write_all(input) {
            Ok(_) => match encoder.finish() {
                Ok(buf) => create_success_result(buf),
                Err(e) => create_error_result(e),
            },
            Err(e) => create_error_result(e),
        }
    }
}

#[no_mangle]
pub extern "C" fn zlib_deflate_raw_sync(data: *const u8, len: size_t, level: c_int) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let compression = if level < 0 { Compression::default() } else { Compression::new(level as u32) };
    let mut encoder = flate2::write::DeflateEncoder::new(Vec::new(), compression);
    match encoder.write_all(input) {
        Ok(_) => match encoder.finish() {
            Ok(buf) => create_success_result(buf),
            Err(e) => create_error_result(e),
        },
        Err(e) => create_error_result(e),
    }
}

#[no_mangle]
pub extern "C" fn zlib_gzip_sync(data: *const u8, len: size_t, level: c_int) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let compression = if level < 0 { Compression::default() } else { Compression::new(level as u32) };
    let mut encoder = new_gz_encoder(compression);
    match encoder.write_all(input) {
        Ok(_) => match encoder.finish() {
            Ok(buf) => create_success_result(buf),
            Err(e) => create_error_result(e),
        },
        Err(e) => create_error_result(e),
    }
}

#[no_mangle]
pub extern "C" fn zlib_inflate_sync(data: *const u8, len: size_t, window_bits: c_int) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let mut output = Vec::new();

    // Node.js windowBits behavior for inflate:
    // -8 to -15: Raw Deflate
    // 8 to 15: Zlib (Default)
    // 24 to 31 (16 + 8..15): Gzip
    if window_bits < 0 {
        let mut decoder = flate2::read::DeflateDecoder::new(input);
        match decoder.read_to_end(&mut output) {
            Ok(_) => create_success_result(output),
            Err(e) => create_error_result(e),
        }
    } else if window_bits > 15 {
        let mut decoder = flate2::read::GzDecoder::new(input);
        match decoder.read_to_end(&mut output) {
            Ok(_) => create_success_result(output),
            Err(e) => create_error_result(e),
        }
    } else {
        let mut decoder = flate2::read::ZlibDecoder::new(input);
        match decoder.read_to_end(&mut output) {
            Ok(_) => create_success_result(output),
            Err(e) => create_error_result(e),
        }
    }
}

#[no_mangle]
pub extern "C" fn zlib_inflate_raw_sync(data: *const u8, len: size_t) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    // DeflateDecoder for "inflateRaw" (Deflate format).
    let mut decoder = flate2::read::DeflateDecoder::new(input);
    let mut output = Vec::new();
    match decoder.read_to_end(&mut output) {
        Ok(_) => create_success_result(output),
        Err(e) => create_error_result(e),
    }
}

#[no_mangle]
pub extern "C" fn zlib_gunzip_sync(data: *const u8, len: size_t) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let mut decoder = flate2::read::GzDecoder::new(input);
    let mut output = Vec::new();
    match decoder.read_to_end(&mut output) {
        Ok(_) => create_success_result(output),
        Err(e) => create_error_result(e),
    }
}
// Stream API Implementation

enum ZlibStreamMode {
    Deflate,
    Inflate,
    Gzip,
    Gunzip,
    DeflateRaw,
    InflateRaw,
    Unzip, // Aliased to Inflate/Gunzip auto-detect? flate2 specific?
}

// We need a trait to generalize over different Encoders/Decoders
// since they are different types but all implement Write.
// However, we need to access the inner Vec<u8>, which is generic.
// And finish() returns Result<Vec<u8>> which consumes self.
// Using an Enum is cleaner than Trait objects here due to generics and ownership.

// ... (Existing implementation)

// Brotli Helper Impls
#[no_mangle]
pub extern "C" fn zlib_brotli_compress_sync(data: *const u8, len: size_t, quality: c_int, window_bits: c_int) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let mut writer = brotli::CompressorWriter::new(Vec::new(), 4096, quality as u32, window_bits as u32);
    match writer.write_all(input) {
        Ok(_) => {
            // into_inner() returns the inner writer directly for Brotli, not a Result
            let buf = writer.into_inner();
            create_success_result(buf)
        },
        Err(e) => create_error_result(e),
    }
}

#[no_mangle]
pub extern "C" fn zlib_brotli_decompress_sync(data: *const u8, len: size_t) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let mut reader = brotli::Decompressor::new(input, 4096);
    let mut output = Vec::new();
    match reader.read_to_end(&mut output) {
        Ok(_) => create_success_result(output),
        Err(e) => create_error_result(e),
    }
}

// Zstd Helper Impls
#[no_mangle]
pub extern "C" fn zlib_zstd_compress_sync(data: *const u8, len: size_t, level: c_int) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let compression_level = if level <= 0 { 3 } else { level };
    match zstd::encode_all(input, compression_level) {
        Ok(buf) => create_success_result(buf),
        Err(e) => create_error_result(e),
    }
}

#[no_mangle]
pub extern "C" fn zlib_zstd_decompress_sync(data: *const u8, len: size_t) -> ZlibResult {
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    match zstd::decode_all(input) {
        Ok(buf) => create_success_result(buf),
        Err(e) => create_error_result(e),
    }
}

enum StreamContext {
    WriterDeflate(flate2::write::ZlibEncoder<Vec<u8>>),
    WriterDeflateRaw(flate2::write::DeflateEncoder<Vec<u8>>),
    WriterGzip(flate2::write::GzEncoder<Vec<u8>>),
    ReaderInflate(flate2::write::ZlibDecoder<Vec<u8>>),
    ReaderInflateRaw(flate2::write::DeflateDecoder<Vec<u8>>),
    ReaderGunzip(flate2::write::GzDecoder<Vec<u8>>),
    ReaderUnzipPending { buffer: Vec<u8> },
    WriterBrotli(brotli::CompressorWriter<Vec<u8>>),
    ReaderBrotli(brotli::DecompressorWriter<Vec<u8>>), // DecompressorWriter for write-based stream interface
    WriterZstd(zstd::stream::write::Encoder<'static, Vec<u8>>),
    ReaderZstd(zstd::stream::write::Decoder<'static, Vec<u8>>),
    Finished(Vec<u8>),
}

impl StreamContext {
    fn write_data(&mut self, data: &[u8], flush: c_int) -> std::io::Result<()> {
        match self {
            StreamContext::Finished(_) => return Ok(()),
            StreamContext::WriterDeflate(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::WriterDeflateRaw(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::WriterGzip(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::ReaderInflate(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::ReaderInflateRaw(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::ReaderGunzip(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::ReaderUnzipPending { buffer } => {
                buffer.extend_from_slice(data);
                if buffer.len() >= 2 {
                    let is_gzip = buffer[0] == 0x1f && buffer[1] == 0x8b;
                    let pending = std::mem::take(buffer);
                    if is_gzip {
                        let mut decoder = flate2::write::GzDecoder::new(Vec::new());
                        decoder.write_all(&pending)?;
                        if flush == 2 || flush == 3 { decoder.flush()?; }
                        *self = StreamContext::ReaderGunzip(decoder);
                    } else {
                        let mut decoder = flate2::write::ZlibDecoder::new(Vec::new());
                        decoder.write_all(&pending)?;
                        if flush == 2 || flush == 3 { decoder.flush()?; }
                        *self = StreamContext::ReaderInflate(decoder);
                    }
                }
            },
            StreamContext::WriterBrotli(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::ReaderBrotli(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::WriterZstd(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
            StreamContext::ReaderZstd(e) => { e.write_all(data)?; if flush == 2 || flush == 3 { e.flush()?; } },
        }
        Ok(())
    }

    fn finish(&mut self) -> std::io::Result<()> {
         match self {
            StreamContext::Finished(_) => Ok(()),
            StreamContext::WriterDeflate(e) => { e.try_finish() },
            StreamContext::WriterDeflateRaw(e) => { e.try_finish() },
            StreamContext::WriterGzip(e) => { e.try_finish() },
            StreamContext::ReaderInflate(e) => { e.try_finish() },
            StreamContext::ReaderInflateRaw(e) => { e.try_finish() },
            StreamContext::ReaderGunzip(e) => { e.try_finish() },
            StreamContext::ReaderUnzipPending { buffer } => {
                if !buffer.is_empty() {
                    let is_gzip = buffer.len() >= 2 && buffer[0] == 0x1f && buffer[1] == 0x8b;
                    let pending = std::mem::take(buffer);
                    if is_gzip {
                        let mut decoder = flate2::write::GzDecoder::new(Vec::new());
                        decoder.write_all(&pending)?;
                        let res = decoder.try_finish();
                        *self = StreamContext::ReaderGunzip(decoder);
                        return res;
                    } else {
                        let mut decoder = flate2::write::ZlibDecoder::new(Vec::new());
                        decoder.write_all(&pending)?;
                        let res = decoder.try_finish();
                        *self = StreamContext::ReaderInflate(decoder);
                        return res;
                    }
                }
                Ok(())
            },
            StreamContext::WriterBrotli(_) => {
                if let StreamContext::WriterBrotli(writer) = std::mem::replace(self, StreamContext::Finished(Vec::new())) {
                    let out = writer.into_inner();
                    *self = StreamContext::Finished(out);
                }
                Ok(())
            },
            StreamContext::ReaderBrotli(e) => { e.flush() }, // Simulating finish.
            StreamContext::WriterZstd(e) => { e.do_finish() },
            StreamContext::ReaderZstd(e) => { e.flush() },
        }
    }

    fn take_output(&mut self) -> Vec<u8> {
        let inner_vec = match self {
            StreamContext::Finished(v) => v,
            StreamContext::WriterDeflate(e) => e.get_mut(),
            StreamContext::WriterDeflateRaw(e) => e.get_mut(),
            StreamContext::WriterGzip(e) => e.get_mut(),
            StreamContext::ReaderInflate(e) => e.get_mut(),
            StreamContext::ReaderInflateRaw(e) => e.get_mut(),
            StreamContext::ReaderGunzip(e) => e.get_mut(),
            StreamContext::ReaderUnzipPending { .. } => return Vec::new(),
            StreamContext::WriterBrotli(e) => e.get_mut(),
            StreamContext::ReaderBrotli(e) => e.get_mut(),
            StreamContext::WriterZstd(e) => e.get_mut(),
            StreamContext::ReaderZstd(e) => e.get_mut(),
        };
        std::mem::take(inner_vec)
    }
}

#[no_mangle]
pub extern "C" fn zlib_stream_create(mode: c_int, level: c_int, window_bits: c_int) -> *mut StreamContext {
    let compression = if level < 0 { Compression::default() } else { Compression::new(level as u32) };
    
    // Brotli params
    let quality = if level < 0 { 11 } else { level as u32 }; // Default max quality
    let lgwin = if window_bits <= 0 { 22 } else { window_bits as u32 };

    let ctx = match mode {
        0 => {
            // Deflate with window_bits support
            if window_bits < 0 {
                StreamContext::WriterDeflateRaw(flate2::write::DeflateEncoder::new(Vec::new(), compression))
            } else if window_bits > 15 {
                StreamContext::WriterGzip(new_gz_encoder(compression))
            } else {
                StreamContext::WriterDeflate(flate2::write::ZlibEncoder::new(Vec::new(), compression))
            }
        },
        1 => {
            // Inflate with window_bits support
            if window_bits < 0 {
                StreamContext::ReaderInflateRaw(flate2::write::DeflateDecoder::new(Vec::new()))
            } else if window_bits > 15 {
                StreamContext::ReaderGunzip(flate2::write::GzDecoder::new(Vec::new()))
            } else {
                StreamContext::ReaderInflate(flate2::write::ZlibDecoder::new(Vec::new()))
            }
        },
        2 => StreamContext::WriterGzip(new_gz_encoder(compression)),
        3 => StreamContext::ReaderGunzip(flate2::write::GzDecoder::new(Vec::new())),
        4 => StreamContext::WriterDeflateRaw(flate2::write::DeflateEncoder::new(Vec::new(), compression)),
        5 => StreamContext::ReaderInflateRaw(flate2::write::DeflateDecoder::new(Vec::new())),
        6 => StreamContext::ReaderUnzipPending { buffer: Vec::new() }, // Unzip with auto-detect
        7 => StreamContext::WriterBrotli(brotli::CompressorWriter::new(Vec::new(), 4096, quality, lgwin)), // BrotliCompress
        8 => StreamContext::ReaderBrotli(brotli::DecompressorWriter::new(Vec::new(), 4096)), // BrotliDecompress
        9 => {
            let zstd_level = if level <= 0 { 3 } else { level };
            match zstd::stream::write::Encoder::new(Vec::new(), zstd_level) {
                Ok(enc) => StreamContext::WriterZstd(enc),
                Err(_) => return ptr::null_mut(),
            }
        },
        10 => {
            match zstd::stream::write::Decoder::new(Vec::new()) {
                Ok(dec) => StreamContext::ReaderZstd(dec),
                Err(_) => return ptr::null_mut(),
            }
        },
        _ => return ptr::null_mut(),
    };
    
    Box::into_raw(Box::new(ctx))
}
#[no_mangle]
pub extern "C" fn zlib_crc32(data: *const u8, len: size_t, start_crc: u32) -> u32 {
    if data.is_null() {
        return 0;
    }
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    let mut hasher = crc32fast::Hasher::new_with_initial(start_crc);
    hasher.update(input);
    hasher.finalize()
}
#[no_mangle]
pub extern "C" fn zlib_stream_write(ctx: *mut StreamContext, data: *const u8, len: size_t, flush: c_int) -> ZlibResult {
    if ctx.is_null() {
        return create_error_result(std::io::Error::new(std::io::ErrorKind::Other, "Invalid context"));
    }
    let context = unsafe { &mut *ctx };
    let input = unsafe { slice::from_raw_parts(data, len as usize) };
    
    // Write data (also trigger flush when len == 0 and flush is Z_SYNC_FLUSH/Z_FULL_FLUSH)
    if len > 0 || flush == 2 || flush == 3 {
        if let Err(e) = context.write_data(input, flush) {
            return create_error_result(e);
        }
    }

    // Handle Flush Finish (4)
    if flush == 4 {
        if let Err(e) = context.finish() {
            // For Brotli, finish usually triggers a close, but we can't consume/close easily in this mutable ref pattern.
            // But flate2 try_finish works.
            // We might just return error if finishing fails.
             return create_error_result(e);
        }
    }
    
    // Take output
    let output = context.take_output();
    create_success_result(output)
}

#[no_mangle]
pub extern "C" fn zlib_stream_destroy(ctx: *mut StreamContext) {
    if !ctx.is_null() {
        unsafe {
            let _ = Box::from_raw(ctx);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_zstd_sync_roundtrip() {
        let original = b"Hello Zstandard Compression in Nitro Zlib! 1234567890";
        let comp = zlib_zstd_compress_sync(original.as_ptr(), original.len(), 3);
        assert!(comp.error.is_null());
        assert!(comp.len > 0);

        let decomp = zlib_zstd_decompress_sync(comp.data, comp.len);
        assert!(decomp.error.is_null());
        assert_eq!(decomp.len, original.len());

        let res_slice = unsafe { slice::from_raw_parts(decomp.data, decomp.len) };
        assert_eq!(res_slice, original);

        zlib_free_result(comp);
        zlib_free_result(decomp);
    }

    #[test]
    fn test_zstd_stream_roundtrip() {
        let original = b"Streaming Zstandard test data piece by piece!";
        let enc_ctx = zlib_stream_create(9, 3, 0);
        assert!(!enc_ctx.is_null());

        let enc_res = zlib_stream_write(enc_ctx, original.as_ptr(), original.len(), 4);
        assert!(enc_res.error.is_null());
        let compressed = unsafe { slice::from_raw_parts(enc_res.data, enc_res.len).to_vec() };
        zlib_free_result(enc_res);
        zlib_stream_destroy(enc_ctx);

        let dec_ctx = zlib_stream_create(10, 0, 0);
        assert!(!dec_ctx.is_null());

        let dec_res = zlib_stream_write(dec_ctx, compressed.as_ptr(), compressed.len(), 4);
        assert!(dec_res.error.is_null());
        let decompressed = unsafe { slice::from_raw_parts(dec_res.data, dec_res.len) };
        assert_eq!(decompressed, original);

        zlib_free_result(dec_res);
        zlib_stream_destroy(dec_ctx);
    }
}
