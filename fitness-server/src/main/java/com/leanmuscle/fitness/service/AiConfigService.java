package com.leanmuscle.fitness.service;

import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.AiProviderDTO;
import com.leanmuscle.fitness.dto.admin.AiSceneDTO;
import com.leanmuscle.fitness.entity.AiProvider;
import com.leanmuscle.fitness.entity.AiScene;
import com.leanmuscle.fitness.vo.admin.AiCallLogVO;
import com.leanmuscle.fitness.vo.admin.AiProviderVO;
import com.leanmuscle.fitness.vo.admin.AiStatsVO;
import com.leanmuscle.fitness.vo.admin.PromptVO;

import java.util.List;

/** AI 配置：服务商、场景路由、提示词版本、调用日志（带缓存，修改后所有实例立即生效） */
public interface AiConfigService {
    // ── 给 AiChatService 用的缓存读取 ──
    AiScene getScene(String code);

    AiProvider getProvider(long id);

    /** 场景当前生效的系统提示词，没有返回空串 */
    String getActivePrompt(String scene);

    // ── 后台 ──
    List<AiProviderVO> listProviders();

    AiProviderVO saveProvider(AiProviderDTO dto);

    /** 发一条测试消息，返回耗时和回复前 50 字 */
    String testProvider(long id);

    List<AiSceneDTO> listScenes();

    void saveScene(AiSceneDTO dto);

    List<PromptVO> listPrompts(String scene);

    PromptVO createPrompt(String scene, String systemPrompt, long operatorId);

    /** 发布 / 回滚：把指定版本设为生效，同场景其他生效版本归档 */
    void publishPrompt(long promptId);

    PageResult<AiCallLogVO> pageLogs(int page, int size, String scene, Long userId, Boolean success);

    AiStatsVO todayStats();
}
