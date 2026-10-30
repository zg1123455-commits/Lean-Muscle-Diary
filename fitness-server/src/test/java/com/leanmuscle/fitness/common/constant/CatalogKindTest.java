package com.leanmuscle.fitness.common.constant;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.leanmuscle.fitness.common.exception.BizException;
import org.junit.jupiter.api.Test;

import java.io.InputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CatalogKindTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void exerciseKeepsKnownFieldsOnly() throws Exception {
        ObjectNode d = (ObjectNode) json.readTree("""
                {"aliases":["卧推"," "],"primary":["胸大肌"],"equip":"barbell","level":"新手","big":true,
                 "steps":["躺好","推起"],"images":["https://bojiriji.cn/media/ex/a-0.jpg"],"evil":"<script>"}""");
        JsonNode out = CatalogKind.EXERCISE.clean("平板卧推", d);
        assertThat(out.has("evil")).isFalse();
        assertThat(out.get("aliases")).hasSize(1);
        assertThat(out.get("secondary")).isEmpty();
        assertThat(out.get("big").asBoolean()).isTrue();
    }

    @Test
    void exerciseRejectsBadValues() throws Exception {
        assertThatThrownBy(() -> CatalogKind.EXERCISE.clean("x", json.readTree("{\"primary\":[\"胸\"],\"equip\":\"rocket\",\"level\":\"新手\",\"steps\":[\"a\"]}")))
                .isInstanceOf(BizException.class).hasMessageContaining("器械");
        assertThatThrownBy(() -> CatalogKind.EXERCISE.clean("x", json.readTree("{\"primary\":[\"胸\"],\"equip\":\"body\",\"level\":\"新手\",\"steps\":[]}")))
                .hasMessageContaining("步骤");
        assertThatThrownBy(() -> CatalogKind.EXERCISE.clean("x", json.readTree("{\"primary\":[\"胸\"],\"equip\":\"body\",\"level\":\"新手\",\"steps\":[\"a\"],\"images\":[\"http://a.cn/x.jpg\"]}")))
                .hasMessageContaining("https");
    }

    @Test
    void foodNumbersRoundedAndBounded() throws Exception {
        JsonNode out = CatalogKind.FOOD.clean("米饭", json.readTree("{\"per100\":{\"kcal\":\"116\",\"protein\":2.64,\"fat\":0.3,\"carb\":25.9},\"units\":[{\"u\":\"碗\",\"g\":200}]}"));
        assertThat(out.at("/per100/protein").asDouble()).isEqualTo(2.6);
        assertThat(out.at("/per100/fiber").asDouble()).isZero();
        assertThat(out.at("/units/0/g").asDouble()).isEqualTo(200);
        assertThatThrownBy(() -> CatalogKind.FOOD.clean("x", json.readTree("{\"per100\":{\"kcal\":1000}}"))).hasMessageContaining("热量");
        assertThatThrownBy(() -> CatalogKind.FOOD.clean("x", json.readTree("{\"per100\":{}}"))).hasMessageContaining("缺少热量");
    }

    /** 内置的种子数据都能通过校验（和迁移里写入的一致） */
    @Test
    void seedExercisesAreValid() throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/seed/exercises.json")) {
            for (JsonNode x : json.readTree(in)) {
                ObjectNode d = ((ObjectNode) x.deepCopy()).put("images", (String) null);
                d.remove("images");
                CatalogKind.EXERCISE.clean(x.get("name").asText(), d);
                assertThat(CatalogKind.EXERCISE.categories).contains(x.get("part").asText());
            }
        }
    }

    @Test
    void seedFoodsAreValid() throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/seed/foods.json")) {
            for (JsonNode x : json.readTree(in)) {
                CatalogKind.FOOD.clean(x.get("name").asText(), x);
                assertThat(CatalogKind.FOOD.categories).contains(x.get("category").asText());
            }
        }
    }
}
