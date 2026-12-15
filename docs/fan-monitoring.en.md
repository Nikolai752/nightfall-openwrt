# Fan monitoring

[Русский](fan-monitoring.md) · [English](fan-monitoring.en.md) · [简体中文](fan-monitoring.zh-CN.md)

Select the sensor source in Resource Monitor settings. Nightfall reads sysfs without writing PWM values or changing the fan speed.

| Mode | Behavior |
| --- | --- |
| `FAN_MODE=auto` | Finds readable `/sys/class/hwmon/hwmon*/pwmN` channels. Uses the adjacent `pwmN_max` or 255 and reads `fanN_input` for RPM when available. |
| `FAN_MODE=manual` | Reads only the configured paths under `/sys`. An unavailable PWM path does not trigger automatic detection. |
| `FAN_MODE=off` | Stops fan monitoring. Other metrics continue to update. |

## Example for Banana Pi BPI-R4 Pro

Check the hwmon number and channel on your router first. The following command changes the monitor settings.

```sh
/usr/libexec/nightfall-config set \
  FAN_MODE=manual \
  FAN_PWM_PATH=/sys/class/hwmon/hwmon2/pwm1 \
  FAN_PWM_MAX=255 \
  FAN_RPM_PATH=
```

If present, set the RPM path with `/usr/libexec/nightfall-config set FAN_RPM_PATH=/sys/class/hwmon/hwmon2/fan1_input`. A readable `pwmN_max` overrides the fallback `FAN_PWM_MAX`.

## Display and notifications

Status → Overview shows current PWM and available RPM. Resource Monitor → Overview graphs the last five minutes of PWM. Unsupported or missing sensors can leave the tile and line hidden. For a Telegram warning, enable Telegram notifications and the fan alert, then set the alert parameters. Off mode or an invalid PWM reading does not trigger a warning.
