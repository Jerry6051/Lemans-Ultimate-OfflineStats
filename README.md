# LMU 比赛记录

[English](README.en.md)

自动保存你在 **Le Mans Ultimate** 里每一场练习、排位和正赛的成绩，用网页查看圈速、名次变化和个人最快圈。**离线也能看**：手机断网、电脑关机时，看的是上一次同步的数据；也可以导出成一个 HTML 文件，发到哪里都能打开。

![手机上离线查看](docs/screenshot-mobile.png)

> 本项目是玩家自制工具，与 Motorsport Games / Studio 397 没有任何关系。

## 功能

- **自动导入**：监听游戏的成绩文件夹，跑完一场就自动存进本地数据库
- **比赛详情**：每圈用时和三个分段、无效圈、进站圈、起跑 → 完赛名次变化、和冠军的差距、和你有关的压线 / 碰撞 / 损坏
- **个人最快圈**：按「赛道 + 车型」统计，带进步曲线
- **排位 → 正赛**：同一个房间的各个 session 自动关联
- **离线**：可安装到手机主屏幕（PWA），数据存在手机上，断网照样看
- **导出**：一条命令生成单个 HTML 文件，不需要服务器
- **耐力赛换手**：每一圈记在实际开车的人名下
- **中英文界面**：右上角一键切换，会记住你的选择；第一次打开时跟随浏览器语言

![电脑上查看](docs/screenshot-desktop.png)

## 快速开始

需要 [Node.js](https://nodejs.org/) **22.13 或更新**（用的是 Node 自带的 SQLite，不用装编译工具）。

```bash
git clone <仓库地址> lmu-records
cd lmu-records
npm install
cp config.example.json config.json   # Windows：copy config.example.json config.json
```

编辑 `config.json`：

```json
{
  "resultsDir": "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\UserData\\Log\\Results",
  "playerNames": ["你的游戏名"],
  "language": "auto"
}
```

- `resultsDir`：游戏的成绩文件夹。游戏装在别的盘就改成对应路径（`\` 要写成 `\\`）。
- `playerNames`：你在游戏里的名字，可以填多个。联机成绩里每台车都标成玩家，只能靠名字认出你。
- `language`：命令行提示的语言，`auto`（跟随系统）、`zh` 或 `en`。网页的语言在页面右上角切换。

然后：

```bash
npm start
```

打开 http://localhost:3970 。启动时会先导入文件夹里已有的成绩，之后一直监听新文件。

## 离线查看

网页会把数据存进浏览器（IndexedDB），每次连得上电脑就自动同步：打开页面时、网络恢复时，以及页面开着时每 30 秒。没有新成绩时只传一个版本号。

要让页面在**断网时也能打开**，浏览器要求页面来自 HTTPS 或 localhost（Service Worker 的限制）。三种用法：

### 1. 电脑上

直接用 http://localhost:3970 。在 Chrome / Edge 地址栏点「安装」，就能像应用一样打开，离线可用。

### 2. 手机上（推荐用 Tailscale 提供 HTTPS）

局域网地址 `http://192.168.x.x:3970` 可以在线看，但断网后页面打不开。用 [Tailscale](https://tailscale.com/)（个人免费）可以拿到一个带正式证书的 HTTPS 地址：

1. 电脑和手机都安装 Tailscale，登录同一个账号
2. 在 Tailscale 管理后台打开 **HTTPS Certificates**（第一次运行下面的命令时也会提示你开启）
3. 电脑上运行：

   ```bash
   tailscale serve --bg 3970
   ```

4. 手机浏览器打开 `https://<电脑名>.<你的 tailnet>.ts.net`，然后「添加到主屏幕」

之后在家、在外面都能同步，没网时显示最后一次同步的数据。不想用了运行 `tailscale serve --bg 3970 off`。

### 3. 导出单个 HTML 文件

```bash
npm run export                    # 生成 export/LMU-records-日期.html
npm run export -- D:\某个位置.html  # 指定输出位置
```

这个文件里打包了页面、图表库和全部成绩，不需要服务器和网络。

- **电脑 / Android**：直接用浏览器打开
- **iPhone**：「文件」App 自带的预览不运行 JavaScript，页面不会动。用 Edge 的「用其他应用打开 → Edge」，或者 Documents 这类能运行网页的 App 打开

## 命令

| 命令 | 作用 |
| --- | --- |
| `npm start` | 导入已有成绩、监听新成绩、开网页 |
| `npm run import -- <文件或文件夹>` | 手动导入（比如别人发给你的成绩文件） |
| `npm run export` | 导出单个 HTML 文件 |
| `npm test` | 跑测试 |
| `npm run typecheck` | TypeScript 类型检查 |

改了 `playerNames` 以后，删掉 `data` 文件夹再 `npm start`，就会按新名字重新导入。

## 成绩是怎么算的

游戏的成绩文件（`UserData\Log\Results\*.xml`）来自 rFactor 2 引擎，有几个坑：

- **无效圈没有圈速**：压线作废的圈写成 `--.----`。程序用文件里的 `Score` 计时流重建它的实际用时和三个分段，图上标成红点，不计入最快圈。
- **回车库会产生假计时点**：按 Esc 回车库、或者 session 时间到被送回车库时，游戏会在同一时刻补写剩下的计时点。这些会被识别出来，那一圈和之后的出站圈都不算。
- **合理性检查**：重建出来的时间如果比全场最快还快 20% 以上，一定是假的，直接丢弃。
- **重复记录**：同一条压线记录游戏常写两遍，导入时去重。
- **正赛第一圈**从发车算起。

## 隐私

联机成绩文件里有**同场其他玩家的名字**、成绩和聊天记录（聊天不会被导入）。导出的 HTML 包含全部数据，分享或公开发布前请想一想。数据只存在你自己的电脑和浏览器里，程序不会上传到任何地方。

## 项目结构

```
src/i18n.ts        命令行提示的中英文
src/parser.ts      解析成绩 XML（session / 车 / 圈 / 判罚，重建无效圈）
src/db.ts          SQLite 表结构（node:sqlite）
src/importer.ts    写入数据库
src/dataset.ts     把数据库整理成一份完整数据，给网页和导出用
src/server.ts      /api/data、/api/health
src/main.ts        启动：导入 + 监听文件夹 + 网页
src/export.ts      生成单文件 HTML
public/i18n.js     网页的中英文文本和语言切换
public/            网页（原生 JS + Chart.js）、Service Worker、manifest
tests/             测试；fixtures 是真实成绩文件，车手名已匿名化
```

网页的所有统计（最快圈、进步曲线、名次变化……）都在浏览器里从同一份数据算出来，所以在线、离线、导出文件三种模式用的是同一套代码。

## 参与

欢迎提 Issue 和 PR。如果某个成绩文件解析得不对，最有用的是附上那个 XML 文件（可以先把车手名替换掉）。提交前请跑 `npm test` 和 `npm run typecheck`。

改动或新增界面文字时，要在 `public/i18n.js` 的 `zh` 和 `en` 里都加上同名条目，测试会检查两边是否一致。

一些可以做的方向：更多语言、多类别（Hypercar / LMP2 / GT3）分开排名、实时遥测（共享内存）、和同场最快的人逐个分段对比。

## 许可证

[MIT](LICENSE)。图表使用 [Chart.js](https://www.chartjs.org/)（MIT）。
