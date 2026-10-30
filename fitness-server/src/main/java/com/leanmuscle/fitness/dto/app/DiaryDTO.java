package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 一条手记（提交和查询共用） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DiaryDTO {
    /** 客户端 ID（幂等，同一个 ID 再提交 = 修改） */
    @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{8,64}")
    private String clientId;
    /** 日期 */
    @NotNull
    private LocalDate date;
    /** 正文 */
    @NotBlank @Size(max = 500)
    private String text;
    /** 心情 0–4 */
    @Min(0) @Max(4)
    private Integer mood;
    /** AI 整理的标签 */
    @Size(max = 4)
    private List<@Pattern(regexp = "睡眠|疲劳|酸痛|饮食|情绪|训练状态|伤痛") String> tags;
    /** AI 整理的一句话总结 */
    @Size(max = 200)
    private String summary;
    /** AI 给的建议 */
    @Size(max = 200)
    private String advice;
}
