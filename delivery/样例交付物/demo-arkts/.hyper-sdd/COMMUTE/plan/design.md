# COMMUTE　ArkTS 端侧 Story

本地 Git 设计计划样例。使用仓库、特性目录和章节关联需求，不依赖平台工单号。

## AC-01

[展示预计用时与空态](../../../features/commute/story-arkts-display.md)　演练提交 ddd5d41a

服务返回可用行程与预计分钟数。端侧先判断行程是否可用，再渲染通勤卡片。

## AC-02

[处理弱网缓存和过期态](../../../features/commute/story-arkts-cache.md)　演练提交 bdb9b9c7

云侧为每条估时附生成时间和有效期。端侧离线时按生成时间计龄，到期隐藏 ETA，保留刷新入口。

## AC-03

[复用单次访问的事件编号](../../../features/commute/story-arkts-exposure.md)　演练提交 675dfeab

端侧按访问与卡片组合生成事件编号，云侧按事件编号去重。仅记录聚合计数，不附带位置。
