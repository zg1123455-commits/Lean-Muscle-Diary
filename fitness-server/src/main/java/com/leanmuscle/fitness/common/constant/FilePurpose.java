package com.leanmuscle.fitness.common.constant;

import java.util.Map;
import java.util.Set;

/** 文件用途及各用途允许的真实类型（按文件头判断，见 FileTypeUtils.sniff） */
public final class FilePurpose {
    private FilePurpose() {}

    public static final String AVATAR = "avatar";
    public static final String AI = "ai";
    public static final String HEALTH = "health";

    public static final Map<String, Set<String>> ALLOWED_TYPES = Map.of(
            AVATAR, Set.of("image/jpeg", "image/png", "image/webp"),
            AI, Set.of("image/jpeg", "image/png", "image/webp"),
            HEALTH, Set.of("image/jpeg", "image/png", "application/pdf"));
}
