package com.claimflow.loader;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class MemberLoadConsumer {

    private static final Logger log = LoggerFactory.getLogger(MemberLoadConsumer.class);

    private final MemberLoaderService memberLoaderService;

    public MemberLoadConsumer(MemberLoaderService memberLoaderService) {
        this.memberLoaderService = memberLoaderService;
    }

    @RabbitListener(queues = RabbitMqConfig.MEMBER_LOAD_QUEUE, autoStartup = "${app.rabbitmq.listener.enabled:false}")
    public void handleMemberLoad(MemberLoadJobMessage message) {
        log.info("Starting member load batchId={} companyId={} file={}",
            message.batchId(), message.companyId(), message.fileName());
        MemberLoadBatch batch = memberLoaderService.processQueuedBatch(
            message.batchId(),
            message.companyId(),
            message.csvBytes()
        );
        log.info(
            "Completed member load batch id={} total={} loaded={} corrected={} leftOut={}",
            batch.getId(), batch.getTotalRows(), batch.getLoadedCount(),
            batch.getCorrectedCount(), batch.getLeftOutCount()
        );
    }
}
