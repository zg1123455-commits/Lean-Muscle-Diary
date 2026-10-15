package com.leanmuscle.fitness.config;

import com.baomidou.mybatisplus.annotation.DbType;
import com.baomidou.mybatisplus.core.handlers.MetaObjectHandler;
import com.baomidou.mybatisplus.extension.plugins.MybatisPlusInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.BlockAttackInnerInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.OptimisticLockerInnerInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.PaginationInnerInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.TenantLineInnerInterceptor;
import org.apache.ibatis.reflection.MetaObject;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.LocalDateTime;

/** MyBatis-Plus：用户数据隔离、分页上限、禁止全表更新删除、时间字段自动填充 */
@Configuration
public class MybatisPlusConfig {

    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor i = new MybatisPlusInterceptor();
        i.addInnerInterceptor(new TenantLineInnerInterceptor(new UserDataScopeHandler()));
        PaginationInnerInterceptor page = new PaginationInnerInterceptor(DbType.MYSQL);
        page.setMaxLimit(200L); // 分页上限，防止一次拉全表
        i.addInnerInterceptor(page);
        i.addInnerInterceptor(new OptimisticLockerInnerInterceptor());
        i.addInnerInterceptor(new BlockAttackInnerInterceptor()); // 禁止无条件的全表 update / delete
        return i;
    }

    /** created_at / updated_at 自动填充 */
    @Bean
    public MetaObjectHandler timeFiller() {
        return new MetaObjectHandler() {
            @Override
            public void insertFill(MetaObject m) {
                LocalDateTime now = LocalDateTime.now();
                strictInsertFill(m, "createdAt", LocalDateTime.class, now);
                strictInsertFill(m, "updatedAt", LocalDateTime.class, now);
            }

            @Override
            public void updateFill(MetaObject m) {
                setFieldValByName("updatedAt", LocalDateTime.now(), m);
            }
        };
    }
}
