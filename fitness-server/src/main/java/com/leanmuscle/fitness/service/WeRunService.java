package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.dto.app.WeRunDTO;
import com.leanmuscle.fitness.vo.app.WeRunVO;

/** 微信运动步数：解密 wx.getWeRunData 的数据。session_key 只在本次请求里用，不保存 */
public interface WeRunService {
    WeRunVO decrypt(long userId, WeRunDTO dto);
}
