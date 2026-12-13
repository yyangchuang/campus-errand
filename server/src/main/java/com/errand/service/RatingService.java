package com.errand.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.errand.common.BizException;
import com.errand.entity.Order;
import com.errand.entity.OrderRating;
import com.errand.entity.User;
import com.errand.mapper.OrderMapper;
import com.errand.mapper.OrderRatingMapper;
import com.errand.mapper.UserMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
public class RatingService {

    @Autowired private OrderRatingMapper ratingMapper;
    @Autowired private OrderMapper orderMapper;
    @Autowired private UserMapper userMapper;

    public OrderRating getByOrder(String orderId) {
        return ratingMapper.selectOne(new LambdaQueryWrapper<OrderRating>()
            .eq(OrderRating::getOrderId, orderId));
    }

    @Transactional
    public OrderRating create(String orderId, Long userId, Map<String, Object> body) {
        Order order = orderMapper.selectById(orderId);
        if (order == null) throw new BizException(404, "订单不存在");
        if (!userId.equals(order.getUserId())) throw new BizException(403, "仅本单发单用户可评价");
        if (!"completed".equals(order.getStatus())) throw new BizException(400, "订单完成后才能评价");
        if (order.getRunnerId() == null) throw new BizException(400, "订单没有可评价的跑腿员");
        if (getByOrder(orderId) != null) throw new BizException(409, "该订单已评价，请勿重复提交");

        Object scoreValue = body.get("score");
        if (!(scoreValue instanceof Number)) throw new BizException(400, "请选择1到5星评分");
        int score = ((Number) scoreValue).intValue();
        if (((Number) scoreValue).doubleValue() != score || score < 1 || score > 5) {
            throw new BizException(400, "评分必须是1到5的整数");
        }
        Object contentValue = body.get("content");
        if (contentValue != null && !(contentValue instanceof String)) throw new BizException(400, "评价内容格式不正确");
        String content = contentValue == null ? "" : ((String) contentValue).trim();
        if (content.length() > 500) throw new BizException(400, "评价内容不能超过500个字符");

        // 按跑腿员串行化评价写入，保证后续聚合读取包含此前已提交的评价。
        User runner = userMapper.selectByIdForUpdate(order.getRunnerId());
        if (runner == null || !"runner".equals(runner.getRole())) throw new BizException(400, "跑腿员不存在或不可用");

        OrderRating rating = new OrderRating();
        rating.setOrderId(orderId);
        rating.setUserId(userId);
        rating.setRunnerId(order.getRunnerId());
        rating.setScore(score);
        rating.setContent(content.isEmpty() ? null : content);
        try {
            ratingMapper.insert(rating);
        } catch (DuplicateKeyException e) {
            throw new BizException(409, "该订单已评价，请勿重复提交");
        }
        userMapper.refreshRatingStats(order.getRunnerId());
        return rating;
    }
}
