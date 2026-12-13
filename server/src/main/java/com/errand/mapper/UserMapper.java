package com.errand.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.errand.entity.User;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface UserMapper extends BaseMapper<User> {

    @Select("SELECT * FROM user WHERE id = #{id} FOR UPDATE")
    User selectByIdForUpdate(Long id);

    @Update("UPDATE user SET " +
        "rating = (SELECT ROUND(AVG(score), 2) FROM order_rating WHERE runner_id = #{runnerId}), " +
        "rating_count = (SELECT COUNT(*) FROM order_rating WHERE runner_id = #{runnerId}) " +
        "WHERE id = #{runnerId}")
    int refreshRatingStats(Long runnerId);
}
