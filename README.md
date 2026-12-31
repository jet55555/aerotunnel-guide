# AeroTunnel 使用指南（GitHub Pages）

在线访问：<https://jet55555.github.io/aerotunnel-guide/>

AeroTunnel 产品图文使用教程与 FAQ：12 个章节、7 张界面截图、26 条可搜索 FAQ、5 款显卡 × 4 档位 SRBMiner-MULTI 超频预设、更新日志；纯静态站点、零第三方依赖，支持桌面与移动端、深浅主题。

## 仓库结构

| 路径 | 说明 |
|---|---|
| `index.html` / `styles.css` / `app.js` | 静态站点与交互（FAQ 搜索/分类、预设复制、灯箱、主题、版本核对） |
| `guide-content.json` | 人工维护的 FAQ 文案与超频预设参数 |
| `sync-guide.js` | 自动同步脚本：读取 AeroTunnel 源码 `AppVersion` 与 `CHANGELOG.md` → 生成 `guide-data.js` 并刷新 `index.html` 版本号 |
| `guide-data.js` | 自动生成数据，请勿手改 |
| `assets/` | 界面截图与设计依据图 |
| `.github/workflows/sync-guide.yml` | 每日定时 + 手动触发同步公共 `jet55555/AeroTunnel` 最新版本号与更新日志 |
| `.nojekyll` | 让 GitHub Pages 直接按静态文件发布 |

## 自动更新机制

- **版本号唯一来源**：`jet55555/AeroTunnel` 仓库 `cmd/tunnel-client/main.go` 的 `AppVersion`。
- **更新日志**：读取 `CHANGELOG.md` 最近 8 个版本。
- **GitHub Actions**：每天自动拉取公共 `jet55555/AeroTunnel` 的 `main`，执行 `node sync-guide.js --repo /tmp/AeroTunnel`；若版本/日志有变化就自动提交并触发 Pages 更新。
- **防回退保护**：`sync-guide.js` 默认禁止用更低版本覆盖已生成内容（需要强制回退时加 `--allow-downgrade`）；内容无变化时不会产生无意义提交。
- **本地/其他仓库手动同步**：

```bash
node sync-guide.js --repo /path/to/AeroTunnel
```

- 页面在 HTTPS 下会自动核对 `https://45.197.150.11/aerotunnel/test/latest.json` 的测试通道最新版本；也可点击「检查测试通道最新版本」手动核对。

> 当前页面版本为 `v2.1.11`（测试通道版本）。公共 `jet55555/AeroTunnel` 的 `main` 在 v2.1.x 合并推送前仍是 `v2.0.9`，Actions 的防回退保护会等待同步，不会把页面降级。

## 更新 FAQ 或预设

编辑 `guide-content.json` 中的 `faq` 或 `presets`，运行 `node sync-guide.js` 重新生成 `guide-data.js`，提交推送即可。

请勿写入密码、PSK、Token、钱包地址、证书等任何敏感信息；本仓库全部内容为公开静态资源。

## 后续接入宣传页

宣传页准备好后可直接：

- 链接到本页 <https://jet55555.github.io/aerotunnel-guide/>；
- 使用 `<iframe>` 嵌入（页面已做移动端自适应，支持 `?` 直接访问章节锚点如 `#faq`、`#gateway`、`#presets`）；
- 或复用本仓库的静态文件与 `guide-content.json` 内容。
