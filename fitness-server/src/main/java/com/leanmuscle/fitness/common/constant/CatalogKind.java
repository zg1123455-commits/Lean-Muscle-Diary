package com.leanmuscle.fitness.common.constant;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 资料库的种类，以及每种 data 字段的校验和整理（只保留认识的字段，越界直接报错）。
 * <ul>
 *   <li>exercise 动作：aliases 别名、primary / secondary 主要 / 次要肌群、equip 器械、level 难度、big 大动作、steps 步骤、tips 要点、images 配图</li>
 *   <li>food 食物：aliases 别名、per100 每 100 克的 kcal / protein / fat / carb / fiber、units 常用份量 [{u: 单位, g: 克}]</li>
 * </ul>
 */
public enum CatalogKind {
    EXERCISE("exercise", "动作", List.of("胸", "背", "肩", "腿", "臂", "核心")),
    FOOD("food", "食物", List.of("主食", "肉类", "水产", "蛋奶", "豆制品", "蔬菜", "水果", "坚果", "饮品", "零食调味"));

    public final String code;
    public final String label;
    /** 允许的分类 */
    public final List<String> categories;

    private static final Set<String> EQUIPS = Set.of("barbell", "dumbbell", "machine", "cable", "smith", "body");
    private static final Set<String> LEVELS = Set.of("新手", "进阶");
    private static final Pattern URL = Pattern.compile("https://[\\w.-]+(/[\\w./%-]*)?");
    private static final JsonNodeFactory F = JsonNodeFactory.instance;

    CatalogKind(String code, String label, List<String> categories) {
        this.code = code;
        this.label = label;
        this.categories = categories;
    }

    public static CatalogKind of(String code) {
        return Arrays.stream(values()).filter(k -> k.code.equals(code)).findFirst()
                .orElseThrow(() -> new BizException(ErrorCode.BAD_REQUEST, "没有这种资料：" + code));
    }

    /** 校验并整理 data；name 用于报错提示 */
    public ObjectNode clean(String name, JsonNode in) {
        if (in == null || !in.isObject()) throw bad(name, "缺少详细字段");
        ObjectNode out = F.objectNode();
        out.set("aliases", texts(name, in.get("aliases"), "别名", 0, 8, 12));
        if (this == EXERCISE) {
            out.set("primary", texts(name, in.get("primary"), "主要肌群", 1, 6, 12));
            out.set("secondary", texts(name, in.get("secondary"), "次要肌群", 0, 8, 12));
            out.put("equip", oneOf(name, in.get("equip"), "器械", EQUIPS));
            out.put("level", oneOf(name, in.get("level"), "难度", LEVELS));
            out.put("big", in.path("big").asBoolean(false));
            out.set("steps", texts(name, in.get("steps"), "步骤", 1, 8, 120));
            out.set("tips", texts(name, in.get("tips"), "要点", 0, 6, 80));
            ArrayNode img = texts(name, in.get("images"), "配图", 0, 4, 255);
            img.forEach(u -> { if (!URL.matcher(u.asText()).matches()) throw bad(name, "配图地址要以 https:// 开头"); });
            out.set("images", img);
        } else {
            JsonNode p = in.get("per100");
            if (p == null || !p.isObject()) throw bad(name, "缺少每 100 克的营养成分");
            ObjectNode per = F.objectNode();
            per.put("kcal", number(name, p.get("kcal"), "热量", 900, true));
            for (String[] k : new String[][]{{"protein", "蛋白质"}, {"fat", "脂肪"}, {"carb", "碳水"}, {"fiber", "膳食纤维"}})
                per.put(k[0], number(name, p.get(k[0]), k[1], 100, false));
            out.set("per100", per);
            ArrayNode units = F.arrayNode();
            JsonNode u = in.get("units");
            if (u != null && !u.isNull()) {
                if (!u.isArray() || u.size() > 5) throw bad(name, "常用份量最多 5 个");
                for (JsonNode x : u) {
                    String unit = x.path("u").asText("").strip();
                    if (unit.isEmpty() || unit.length() > 8) throw bad(name, "份量单位 1–8 个字");
                    double g = number(name, x.get("g"), "份量克数", 2000, true);
                    if (g <= 0) throw bad(name, "份量克数要大于 0");
                    units.addObject().put("u", unit).put("g", g);
                }
            }
            out.set("units", units);
        }
        return out;
    }

    private static BizException bad(String name, String msg) {
        return new BizException(ErrorCode.BAD_REQUEST, "「" + name + "」" + msg);
    }

    private static ArrayNode texts(String name, JsonNode in, String label, int min, int max, int maxLen) {
        ArrayNode out = F.arrayNode();
        if (in != null && !in.isNull()) {
            if (!in.isArray()) throw bad(name, label + "要是列表");
            for (JsonNode x : in) {
                String t = x.asText("").strip();
                if (t.isEmpty()) continue;
                if (t.length() > maxLen) throw bad(name, label + "每条最多 " + maxLen + " 字");
                out.add(t);
            }
        }
        if (out.size() < min || out.size() > max) throw bad(name, label + (min > 0 ? " " + min + "–" : "最多 ") + max + " 条");
        return out;
    }

    private static String oneOf(String name, JsonNode in, String label, Set<String> allowed) {
        String v = in == null ? "" : in.asText("");
        if (!allowed.contains(v)) throw bad(name, label + "只能是 " + String.join(" / ", allowed.stream().sorted().toList()));
        return v;
    }

    /** 0–max 的数字，保留 1 位小数；required = 不能空 */
    private static double number(String name, JsonNode in, String label, int max, boolean required) {
        if (in == null || in.isNull() || (in.isTextual() && in.asText().isBlank())) {
            if (required) throw bad(name, "缺少" + label);
            return 0;
        }
        BigDecimal v;
        try { v = new BigDecimal(in.asText().strip()); } catch (NumberFormatException e) { throw bad(name, label + "要是数字"); }
        if (v.signum() < 0 || v.compareTo(BigDecimal.valueOf(max)) > 0) throw bad(name, label + "要在 0–" + max + " 之间");
        return v.setScale(1, RoundingMode.HALF_UP).doubleValue();
    }
}
