package com.leanmuscle.fitness.vo.admin;

import com.fasterxml.jackson.databind.annotation.JsonSerialize;
import com.fasterxml.jackson.databind.ser.std.ToStringSerializer;

import java.time.LocalDateTime;
import java.util.List;

/** 后台：一条意见反馈（ID 按字符串输出，避免前端丢精度） */
public record FeedbackVO(@JsonSerialize(using = ToStringSerializer.class) Long id, @JsonSerialize(using = ToStringSerializer.class) Long userId,
                         String content, String contact, List<String> opLog, String appVersion, int status, String remark, LocalDateTime createdAt) {}
