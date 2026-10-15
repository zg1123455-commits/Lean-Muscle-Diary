package com.leanmuscle.fitness.architecture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;

/**
 * 三层架构约束（违反时测试失败）：
 * controller → service → mapper，不能反向，也不能跨层（controller 不能直接用 mapper）。
 */
class LayerArchitectureTest {
    private static final String BASE = "com.leanmuscle.fitness";
    private final JavaClasses classes = new ClassFileImporter().withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS).importPackages(BASE);

    @Test
    void layersOnlyCallDownwards() {
        layeredArchitecture().consideringOnlyDependenciesInLayers()
                .layer("Controller").definedBy(BASE + ".controller..")
                .layer("Service").definedBy(BASE + ".service..")
                .layer("Mapper").definedBy(BASE + ".mapper..")
                .whereLayer("Controller").mayNotBeAccessedByAnyLayer()
                .whereLayer("Service").mayOnlyBeAccessedByLayers("Controller", "Service")
                .whereLayer("Mapper").mayOnlyBeAccessedByLayers("Service")
                .check(classes);
    }

    @Test
    void controllersDoNotUseMappersOrEntities() {
        noClasses().that().resideInAPackage(BASE + ".controller..")
                .should().dependOnClassesThat().resideInAnyPackage(BASE + ".mapper..", BASE + ".entity..")
                .because("Controller 只调 Service，入参出参用 DTO / VO").check(classes);
    }

    @Test
    void controllersCallServiceInterfacesNotImpl() {
        noClasses().that().resideInAPackage(BASE + ".controller..")
                .should().dependOnClassesThat().resideInAPackage(BASE + ".service.impl..").check(classes);
    }

    @Test
    void commonDependsOnNoBusinessLayer() {
        noClasses().that().resideInAPackage(BASE + ".common..")
                .should().dependOnClassesThat().resideInAnyPackage(BASE + ".controller..", BASE + ".service..", BASE + ".mapper..", BASE + ".entity..")
                .check(classes);
    }

    @Test
    void naming() {
        classes().that().resideInAPackage(BASE + ".controller..").and().areAnnotatedWith(org.springframework.web.bind.annotation.RestController.class)
                .should().haveSimpleNameEndingWith("Controller").check(classes);
        classes().that().resideInAPackage(BASE + ".service.impl..").and().areTopLevelClasses()
                .should().haveSimpleNameEndingWith("ServiceImpl").check(classes);
        classes().that().resideInAPackage(BASE + ".mapper..").should().haveSimpleNameEndingWith("Mapper").check(classes);
    }
}
