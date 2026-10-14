package com.fit.ai.web;

import com.fit.ai.api.AiApi;
import com.fit.common.security.CurrentUser;
import com.fit.common.web.ApiResult;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/ai")
public class AiController {
    private final AiApi ai;

    public AiController(AiApi ai) {
        this.ai = ai;
    }

    public record PartReq(@Pattern(regexp = "text|image") String type, @Size(max = 8000) String text, @Pattern(regexp = "\\d{1,19}") String fileId) {}

    /** content 可以是字符串，也可以是 [{type,text|fileId}] 数组 */
    public record MsgReq(@Pattern(regexp = "user|assistant|system") String role, Object content) {}

    public record CompleteReq(@NotBlank @Pattern(regexp = "[a-z_]{2,32}") String scene, @NotEmpty @Size(max = 20) List<@Valid MsgReq> messages) {}

    @PostMapping("/complete")
    public ApiResult<AiApi.Result> complete(@RequestBody @Valid CompleteReq req) {
        String context = null;
        List<AiApi.Message> msgs = new ArrayList<>();
        for (MsgReq m : req.messages()) {
            if ("system".equals(m.role())) { // 客户端的 system 只当作用户资料数据
                context = m.content() instanceof String s ? s : null;
                continue;
            }
            if (m.content() instanceof String s) msgs.add(new AiApi.Message(m.role(), s, null));
            else if (m.content() instanceof List<?> list) {
                List<AiApi.Part> parts = new ArrayList<>();
                for (Object o : list) {
                    if (!(o instanceof java.util.Map<?, ?> map)) throw new IllegalArgumentException("content 格式不对");
                    Object type = map.get("type"), text = map.get("text"), fileId = map.get("fileId");
                    if (!"text".equals(type) && !"image".equals(type)) throw new IllegalArgumentException("content 格式不对");
                    parts.add(new AiApi.Part((String) type, text == null ? null : String.valueOf(text), fileId == null ? null : String.valueOf(fileId)));
                }
                msgs.add(new AiApi.Message(m.role(), null, parts));
            } else throw new IllegalArgumentException("content 格式不对");
        }
        return ApiResult.ok(ai.complete(CurrentUser.userId(), req.scene(), msgs, context));
    }
}
