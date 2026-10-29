package com.leanmuscle.fitness.dto.app;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** AI 请求：场景 + 对话 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AiCompleteDTO {
    /** 场景编码，如 chat、meal_text */
    @NotBlank @Pattern(regexp = "[a-z_]{2,32}")
    private String scene;
    /** 对话（最多 20 条） */
    @NotEmpty @Size(max = 20)
    private List<@Valid Message> messages;
    /** 是否开启思考模式（小程序「AI 服务」里的开关） */
    private boolean thinking;

    /** 一条消息。content 可以是字符串，也可以是 [{type:"text",text}|{type:"image",fileId}] 数组；system 消息只当作用户资料数据 */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Message {
        @Pattern(regexp = "user|assistant|system")
        private String role;
        private Object content;
    }
}
