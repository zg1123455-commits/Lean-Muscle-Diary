package com.leanmuscle.fitness.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.leanmuscle.fitness.common.constant.CatalogKind;
import com.leanmuscle.fitness.common.exception.BizException;
import com.leanmuscle.fitness.common.exception.ErrorCode;
import com.leanmuscle.fitness.common.result.PageResult;
import com.leanmuscle.fitness.dto.admin.CatalogItemDTO;
import com.leanmuscle.fitness.entity.CatalogItem;
import com.leanmuscle.fitness.mapper.CatalogItemMapper;
import com.leanmuscle.fitness.service.CatalogService;
import com.leanmuscle.fitness.vo.admin.CatalogItemVO;
import com.leanmuscle.fitness.vo.app.CatalogVO;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.DigestUtils;

import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class CatalogServiceImpl implements CatalogService {
    private static final Pattern CODE = Pattern.compile("[a-z0-9][a-z0-9-]{1,47}");
    private static final int MAX_ITEMS = 2000;

    private final CatalogItemMapper mapper;
    private final ObjectMapper json;

    @Override
    public CatalogVO list(String kind, String ver) {
        CatalogKind k = CatalogKind.of(kind);
        String cur = version(k);
        if (cur.equals(ver)) return new CatalogVO(cur, null);
        List<ObjectNode> list = mapper.selectList(new LambdaQueryWrapper<CatalogItem>().eq(CatalogItem::getKind, k.code).eq(CatalogItem::getEnabled, true)
                        .orderByAsc(CatalogItem::getSort).orderByAsc(CatalogItem::getId))
                .stream().map(e -> {
                    ObjectNode o = json.createObjectNode().put("code", e.getCode()).put("name", e.getName()).put("category", e.getCategory());
                    o.setAll(parse(e.getData()));
                    return o;
                }).toList();
        return new CatalogVO(cur, list);
    }

    /** 版本号：条目数 + 最后修改时间 + 上架数，任何增删改都会变 */
    private String version(CatalogKind k) {
        Map<String, Object> m = mapper.selectMaps(new QueryWrapper<CatalogItem>().select("COUNT(*) AS n", "MAX(updated_at) AS t", "SUM(enabled) AS e").eq("kind", k.code))
                .stream().findFirst().orElse(Map.of());
        String raw = m.get("n") + "|" + m.get("t") + "|" + m.get("e");
        return DigestUtils.md5DigestAsHex(raw.getBytes(StandardCharsets.UTF_8)).substring(0, 12);
    }

    @Override
    public PageResult<CatalogItemVO> page(String kind, String q, String category, int page, int size) {
        CatalogKind k = CatalogKind.of(kind);
        String s = q == null ? "" : q.strip();
        Page<CatalogItem> p = mapper.selectPage(Page.of(page, Math.min(size, 200)), new LambdaQueryWrapper<CatalogItem>().eq(CatalogItem::getKind, k.code)
                .eq(category != null && !category.isBlank(), CatalogItem::getCategory, category)
                .and(!s.isEmpty(), w -> w.like(CatalogItem::getName, s).or().like(CatalogItem::getCode, s).or().like(CatalogItem::getData, s))
                .orderByAsc(CatalogItem::getSort).orderByAsc(CatalogItem::getId));
        return PageResult.of(p, p.getRecords().stream().map(this::toVO).toList());
    }

    @Override
    public CatalogItemVO save(String kind, CatalogItemDTO dto, long operatorId) {
        CatalogKind k = CatalogKind.of(kind);
        CatalogItem e = dto.getId() == null ? new CatalogItem() : mapper.selectById(dto.getId());
        if (e == null || (e.getKind() != null && !e.getKind().equals(k.code))) throw BizException.of(ErrorCode.NOT_FOUND);
        CatalogItem dup = byCode(k, dto.getCode());
        if (dup != null && !dup.getId().equals(e.getId())) throw new BizException(ErrorCode.BAD_REQUEST, "编码已被「" + dup.getName() + "」使用");
        fill(k, e, dto, operatorId);
        if (e.getId() == null) mapper.insert(e);
        else mapper.updateById(e);
        return toVO(e);
    }

    @Override
    @Transactional
    public int[] importAll(String kind, List<CatalogItemDTO> list, long operatorId) {
        CatalogKind k = CatalogKind.of(kind);
        if (list == null || list.isEmpty() || list.size() > MAX_ITEMS) throw new BizException(ErrorCode.BAD_REQUEST, "一次导入 1–" + MAX_ITEMS + " 条");
        Set<String> seen = new HashSet<>();
        List<CatalogItem> rows = new ArrayList<>();
        for (CatalogItemDTO d : list) {
            CatalogItem e = Optional.ofNullable(byCode(k, d.getCode())).orElseGet(CatalogItem::new);
            fill(k, e, d, operatorId); // 先全部校验，任何一条不通过都不写入
            if (!seen.add(e.getCode())) throw new BizException(ErrorCode.BAD_REQUEST, "编码重复：" + e.getCode());
            rows.add(e);
        }
        int added = 0;
        for (CatalogItem e : rows) {
            if (e.getId() == null) { mapper.insert(e); added++; }
            else mapper.updateById(e);
        }
        return new int[]{added, rows.size() - added};
    }

    @Override
    public void delete(String kind, long id) {
        mapper.delete(new LambdaQueryWrapper<CatalogItem>().eq(CatalogItem::getId, id).eq(CatalogItem::getKind, CatalogKind.of(kind).code));
    }

    private CatalogItem byCode(CatalogKind k, String code) {
        return code == null ? null : mapper.selectOne(new LambdaQueryWrapper<CatalogItem>().eq(CatalogItem::getKind, k.code).eq(CatalogItem::getCode, code.strip()));
    }

    /** 校验并写入实体字段 */
    private void fill(CatalogKind k, CatalogItem e, CatalogItemDTO d, long operatorId) {
        String name = d.getName() == null ? "" : d.getName().strip(), code = d.getCode() == null ? "" : d.getCode().strip();
        if (name.isEmpty() || name.length() > 16) throw new BizException(ErrorCode.BAD_REQUEST, k.label + "名称 1–16 字");
        if (!CODE.matcher(code).matches()) throw new BizException(ErrorCode.BAD_REQUEST, "「" + name + "」编码只能用小写字母、数字和短横线（2–48 位）");
        if (!k.categories.contains(d.getCategory())) throw new BizException(ErrorCode.BAD_REQUEST, "「" + name + "」分类只能是 " + String.join(" / ", k.categories));
        if (d.getSort() < 0 || d.getSort() > 99999) throw new BizException(ErrorCode.BAD_REQUEST, "排序 0–99999");
        e.setKind(k.code);
        e.setCode(code);
        e.setName(name);
        e.setCategory(d.getCategory());
        e.setData(k.clean(name, d.getData()).toString());
        e.setEnabled(d.isEnabled());
        e.setSort(d.getSort());
        e.setUpdatedBy(operatorId);
    }

    private ObjectNode parse(String data) {
        try { return (ObjectNode) json.readTree(data); } catch (JsonProcessingException | ClassCastException ex) { return json.createObjectNode(); }
    }

    private CatalogItemVO toVO(CatalogItem e) {
        return new CatalogItemVO(e.getId(), e.getCode(), e.getName(), e.getCategory(), parse(e.getData()), Boolean.TRUE.equals(e.getEnabled()),
                e.getSort() == null ? 0 : e.getSort(), e.getUpdatedAt());
    }
}
