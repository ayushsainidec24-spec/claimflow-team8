package com.claimflow.loader;

import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMqConfig {

    public static final String MEMBER_LOAD_QUEUE = "claimflow.member.load.queue";

    @Bean
    public Queue memberLoadQueue() {
        return new Queue(MEMBER_LOAD_QUEUE, true);
    }
}
