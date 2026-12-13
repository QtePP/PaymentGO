# 端云 Story 索引 ｜ 负一屏通勤卡片

> PaymentGo 交互演练 · 终端云服务 · SR-DEMO-217 · PRD 本地快照 v2 · 端侧判据待确认。所有人员、数据、设备和平台记录均为虚构样例，不代表正式验收或发布。

## 在线展示路况 · AC-01 r1

作为通勤用户，打开负一屏时，能看到去公司的预计用时。

- ArkTS　李沐　展示预计用时与空态　ARK-1.0　features/commute/story-arkts-display.md @ ddd5d41a
- Java　顾川　返回可用行程与 ETA　SVC-1.0　features/commute/story-java-display.md @ 4cd582de

完成条件为有效行程展示预计用时。无可用行程时收起卡片。用例 TC-11、TC-12、TC-13 需分别核对。端侧自动化的判据尚未确定。

## 弱网缓存降级 · AC-02 r2

作为通勤用户，网络中断后，我能分清近期路况与已过期的估时。

- ArkTS　李沐　处理弱网缓存和过期态　ARK-2.9　features/commute/story-arkts-cache.md @ bdb9b9c7
- Java　顾川　下发路况有效期　SVC-2.4　features/commute/story-java-cache.md @ 51ab93f6

完成条件为弱网时，缓存不足 3 分钟可展示估时并标明更新时间。达到 3 分钟立即隐藏估时，提示刷新。用例 TC-20、TC-21、TC-22、TC-23、TC-24、TC-25、TC-26、TC-27、TC-28 需分别核对。端侧自动化的判据尚未确定。

## 曝光上报去重 · AC-03 r1

作为通勤用户，同次进入负一屏时，卡片刷新不增加曝光次数。

- ArkTS　李沐　复用单次访问的事件编号　ARK-1.0　features/commute/story-arkts-exposure.md @ 675dfeab
- Java　顾川　按事件编号去重入账　SVC-1.0　features/commute/story-java-exposure.md @ 9a9d4bdd

完成条件为同一卡片在一次访问中仅计一次曝光。退出后再次进入可重新计数。用例 TC-31、TC-32、TC-33 需分别核对。端侧自动化的判据尚未确定。
