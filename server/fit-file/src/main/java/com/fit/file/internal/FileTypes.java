package com.fit.file.internal;

import java.io.ByteArrayOutputStream;
import java.util.Map;
import java.util.Set;

/** 按文件头（魔数）判断真实类型，不信任客户端给的扩展名和 Content-Type；JPEG 去掉 EXIF（含拍摄位置）。 */
public final class FileTypes {
    private FileTypes() {}

    public static final Map<String, Set<String>> ALLOWED = Map.of(
            "avatar", Set.of("image/jpeg", "image/png", "image/webp"),
            "ai", Set.of("image/jpeg", "image/png", "image/webp"),
            "health", Set.of("image/jpeg", "image/png", "application/pdf"));

    public static String sniff(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xff) == 0xFF && (b[1] & 0xff) == 0xD8 && (b[2] & 0xff) == 0xFF) return "image/jpeg";
        if (b.length >= 8 && (b[0] & 0xff) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        if (b.length >= 5 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F' && b[4] == '-') return "application/pdf";
        return null;
    }

    public static String ext(String contentType) {
        return switch (contentType) {
            case "image/jpeg" -> "jpg";
            case "image/png" -> "png";
            case "image/webp" -> "webp";
            case "application/pdf" -> "pdf";
            default -> "bin";
        };
    }

    /** 去掉 JPEG 的 APP1（EXIF/XMP）和 APP13（IPTC）段；格式异常时原样返回 */
    public static byte[] stripJpegMeta(byte[] in) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(in.length);
            out.write(in, 0, 2);
            int i = 2;
            while (i + 4 <= in.length) {
                if ((in[i] & 0xff) != 0xFF) return in;
                int marker = in[i + 1] & 0xff;
                if (marker == 0xDA) { // 图像数据开始，后面原样拷贝
                    out.write(in, i, in.length - i);
                    return out.toByteArray();
                }
                int len = ((in[i + 2] & 0xff) << 8) | (in[i + 3] & 0xff);
                if (len < 2 || i + 2 + len > in.length) return in;
                if (marker != 0xE1 && marker != 0xED) out.write(in, i, 2 + len);
                i += 2 + len;
            }
            return in;
        } catch (Exception e) {
            return in;
        }
    }
}
