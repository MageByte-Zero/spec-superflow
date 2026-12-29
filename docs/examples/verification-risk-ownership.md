| 风险 | 端到端测试 | 预期结果 |
| --- | --- | --- |
| CLI 退出码 | tests/lib/internal-command-guard-boundaries.test.mjs | 错误不返回成功 |
| 上下文恢复 | tests/lib/v3.test.mjs | 待办和交接说明保留，清单全勾不授予验收 |
| 审批范围 | tests/lib/v3.test.mjs | 需求变更后批准失效，进度更新不影响批准 |
| 发布回执新鲜度 | tests/lib/v3.test.mjs | 旧预览不能覆盖新基线或变更需求 |
| 多能力写入 | tests/lib/cmd-sync-paths.test.mjs | 单项校验失败时不写任何基线 |
| 随包运行时 | tests/lib/raw-mode-smoke.test.mjs | 脱离源码与宿主环境后仍能读取模板 |
