package com.leanmuscle.fitness.vo.app;

import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;

/**
 * 资料库（小程序）：ver 是版本号，小程序带着上次的版本号来问，没变时 list 为空、不重复下发。
 * list 每项 = { code, name, category, ...data }
 */
public record CatalogVO(String ver, List<ObjectNode> list) {}
