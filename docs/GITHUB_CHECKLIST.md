# GitHub 上传检查清单

## 必须完成

- [ ] `npm run verify` 全部通过。
- [ ] `git diff --check` 无空白符错误。
- [ ] `git status --short` 中没有 `.env`、原始 SQL、数据库、日志、导出报告或构建目录。
- [ ] 搜索并确认不存在真实 API Key、Token、密码、Kafka 地址和个人信息。
- [ ] README 中的演示地址、功能状态和数据数量与当前版本一致。
- [ ] `.env.example` 只有占位符。
- [ ] 项目所有者已决定仓库公开/私有，并确认许可证策略。

## 建议完成

- [ ] GitHub 仓库启用 Secret scanning、Push protection 和 Dependabot。
- [ ] 主分支开启 PR 审核和状态检查。
- [ ] 为 Issues/PR 添加“不提交敏感数据”的模板提示。
- [ ] 发布 Tag 前记录真机、Kafka 和 AI 基准测试结果。

## 首次上传示例

仓库当前没有远程地址。创建空 GitHub 仓库后，在确认目标地址无误的前提下执行：

```bash
git add README.md CONTRIBUTING.md SECURITY.md .env.example .gitignore package.json package-lock.json app db drizzle docs gateways lib public scripts tests worker
git status --short
git commit -m "docs: prepare anlan care platform for GitHub"
git remote add origin https://github.com/<owner>/<repository>.git
git push -u origin main
```

若默认分支不是 `main`，请以实际分支名为准。添加远程和推送会改变外部状态，应由仓库所有者确认 GitHub 组织、可见性和目标地址后再执行。
