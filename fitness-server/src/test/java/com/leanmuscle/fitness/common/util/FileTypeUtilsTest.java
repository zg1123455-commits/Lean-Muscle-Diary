package com.leanmuscle.fitness.common.util;

import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class FileTypeUtilsTest {
    @Test
    void sniffByMagicNotExtension() {
        assertEquals("image/jpeg", FileTypeUtils.sniff(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0}));
        assertEquals("image/png", FileTypeUtils.sniff(new byte[]{(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A}));
        assertEquals("application/pdf", FileTypeUtils.sniff("%PDF-1.7".getBytes(StandardCharsets.US_ASCII)));
        assertNull(FileTypeUtils.sniff("<svg onload=alert(1)>".getBytes(StandardCharsets.US_ASCII)), "SVG / HTML 一律拒绝");
        assertNull(FileTypeUtils.sniff(new byte[0]));
    }

    @Test
    void stripsExifButKeepsImageData() {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(0xFF); b.write(0xD8);                                       // SOI
        b.write(0xFF); b.write(0xE1); b.write(0); b.write(8);               // APP1 (EXIF) 长度 8
        b.writeBytes("Exif\0\0".getBytes(StandardCharsets.US_ASCII));
        b.write(0xFF); b.write(0xDB); b.write(0); b.write(3); b.write(7);   // DQT
        b.write(0xFF); b.write(0xDA); b.writeBytes(new byte[]{1, 2, 3});   // SOS + 数据
        byte[] out = FileTypeUtils.stripJpegMeta(b.toByteArray());
        assertFalse(new String(out, StandardCharsets.ISO_8859_1).contains("Exif"));
        assertEquals((byte) 0xDB, out[3]);
        assertEquals(3, out[out.length - 1]);
    }

    @Test
    void malformedJpegReturnedUnchanged() {
        byte[] bad = {(byte) 0xFF, (byte) 0xD8, 1, 2, 3, 4};
        assertArrayEquals(bad, FileTypeUtils.stripJpegMeta(bad));
    }
}
