package com.fit.app;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/** 启动模块：只组装各业务模块，不写业务逻辑 */
@SpringBootApplication(scanBasePackages = "com.fit")
@MapperScan(basePackages = "com.fit", annotationClass = org.apache.ibatis.annotations.Mapper.class)
@EnableScheduling
public class FitApplication {
    public static void main(String[] args) {
        SpringApplication.run(FitApplication.class, args);
    }
}
