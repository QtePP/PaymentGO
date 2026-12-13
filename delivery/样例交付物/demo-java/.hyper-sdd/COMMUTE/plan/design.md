# COMMUTE　Java 云侧 Story

本地 Git 设计计划样例。使用仓库、特性目录和章节关联需求，不依赖平台工单号。

## AC-01

[返回可用行程与 ETA](../../../features/commute/story-java-display.md)　演练提交 4cd582de

服务返回可用行程与预计分钟数。端侧先判断行程是否可用，再渲染通勤卡片。

## AC-02

[下发路况有效期](../../../features/commute/story-java-cache.md)　演练提交 51ab93f6

云侧为每条估时附生成时间和有效期。端侧离线时按生成时间计龄，到期隐藏 ETA，保留刷新入口。

## AC-03

[按事件编号去重入账](../../../features/commute/story-java-exposure.md)　演练提交 9a9d4bdd

端侧按访问与卡片组合生成事件编号，云侧按事件编号去重。仅记录聚合计数，不附带位置。
