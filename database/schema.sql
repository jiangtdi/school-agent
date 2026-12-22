-- 自适应课程学习系统 | MySQL 5.7.41 / 8.x | 首次在空库执行
-- 共 10 张表。保留外键检查，无 DROP、TRUNCATE 或示例数据。
-- 应用连接也需设置会话时区为 UTC。目标日与复习日按北京时间解释。
SET NAMES utf8mb4;
SET SESSION time_zone = '+00:00';

CREATE DATABASE IF NOT EXISTS `course_learning`
    DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `course_learning`;

-- 01 学生账号。双令牌登录不额外增加认证表。
CREATE TABLE `app_user` (
    `id`            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '学生编号',
    `username`      VARCHAR(32)  NOT NULL COMMENT '登录名，兼作显示名',
    `password_hash` VARCHAR(255) NOT NULL COMMENT '密码哈希',
    `created_at`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_user_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学生账号';

-- 02 课程仅设置名称和可选目标日。逻辑删除后由业务层统一关闭关联资源访问。
CREATE TABLE `course` (
    `id`            BIGINT            NOT NULL AUTO_INCREMENT COMMENT '课程编号',
    `owner_id`      BIGINT            NOT NULL COMMENT '所属学生',
    `name`          VARCHAR(100)      NOT NULL COMMENT '课程名称，允许同名',
    `target_date`   DATE              NULL COMMENT '目标完成日或考试日',
    `deleted_at`    DATETIME(3)       NULL COMMENT '课程逻辑删除时间 UTC',
    `created_at`    DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`    DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_course_owner_id` (`owner_id`, `id`),
    KEY `idx_course_visible` (`owner_id`, `deleted_at`, `id`),
    CONSTRAINT `fk_course_owner` FOREIGN KEY (`owner_id`) REFERENCES `app_user` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='个人课程';

-- 03 知识点在课程内复用。掌握度从最近五道已交卷题目的首答计算。
CREATE TABLE `knowledge_point` (
    `id`         BIGINT       NOT NULL AUTO_INCREMENT COMMENT '知识点编号',
    `course_id`  BIGINT       NOT NULL COMMENT '所属课程',
    `name`       VARCHAR(120) NOT NULL COMMENT '课程内唯一的知识点名称',
    `created_at` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at` DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_point_course_name` (`course_id`, `name`),
    CONSTRAINT `fk_point_course` FOREIGN KEY (`course_id`) REFERENCES `course` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='课程知识点';

-- 04 课件和笔记直属课程，按课程筛选未删除的资料。
CREATE TABLE `document` (
    `id`                BIGINT       NOT NULL AUTO_INCREMENT COMMENT '逻辑资料编号',
    `course_id`         BIGINT       NOT NULL COMMENT '所属课程',
    `title`             VARCHAR(200) NOT NULL COMMENT '显示名称',
    `source_kind`       VARCHAR(16)  NOT NULL COMMENT 'COURSEWARE 课件，NOTE 笔记',
    `active_version_id` BIGINT       NULL COMMENT '当前可检索版本，未发布时为空',
    `deleted_at`        DATETIME(3)  NULL COMMENT '整份资料软删除时间 UTC',
    `created_at`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    KEY `idx_doc_visible` (`course_id`, `deleted_at`, `id`),
    KEY `idx_doc_active` (`id`, `active_version_id`),
    CONSTRAINT `fk_doc_course` FOREIGN KEY (`course_id`) REFERENCES `course` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='学习资料';

-- 05 每次替换或 OCR 校订产生新版本，资料内版本号唯一。
CREATE TABLE `document_version` (
    `id`            BIGINT       NOT NULL AUTO_INCREMENT COMMENT '资料版本编号',
    `document_id`   BIGINT       NOT NULL COMMENT '所属逻辑资料',
    `version_no`    INT UNSIGNED NOT NULL COMMENT '资料内的版本顺序号',
    `file_key`      VARCHAR(512) NOT NULL COMMENT '私有文件存储中的原件位置',
    `manifest_key`  VARCHAR(512) NULL COMMENT '页图、文本块、坐标及校对清单位置',
    `state`         VARCHAR(24)  NOT NULL COMMENT 'QUEUED / PARSING / REVIEW / INDEXING / READY / FAILED',
    `error_message` VARCHAR(512) NULL COMMENT '面向学生的失败原因',
    `created_at`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_version_number` (`document_id`, `version_no`),
    UNIQUE KEY `uk_version_document_id` (`document_id`, `id`),
    CONSTRAINT `fk_version_document` FOREIGN KEY (`document_id`) REFERENCES `document` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='资料版本';

-- 先插入资料（active_version_id 为 NULL），再写版本。发布时锁定资料，
-- 复核所属课程和资料均未删除、目标版本 READY 且未被新版本取代，再回填指针。禁止指向其他资料的版本。
ALTER TABLE `document`
    ADD CONSTRAINT `fk_doc_active_version` FOREIGN KEY (`id`, `active_version_id`)
        REFERENCES `document_version` (`document_id`, `id`);

-- 06 全局与单课消息均绑定用户。全局 course_id 为 NULL，独立用户外键仍生效。
-- 单课复合外键校验课程归属。写入、重试与恢复时仍要检查课程、资料和版本的可见性。
CREATE TABLE `chat_message` (
    `id`                     BIGINT      NOT NULL AUTO_INCREMENT COMMENT '消息编号',
    `user_id`                BIGINT      NOT NULL COMMENT '已验证的用户编号',
    `course_id`              BIGINT      NULL COMMENT '对话范围，NULL 表示本人全部可见课程',
    `request_context_json`   JSON        NULL COMMENT 'USER 消息的额外输入条件，如所选资料、知识点和来源类型',
    `source_course_ids_json` JSON        NULL COMMENT '回答实际取材课程编号，含统计、计划和继承的来源',
    `thread_key`             CHAR(36)    NOT NULL COMMENT '同一用户和范围内的对话编号',
    `turn_key`               CHAR(36)    NOT NULL COMMENT '一次提问的幂等编号，重发复用',
    `role`                   VARCHAR(16) NOT NULL COMMENT 'USER 提问，ASSISTANT 最终回答',
    `content`                MEDIUMTEXT  NOT NULL COMMENT '提问或核验后的回答正文',
    `state`                  VARCHAR(24) NOT NULL COMMENT 'RUNNING / WAIT_INPUT / DONE / FAILED',
    `citations_json`         JSON        NULL COMMENT '回答引用列表，含课程、版本、块、位置及摘录',
    `created_at`             DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`             DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_message_turn_role` (`user_id`, `thread_key`, `turn_key`, `role`),
    KEY `idx_message_history` (`user_id`, `course_id`, `thread_key`, `id`),
    CONSTRAINT `fk_message_user` FOREIGN KEY (`user_id`) REFERENCES `app_user` (`id`),
    CONSTRAINT `fk_message_course` FOREIGN KEY (`user_id`, `course_id`)
        REFERENCES `course` (`owner_id`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='对话消息';

-- 07 每条提问至多一份测验。Java 校验 USER 角色、本人归属与目标课程可见性。
-- 单课提问必须同课。全局提问可直接为唯一匹配课程出题，歧义时先澄清。
CREATE TABLE `quiz` (
    `id`                BIGINT       NOT NULL AUTO_INCREMENT COMMENT '测验编号',
    `course_id`         BIGINT       NOT NULL COMMENT '所属课程',
    `origin_message_id` BIGINT       NOT NULL COMMENT '发起出题的 USER 消息',
    `title`             VARCHAR(200) NOT NULL COMMENT '测验名称',
    `submitted_at`      DATETIME(3)  NULL COMMENT '首次正式交卷时间 UTC，未交卷时为空',
    `created_at`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`        DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    UNIQUE KEY `uk_quiz_origin` (`origin_message_id`),
    KEY `idx_quiz_course` (`course_id`, `id`),
    CONSTRAINT `fk_quiz_course` FOREIGN KEY (`course_id`) REFERENCES `course` (`id`),
    CONSTRAINT `fk_quiz_origin` FOREIGN KEY (`origin_message_id`) REFERENCES `chat_message` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='个人测验';

-- 08 出题时校验测验和知识点同课。交卷时锁定 quiz，一次事务写入全部首答和事件。
CREATE TABLE `quiz_item` (
    `id`            BIGINT      NOT NULL AUTO_INCREMENT COMMENT '题目编号',
    `quiz_id`       BIGINT      NOT NULL COMMENT '所属测验',
    `point_id`      BIGINT      NOT NULL COMMENT '主知识点',
    `stem`          TEXT        NOT NULL COMMENT '题干',
    `options_json`  JSON        NOT NULL COMMENT '按序保存选项键与文字',
    `answer_key`    VARCHAR(16) NOT NULL COMMENT '唯一正确选项键',
    `explanation`   TEXT        NOT NULL COMMENT '交卷后展示的解析',
    `evidence_json` JSON        NOT NULL COMMENT '出题时定版的原文证据',
    `selected_key`  VARCHAR(16) NULL COMMENT '首次正式选择，交卷前为空',
    `created_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    KEY `idx_item_quiz` (`quiz_id`, `id`),
    KEY `idx_item_point_quiz` (`point_id`, `quiz_id`),
    CONSTRAINT `fk_item_quiz` FOREIGN KEY (`quiz_id`) REFERENCES `quiz` (`id`),
    CONSTRAINT `fk_item_point` FOREIGN KEY (`point_id`) REFERENCES `knowledge_point` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='测验题目与首答';

-- 09 临时限时只生成推荐清单。明确要求改期并确认预览后，校验归属、目标日和 row_version 再更新。
CREATE TABLE `review_task` (
    `id`                  BIGINT            NOT NULL AUTO_INCREMENT COMMENT '复习任务编号',
    `point_id`            BIGINT            NOT NULL COMMENT '复习的知识点',
    `state`               VARCHAR(24)       NOT NULL COMMENT 'SUGGESTED / ACCEPTED / IGNORED / DONE / SUPERSEDED',
    `due_date`            DATE              NOT NULL COMMENT '建议或确认的复习日期',
    `minutes`             SMALLINT UNSIGNED NOT NULL COMMENT '单项预计分钟数，用于本次规划',
    `reason`              VARCHAR(512)      NOT NULL COMMENT '建议原因',
    `basis_item_ids_json` JSON              NOT NULL COMMENT '触发建议的正式作答题号列表',
    `row_version`         INT UNSIGNED      NOT NULL DEFAULT 0 COMMENT '并发版本号',
    `created_at`          DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`          DATETIME(3)       NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    KEY `idx_review_schedule` (`point_id`, `state`, `due_date`),
    CONSTRAINT `fk_review_point` FOREIGN KEY (`point_id`) REFERENCES `knowledge_point` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='复习建议与任务';

-- 10 事件与业务数据同事务落库。事件载荷可引用不同业务对象，无固定外键。
CREATE TABLE `outbox_event` (
    `id`           BIGINT      NOT NULL AUTO_INCREMENT COMMENT '事件编号，供消费者去重',
    `event_type`   VARCHAR(64) NOT NULL COMMENT '事件类型，如 DocumentVersionRequested、QuizGraded',
    `payload_json` JSON        NOT NULL COMMENT '课程、资料版本或测验等事件参数',
    `published_at` DATETIME(3) NULL COMMENT 'Kafka 投递确认时间 UTC，待发送时为空',
    `created_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间 UTC',
    `updated_at`   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后修改时间 UTC',
    PRIMARY KEY (`id`),
    KEY `idx_outbox_pending` (`published_at`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='事件投递';
