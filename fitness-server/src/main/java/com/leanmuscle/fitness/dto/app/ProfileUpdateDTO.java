package com.leanmuscle.fitness.dto.app;

import jakarta.validation.constraints.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** 修改昵称、头像（不传的字段不修改） */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProfileUpdateDTO {
    /** 昵称 */
    @Size(max = 32)
    private String nickname;
    /** 头像文件 ID（先调上传接口拿到） */
    @Pattern(regexp = "\\d{1,19}")
    private String avatarFileId;
}
