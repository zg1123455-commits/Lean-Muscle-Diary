package com.fit.app;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

import java.util.List;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/**
 * 模块边界：任何模块都不能访问其他模块的 internal（表实体、Mapper、实现）和 web 包，只能用对方的 api 包。
 * 新增模块时把名字加到 MODULES。
 */
class ArchitectureTest {
    private static final List<String> MODULES = List.of("config", "wx", "user", "privacy", "auth", "file", "ai", "sync", "notice", "admin", "training", "nutrition", "body");
    private final JavaClasses classes = new ClassFileImporter().withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS).importPackages("com.fit");

    @Test
    void modulesOnlyTalkThroughApi() {
        for (String m : MODULES) {
            noClasses().that().resideOutsideOfPackage("com.fit." + m + "..")
                    .should().dependOnClassesThat().resideInAnyPackage("com.fit." + m + ".internal..", "com.fit." + m + ".web..")
                    .because("模块 " + m + " 只能通过 api 包对外").check(classes);
        }
    }

    @Test
    void commonDependsOnNoBusinessModule() {
        noClasses().that().resideInAPackage("com.fit.common..").should().dependOnClassesThat()
                .resideInAnyPackage(MODULES.stream().map(m -> "com.fit." + m + "..").toArray(String[]::new)).check(classes);
    }
}
