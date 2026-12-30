# Goze 桌面版

Goze 把多个独立的 Linux 工作环境放在同一个桌面工作台里。你可以按项目创建分身，在各自的环境中打开浏览器、使用终端、管理项目文件，切换项目时保留各自的工作进度。

## Goze 0.3.4 · Windows x64 公开测试版

[查看测试说明与安装要求](https://github.com/goze0830/goze-releases/releases/tag/v0.3.4-beta.1) · [下载 Windows 安装包（414 MiB）](https://github.com/goze0830/goze-releases/releases/download/v0.3.4-beta.1/Goze-0.3.4-windows-amd64-setup.exe) · [所有版本](https://github.com/goze0830/goze-releases/releases)

本次仅提供 Windows x64 版。需要 Windows 10 22H2 或 Windows 11、硬件虚拟化和 Windows 虚拟机监控程序平台。安装包尚无 Windows 发布者签名，请勿绕过系统安全提示。

**试用提醒**　安装、升级、回退、网络隔离和卸载尚未完成独立实机验收。建议在可还原的测试电脑上全新安装，避免使用重要账号或数据。

## 选择安装包

| 设备 | 文件名格式 |
| --- | --- |
| Windows x64 | `Goze-<版本号>-windows-amd64-setup.exe` |
| Apple Silicon Mac（M 系列，macOS 14 及以上） | `Goze-<版本号>-macos-arm64.dmg` |
| 文件校验清单 | `SHA256SUMS` |

请从同一发行版下载对应平台的安装包和校验清单。单个平台更新时，另一个平台继续使用其上一个可用版本。GitHub 自动生成的 Source code 压缩包不能用于安装 Goze。

## 核对下载文件

以下命令只计算文件摘要。请先进入下载目录，把示例版本号换成实际版本号。

**Windows PowerShell**

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\Goze-0.3.4-windows-amd64-setup.exe
```

**macOS 终端**

```sh
shasum -a 256 Goze-0.3.3-macos-arm64.dmg
```

将结果与 `SHA256SUMS` 中该文件对应的 64 位摘要逐位比较，大小写不影响结果。若名称或摘要不一致，请停止安装。摘要用来检查文件完整性，仍需核对来源、发布者和操作系统的安全提示。

## 升级前

保存工作，停止本机环境，备份重要数据并保留原安装包。手动升级 Mac 版时，打开 DMG，退出 Goze，再将 Goze.app 拖到原应用所在的“应用程序”文件夹并选择“替换”。请保留原有项目、虚拟磁盘、配置和钥匙串。升级后若意外出现重新初始化提示，请先停止操作并核对原账户与配置。

## 发布维护

[双平台发布流程](RELEASING.md) · [更新说明模板](RELEASE_TEMPLATE.md) · [离线校验工具](tools/release.mjs)

本仓库用于分发桌面版更新及相关资料。安装包内各组件的版权和许可信息以随附声明为准。
