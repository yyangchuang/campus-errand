package com.errand.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@TableName("order_rating")
public class OrderRating {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String orderId;
    private Long userId;
    private Long runnerId;
    private Integer score;
    private String content;
    private LocalDateTime createdAt;
}
