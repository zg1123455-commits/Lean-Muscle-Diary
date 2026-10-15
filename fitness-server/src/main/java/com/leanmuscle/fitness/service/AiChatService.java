package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.AiCompleteDTO;
import com.leanmuscle.fitness.vo.app.AiReplyVO;

/**
 * AI 对话：小程序只说「哪个场景 + 用户输入」，用哪家模型、什么提示词、限额多少都在后台配置。
 * 客户端传来的 system 内容不当作指令，只作为「用户资料」数据拼在服务端提示词后面。
 */
public interface AiChatService {
    AiReplyVO complete(long userId, AiCompleteDTO dto);

    void deleteLogsByUser(long userId);
}
