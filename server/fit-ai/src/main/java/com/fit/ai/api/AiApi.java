package com.fit.ai.api;

import java.util.List;

/**
 * AI 网关：业务只说「哪个场景 + 用户输入」，背后用哪家模型、什么提示词、限额多少都在后台配置。
 * 客户端传来的 system 内容不会被当作指令，只作为「用户资料」数据拼在服务端提示词后面。
 */
public interface AiApi {
    Result complete(long userId, String scene, List<Message> messages, String context);

    record Part(String type, String text, String fileId) {}

    /** content 为纯文本，或 parts（文字 + 图片） */
    record Message(String role, String content, List<Part> parts) {}

    record Result(String text, int remaining) {}
}
