# 风扇监控

[Русский](fan-monitoring.md) · [English](fan-monitoring.en.md) · [简体中文](fan-monitoring.zh-CN.md)

在资源监视器设置中选择数据源。Nightfall 只读取 sysfs，不写入 PWM 值，也不调节风扇转速。

| 模式 | 行为 |
| --- | --- |
| `FAN_MODE=auto` | 查找可读的 `/sys/class/hwmon/hwmon*/pwmN` 通道。优先使用同目录的 `pwmN_max`，否则使用 255。若有 `fanN_input`，还会读取转速。 |
| `FAN_MODE=manual` | 只读取配置的 `/sys` 下的路径。PWM 路径不可用时不会自动切换检测方式。 |
| `FAN_MODE=off` | 停止风扇监控，其他指标继续更新。 |

## Banana Pi BPI-R4 Pro 示例

请先确认本机的 hwmon 编号和通道。以下命令会修改监控设置。

```sh
/usr/libexec/nightfall-config set \
  FAN_MODE=manual \
  FAN_PWM_PATH=/sys/class/hwmon/hwmon2/pwm1 \
  FAN_PWM_MAX=255 \
  FAN_RPM_PATH=
```

若有转速传感器，可执行 `/usr/libexec/nightfall-config set FAN_RPM_PATH=/sys/class/hwmon/hwmon2/fan1_input`。可读取的 `pwmN_max` 优先于备用上限 `FAN_PWM_MAX`。

## 显示和通知

“状态 → 概览”显示当前 PWM 和可用转速。“资源监视器 → 概览”显示最近五分钟的 PWM 曲线。若缺少兼容传感器，卡片及曲线可能隐藏。若要接收 Telegram 告警，请启用 Telegram 通知和风扇告警并配置阈值。监控关闭或 PWM 无效时不会报警。
