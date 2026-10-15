package com.leanmuscle.fitness;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

/** 健身助手后端启动类 */
@SpringBootApplication
@MapperScan("com.leanmuscle.fitness.mapper")
@ConfigurationPropertiesScan("com.leanmuscle.fitness.config.properties")
@EnableScheduling
public class FitnessServerApplication {
    public static void main(String[] args) {
        SpringApplication.run(FitnessServerApplication.class, args);
    }
}


